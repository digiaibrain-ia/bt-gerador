/* Tela do totem (1024x768): chaves = 1 bit por chave. Rota LOCAL (animacao) e rota PLC (bits) contra um Node-RED FALSO (fake_bits.js), pelo servidor real do totem.
   PLC simulado: prova a logica da tela e do proxy. Rodar: node --test tests/integracao/totem/totem_chaves.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const { criaFakeBits } = require('./fake_bits.js');
const PUB = path.join(__dirname, '../../../totem/public');

/* copia da pasta publica com a rota inicial escolhida */
function pubRota(modo) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'totem-pub-')); fs.cpSync(PUB, d, { recursive: true });
  const c = JSON.parse(fs.readFileSync(path.join(d, 'totem.config.json'), 'utf8')); c.chaves.modo = modo; fs.writeFileSync(path.join(d, 'totem.config.json'), JSON.stringify(c));
  return d;
}
const tile = (b, i) => '.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]';
const cls = async (p, b, i) => (await p.getAttribute(tile(b, i), 'class')).split(/\s+/);
const espera = (p, b, i, k, ms) => p.waitForFunction(([s, kk]) => document.querySelector(s).classList.contains(kk), [tile(b, i), k], { timeout: ms || 6000 });
async function monta(modo, opts) {
  const plc = criaFakeBits(), pp = await plc.escuta();
  const srv = criaServidor({ alvo: '', alvoTeste: 'http://127.0.0.1:' + pp, porta: 0, timeoutMs: 3000, log: () => { }, publico: pubRota(modo) });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const erros = [], api = []; p.on('pageerror', e => erros.push(e.message)); p.on('request', r => { if (r.url().includes('/api')) api.push(r.method() + ' ' + r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
  return { plc, p, erros, api, fecha: async () => { await browser.close(); srv.closeAllConnections(); srv.close(); plc.fecha(); } };
}

test('rota PLC: bits do PLC aparecem; toque grava 1 bit (laranja ate o PLC devolver, depois verde); toque de novo desliga; toque duplo = 1 comando', async () => {
  const e = await monta('plc');
  try {
    assert.match(await e.p.textContent('#selo'), /PLC DE ENSAIO · DB 3950 \/ 3960/);
    assert.strictEqual(await e.p.locator('.tile').count(), 26);
    await e.p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'));
    assert.strictEqual(await e.p.locator('.bk .sel').first().isVisible(), false);          // sem bit de seletora/banco no DB: indicadores ocultos
    assert.strictEqual(await e.p.locator('.bk .lc').first().isVisible(), false);
    e.plc.estado.bc56[4] = true; await espera(e.p, '56', 5, 'on');                         // bit ligado por fora aparece na tela
    e.plc.estado.bc56[4] = false; await espera(e.p, '56', 5, 'off');
    await e.p.dblclick(tile('400', 3));
    await espera(e.p, '400', 3, 'on');
    assert.strictEqual(e.plc.estado.posts.length, 1, 'toque duplo nao pode duplicar');
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: 'bc400', corpo: { indice: 3, ligar: true } });
    assert.strictEqual(e.plc.estado.bc400[2], true);
    assert.match(await e.p.textContent('.bk:nth-child(2) .kw'), /^10/);                    // 10 kW ligados (chave 3 = 10 kW)
    await e.p.click(tile('400', 3)); await espera(e.p, '400', 3, 'off');
    assert.deepStrictEqual(e.plc.estado.posts[1].corpo, { indice: 3, ligar: false }); assert.strictEqual(e.plc.estado.bc400[2], false);
    const dim = await e.p.evaluate(() => [document.documentElement.scrollHeight, document.getElementById('msg').getBoundingClientRect().bottom]); assert.ok(dim[0] === 768 && dim[1] <= 768);
    await e.p.screenshot({ path: process.env.TOTEM_PNG2 || '/tmp/totem_plc.png' });
    assert.deepStrictEqual(e.erros, []);
  } finally { await e.fecha(); }
});

test('rota PLC: sem leitura bloqueia o toque; PLC que nao mostra o bit (504) nao fica verde; desabilitada (amarela) nao liga', async () => {
  const e = await monta('plc');
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.off'));
    e.plc.estado.naoGrava = true; await e.p.click(tile('56', 1));
    await e.p.waitForFunction(() => /nao mostrou o bit/.test(document.getElementById('msg').textContent), null, { timeout: 5000 });
    assert.ok(!(await cls(e.p, '56', 1)).includes('on')); e.plc.estado.naoGrava = false;
    // desabilitar pela janela Chaves (so da tela): amarela, nao liga, nao envia nada
    const antes = e.plc.estado.posts.length;
    await e.p.click('#bChaves'); await e.p.click('#listaChaves .rw[data-i="2"]'); await e.p.click('#dlgChaves [data-fecha]');
    await espera(e.p, '56', 3, 'dis'); await e.p.click(tile('56', 3)); assert.match(await e.p.textContent('#msg'), /desabilitada/);
    assert.strictEqual(e.plc.estado.posts.length, antes);
    // sem leitura
    e.plc.estado.semLeitura = true; await espera(e.p, '400', 1, 'unk', 9000);
    await e.p.click(tile('400', 1)); assert.match(await e.p.textContent('#msg'), /Sem leitura/);
    assert.strictEqual(e.plc.estado.posts.length, antes);
    e.plc.estado.semLeitura = false; await e.p.waitForFunction(() => !document.querySelector('.tile.unk'), null, { timeout: 6000 });   // volta sozinho
  } finally { await e.fecha(); }
}, { timeout: 40000 });

test('desabilitar uma chave LIGADA desliga o bit no PLC', async () => {
  const e = await monta('plc');
  try {
    e.plc.estado.bc56[1] = true; await espera(e.p, '56', 2, 'on');
    await e.p.click('#bChaves'); await e.p.click('#listaChaves .rw[data-i="1"]');
    await espera(e.p, '56', 2, 'dis'); await e.p.waitForFunction(() => true);
    await new Promise(r => setTimeout(r, 600)); assert.strictEqual(e.plc.estado.bc56[1], false);
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: 'bc56', corpo: { indice: 2, ligar: false } });
  } finally { await e.fecha(); }
});

test('rota LOCAL (padrao): so animacao na tela, selo SIMULACAO, nenhuma chamada de rede; Liga Comando e janela Chaves funcionam na tela', async () => {
  const e = await monta('local');
  try {
    assert.match(await e.p.textContent('#selo'), /SIMULAÇÃO/); assert.strictEqual(await e.p.locator('.tile.on').count(), 0);
    await e.p.click(tile('56', 1)); await espera(e.p, '56', 1, 'pend'); assert.ok(!(await cls(e.p, '56', 1)).includes('on'));
    await espera(e.p, '56', 1, 'on'); assert.ok(!(await cls(e.p, '56', 1)).includes('pend'));
    await e.p.dblclick(tile('400', 7)); await espera(e.p, '400', 7, 'on');
    await e.p.click(tile('56', 1)); await espera(e.p, '56', 1, 'off');
    assert.strictEqual(await e.p.locator('.bk .lc').first().isVisible(), true);            // na simulacao os indicadores aparecem
    await e.p.click('.bk:nth-child(2) .lc'); await espera(e.p, '400', 7, 'off'); await espera(e.p, '400', 7, 'blk');
    await e.p.click(tile('400', 7)); assert.match(await e.p.textContent('#msg'), /desligado/);
    await e.p.click('.bk:nth-child(2) .lc'); await e.p.click(tile('400', 7)); await espera(e.p, '400', 7, 'on');
    await e.p.click('#bChaves'); await e.p.click('#listaChaves .rw[data-i="2"]'); await e.p.click('#dlgChaves [data-fecha]');
    await espera(e.p, '56', 3, 'dis'); await e.p.reload(); await e.p.waitForSelector('.tile'); await espera(e.p, '56', 3, 'dis');   // lembrado
    await e.p.waitForTimeout(1500);
    assert.deepStrictEqual(e.api, [], 'a simulacao nao pode chamar a rede'); assert.deepStrictEqual(e.plc.estado.posts, []); assert.strictEqual(e.plc.estado.gets, 0);
    assert.deepStrictEqual(e.erros, []);
  } finally { await e.fecha(); }
});

test('rota dos sinais: troca Simulacao <-> PLC de ensaio pela janela Chaves e lembra a escolha', async () => {
  const e = await monta('local');
  try {
    await e.p.click('#bChaves'); assert.strictEqual(await e.p.locator('#rotaSel button').count(), 2);
    await e.p.click('#rotaSel button[data-r="plc"]'); assert.match(await e.p.textContent('#selo'), /PLC DE ENSAIO/); await e.p.click('#dlgChaves [data-fecha]');
    await e.p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'));
    assert.ok(e.api.some(x => x.startsWith('GET /api-teste/totem/bc56')));
    await e.p.click(tile('56', 2)); await espera(e.p, '56', 2, 'on'); assert.strictEqual(e.plc.estado.bc56[1], true);
    await e.p.reload(); await e.p.waitForSelector('.tile'); assert.match(await e.p.textContent('#selo'), /PLC DE ENSAIO/);
    await e.p.click('#bChaves'); await e.p.click('#rotaSel button[data-r="local"]'); assert.match(await e.p.textContent('#selo'), /SIMULAÇÃO/);
    await e.p.click('#dlgChaves [data-fecha]'); assert.strictEqual(await e.p.locator('.tile.on').count(), 0);   // simulacao nasce limpa; o bit no PLC nao foi mexido
    assert.strictEqual(e.plc.estado.bc56[1], true);
  } finally { await e.fecha(); }
});

test('arquivo aberto direto (file://): pre-visualizacao com chaves de demonstracao e toque bloqueado na rota PLC; simulacao funciona na rota local', async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1024, height: 768 } }), erros = [], reqs = [];
    p.on('pageerror', e => erros.push(e.message)); p.on('request', r => { if (/^https?:/.test(r.url())) reqs.push(r.url()); });
    await p.goto('file://' + path.join(PUB, 'index.html')); await p.waitForSelector('.tile');
    assert.match(await p.textContent('#selo'), /SIMULAÇÃO/);                                // padrao = local: funciona sem servidor
    await p.click(tile('56', 1)); await espera(p, '56', 1, 'on');
    await p.click('#bChaves'); await p.click('#rotaSel button[data-r="plc"]'); await p.click('#dlgChaves [data-fecha]');
    assert.match(await p.textContent('#selo'), /PRÉ-VISUALIZAÇÃO/);
    assert.ok((await p.locator('.tile.on').count()) >= 5 && (await p.locator('.tile.pend').count()) === 0);
    await p.click(tile('56', 8)); assert.match(await p.textContent('#msg'), /bloqueado/); assert.ok(!(await cls(p, '56', 8)).includes('on'));
    assert.deepStrictEqual(reqs, []); assert.deepStrictEqual(erros, []);
    await p.screenshot({ path: process.env.TOTEM_PNG3 || '/tmp/totem_preview.png' });
  } finally { await b.close(); }
});
