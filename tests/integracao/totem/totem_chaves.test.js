/* Etapa 4: painel de chaves do totem contra o Node-RED FALSO (fake_plc.js), pelo servidor real do totem, em 1024x768.
   PLC simulado: prova a logica da tela e do proxy, NAO a bancada. Rodar: node --test tests/integracao/totem/totem_chaves.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), path = require('path');
const { chromium } = require('playwright');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const { criaFakePlc } = require('./fake_plc.js');

async function monta(opts) {
  const plc = criaFakePlc(opts), pp = await plc.escuta();
  const srv = criaServidor({ alvo: 'http://127.0.0.1:' + pp, porta: 0, timeoutMs: 3000, log: () => { } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
  return { plc, p, erros, fecha: async () => { await browser.close(); srv.closeAllConnections(); srv.close(); plc.fecha(); } };
}
const tile = (b, i) => '.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]';
const cls = async (p, b, i) => (await p.getAttribute(tile(b, i), 'class')).split(/\s+/);
const espera = (p, b, i, c, ms) => p.waitForFunction(([s, k]) => document.querySelector(s).classList.contains(k), [tile(b, i), c], { timeout: ms || 5000 });

test('leitura: estados do PLC aparecem (verde so com retorno, amarela desabilitada), cabe em 1024x768', async () => {
  const e = await monta();
  try {
    assert.strictEqual(await e.p.locator('.tile').count(), 26);
    await e.p.waitForFunction(() => document.querySelector('.tile.dis'));
    assert.ok((await cls(e.p, '56', 11)).includes('dis') && (await cls(e.p, '56', 12)).includes('dis'));
    assert.ok(!(await cls(e.p, '56', 1)).includes('dis'));
    assert.match(await e.p.textContent('.bk .bkh'), /Seletora: Automático/);
    // comando sem retorno: contorno laranja (pend), NAO verde
    e.plc.estado['56'].cbLigar[4] = true;
    await espera(e.p, '56', 5, 'pend'); assert.ok(!(await cls(e.p, '56', 5)).includes('on'));
    e.plc.estado['56'].ligada[4] = true; await espera(e.p, '56', 5, 'on');
    assert.ok(!(await cls(e.p, '56', 5)).includes('pend'));
    const dim = await e.p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    assert.deepStrictEqual(dim, [1024, 768]);
    const fim = await e.p.evaluate(() => document.getElementById('msg').getBoundingClientRect().bottom); assert.ok(fim <= 768, 'a linha de mensagem sai da tela: ' + fim);
    await e.p.screenshot({ path: process.env.TOTEM_PNG2 || '/tmp/totem_chaves.png' });
    assert.deepStrictEqual(e.erros, []);
  } finally { await e.fecha(); }
});

test('toque liga (laranja ate o retorno, depois verde) e desliga; toque duplo = 1 comando', async () => {
  const e = await monta({ atrasoRetornoMs: 900 });
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.dis'));
    await e.p.dblclick(tile('400', 3));
    await espera(e.p, '400', 3, 'pend');
    await espera(e.p, '400', 3, 'on');
    assert.strictEqual(e.plc.estado.posts.filter(x => x.rota === 'ligar').length, 1, 'toque duplo nao pode duplicar');
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: '400', rota: 'ligar', corpo: { indice: 3, ligar: true } });
    assert.match(await e.p.textContent('.bk:nth-child(2) .kw'), /10/);   // 10 kW ligados
    await e.p.click(tile('400', 3)); await espera(e.p, '400', 3, 'off');
    assert.deepStrictEqual(e.plc.estado.posts[1].corpo, { indice: 3, ligar: false });
  } finally { await e.fecha(); }
});

test('bloqueios: desabilitada, banco desligado, seletora manual, sem leitura — nada e enviado, motivo na tela', async () => {
  const e = await monta();
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.dis'));
    await e.p.click(tile('56', 11)); assert.match(await e.p.textContent('#msg'), /desabilitada/);
    e.plc.estado['56'].bancoLigado = false; await espera(e.p, '56', 1, 'blk');
    await e.p.click(tile('56', 1)); assert.match(await e.p.textContent('#msg'), /desligado/);
    e.plc.estado['56'].bancoLigado = true; e.plc.estado['56'].seletora = 'manual'; await e.p.waitForFunction(() => /Manual/.test(document.querySelector('.bk .ind').textContent));
    await e.p.click(tile('56', 1)); assert.match(await e.p.textContent('#msg'), /LOCAL/);
    e.plc.estado.semLeitura = true; await espera(e.p, '400', 1, 'unk', 8000);
    await e.p.click(tile('400', 1)); assert.match(await e.p.textContent('#msg'), /Sem leitura/);
    assert.strictEqual(e.plc.estado.posts.length, 0);
  } finally { await e.fecha(); }
}, { timeout: 30000 });

test('desligar chave ligada continua permitido com banco bloqueado (seguranca)', async () => {
  const e = await monta();
  try {
    e.plc.estado['56'].cbLigar[0] = true; e.plc.estado['56'].ligada[0] = true; await espera(e.p, '56', 1, 'on');
    e.plc.estado['56'].seletora = 'manual'; await e.p.waitForFunction(() => /Manual/.test(document.querySelector('.bk .ind').textContent));
    await e.p.click(tile('56', 1)); await espera(e.p, '56', 1, 'off');
    assert.deepStrictEqual(e.plc.estado.posts[0].corpo, { indice: 1, ligar: false });
  } finally { await e.fecha(); }
});

test('Liga Comando: desliga/liga o banco pelo PLC, recusa em Manual, e as chaves seguem o banco', async () => {
  const e = await monta();
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.dis'));
    const lc = '.bk:nth-child(1) .lc';
    assert.ok((await e.p.getAttribute(lc, 'class')).includes('ok'));
    e.plc.estado['56'].cbLigar[0] = true; e.plc.estado['56'].ligada[0] = true; await espera(e.p, '56', 1, 'on');
    await e.p.click(lc);
    await e.p.waitForFunction(s => !document.querySelector(s).classList.contains('ok'), lc);
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: '56', rota: 'banco', corpo: { ligar: false } });
    await espera(e.p, '56', 1, 'off'); await espera(e.p, '56', 1, 'blk');           // banco desligado: chaves caem e ficam bloqueadas
    e.plc.estado['56'].seletora = 'manual'; await e.p.waitForFunction(() => /Manual/.test(document.querySelector('.bk .sel').textContent));
    await e.p.click(lc); assert.match(await e.p.textContent('#msg'), /LOCAL/);
    assert.strictEqual(e.plc.estado.posts.length, 1, 'ligar em Manual nao envia');
    e.plc.estado['56'].seletora = 'auto'; await e.p.waitForFunction(() => /Automático/.test(document.querySelector('.bk .sel').textContent));
    await e.p.click(lc); await e.p.waitForFunction(s => document.querySelector(s).classList.contains('ok'), lc);
    assert.deepStrictEqual(e.plc.estado.posts[1], { banco: '56', rota: 'banco', corpo: { ligar: true } });
    await e.p.dblclick(lc); await e.p.waitForTimeout(800);
    assert.strictEqual(e.plc.estado.posts.filter(x => x.rota === 'banco').length, 3, 'toque duplo = 1 comando');
  } finally { await e.fecha(); }
});

test('janela Chaves: desmarcar habilita/desabilita pelo PLC; erro do fluxo aparece', async () => {
  const e = await monta();
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.dis'));
    await e.p.click('#bChaves'); await e.p.waitForSelector('#listaChaves .rw');
    assert.strictEqual(await e.p.locator('#listaChaves .rw').count(), 13);
    assert.strictEqual(await e.p.locator('#listaChaves .rw.dis').count(), 2);
    await e.p.click('#listaChaves .rw[data-i="1"]');
    await espera(e.p, '56', 2, 'dis');
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: '56', rota: 'habilitar', corpo: { indice: 2, habilitada: false } });
    e.plc.estado.geradorLigado = true; await e.p.click('#listaChaves .rw[data-i="2"]');
    await e.p.waitForFunction(() => /gerador ligado/.test(document.getElementById('msg').textContent));
    assert.ok(!(await cls(e.p, '56', 3)).includes('dis'));
    await e.p.screenshot({ path: (process.env.TOTEM_PNG2 || '/tmp/totem_chaves.png').replace('.png', '_dialogo.png') });
  } finally { await e.fecha(); }
});

test('pre-visualizacao (file://): chaves de demonstracao aparecem, selo simples e TOQUE BLOQUEADO', async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
    const erros = [], reqs = []; p.on('pageerror', e => erros.push(e.message)); p.on('request', r => { if (/^https?:/.test(r.url())) reqs.push(r.url()); });
    await p.goto('file://' + path.join(__dirname, '../../../totem/public/index.html')); await p.waitForSelector('.tile');
    assert.strictEqual(await p.locator('.tile').count(), 26);
    assert.ok(await p.evaluate(() => document.getElementById('msg').getBoundingClientRect().bottom) <= 768, 'msg fora da tela');
    assert.strictEqual(await p.locator('#selo').isVisible(), true);
    assert.ok((await p.locator('.tile.on').count()) >= 5 && (await p.locator('.tile.dis').count()) === 2 && (await p.locator('.tile.pend').count()) >= 1);
    await p.click(tile('56', 8)); assert.match(await p.textContent('#msg'), /bloqueado/);
    await p.click('.bk:nth-child(1) .lc'); assert.ok(!(await p.getAttribute('.bk:nth-child(1) .lc', 'class')).includes('ok'));   // Liga Comando simula na tela
    await p.click('.bk:nth-child(1) .lc');
    assert.ok(!(await cls(p, '56', 8)).includes('on'));
    await p.click('#bChaves'); await p.click('#listaChaves .rw[data-i="0"]'); assert.strictEqual(await p.locator('#listaChaves .rw.dis').count(), 3);   // dialogo muda so na tela
    await p.click('#dlgChaves [data-fecha]');
    assert.deepStrictEqual(reqs, []); assert.deepStrictEqual(erros, []);
    await p.screenshot({ path: process.env.TOTEM_PNG3 || '/tmp/totem_preview.png' });
  } finally { await b.close(); }
});
