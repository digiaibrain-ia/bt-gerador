/* Totem — 1 bit por chave de PONTA A PONTA com o Node-RED REAL (fluxo gerado de bancos/bc56.json e bc400.json) e o PLC SIMULADO em memoria:
   tela (Chromium) -> servidor do totem (/api-teste) -> Node-RED -> bit no DB3950/DB3960 -> releitura -> tela.
   NAO prova o PLC real, o TIA nem o driver S7 real. Requer o Node-RED de teste (ver tests/integracao/LEIA-ME.md).
   Rodar: node --test tests/integracao/totem/totem_bits_nodered.test.js */
'use strict';
process.env.BT2_AMBIENTE_TESTE = 'local';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { sobe } = require('../harness.js');
const { ENV_TESTE, esperaAte, get, post } = require('../ajudas.js');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const R = path.join(__dirname, '../../..');
const FLUXO = path.join(R, 'nodered/flows/bt2/totem-bits-api-v0.2.json');
const PUB = path.join(R, 'totem/public');
const bancos = ['bc56.json', 'bc400.json'].map(f => JSON.parse(fs.readFileSync(path.join(PUB, 'bancos', f), 'utf8')));

test('os dois JSONs de banco e os dois DBs do PLC concordam (1 bit por chave, offsets X0.0..X1.7)', () => {
  assert.deepStrictEqual(bancos.map(b => [b.id, b.rota, b.plc.db, b.chavesKw.length]), [['56', 'bc56', 3950, 13], ['400', 'bc400', 3960, 13]]);
  for (const b of bancos) {
    const f = fs.readFileSync(path.join(R, 'plc/bt2/totem_chaves_bit_v0.2', b.plc.nomeDb + '_v0.2.db'), 'utf8');
    assert.match(f, new RegExp('DATA_BLOCK "' + b.plc.nomeDb + '"')); assert.match(f, /S7_Optimized_Access := 'FALSE'/);
    assert.match(f, /chave : Array\[1\.\.16\] of Bool;/); assert.match(f, new RegExp('\\(DB' + b.plc.db + '\\)'));
    assert.ok(!/Optimized_Access := 'TRUE'/.test(f));
  }
});

test('gerador: o fluxo esta em dia com os JSONs dos bancos, sem IP; 16 bits por banco nos enderecos certos', () => {
  const antes = fs.readFileSync(FLUXO, 'utf8');
  execFileSync('python3', [path.join(R, 'nodered/gerador/gerar_totem_bits_v0.2.py')]);
  assert.strictEqual(fs.readFileSync(FLUXO, 'utf8'), antes, 'rode nodered/gerador/gerar_totem_bits_v0.2.py e commite');
  const fl = JSON.parse(antes);
  for (const b of bancos) {
    const ep = fl.find(n => n.type === 's7 endpoint' && n.id === 'bit_' + b.rota + '_ep');
    assert.strictEqual(ep.address, '${PLC_TOTEM_IP}'); assert.strictEqual(ep.vartable.length, 16);
    ep.vartable.forEach((v, k) => assert.strictEqual(v.addr, 'DB' + b.plc.db + ',X' + Math.floor(k / 8) + '.' + (k % 8)));
  }
  assert.ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(antes));
});

test('Node-RED real + PLC simulado: GET le os bits, POST grava 1 bit e confirma; rejeita pedido ruim; so escreve nos DBs do totem', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/totem/bc56')).status === 200 && (await get(h, '/api/totem/bc400')).status === 200, 15000), 'sem leitura');
    let g = await get(h, '/api/totem/bc56'); assert.deepStrictEqual(g.j.bits, Array(16).fill(false)); assert.strictEqual(g.j.flow, 'totem-bits-v0.2');
    let r = await post(h, '/api/totem/bc56/chave', { indice: 1, ligar: true }); assert.strictEqual(r.status, 200, JSON.stringify(r.j));
    assert.strictEqual(h.plc.ler('DB3950,X0.0'), true);
    r = await post(h, '/api/totem/bc56/chave', { indice: 9, ligar: true }); assert.strictEqual(r.status, 200); assert.strictEqual(h.plc.ler('DB3950,X1.0'), true);   // chave 9 = byte 1, bit 0
    r = await post(h, '/api/totem/bc400/chave', { indice: 13, ligar: true }); assert.strictEqual(r.status, 200); assert.strictEqual(h.plc.ler('DB3960,X1.4'), true);
    assert.strictEqual(h.plc.ler('DB3950,X1.4'), false, 'BC400 nao pode mexer no DB do BC56');
    g = await get(h, '/api/totem/bc56'); assert.strictEqual(g.j.bits[0], true); assert.strictEqual(g.j.bits[8], true); assert.strictEqual(g.j.bits.filter(Boolean).length, 2);
    r = await post(h, '/api/totem/bc56/chave', { indice: 1, ligar: false }); assert.strictEqual(r.status, 200); assert.strictEqual(h.plc.ler('DB3950,X0.0'), false);
    for (const ruim of [{ indice: 0, ligar: true }, { indice: 14, ligar: true }, { indice: 'a', ligar: true }, { indice: 1, ligar: 'sim' }, {}]) {
      r = await post(h, '/api/totem/bc56/chave', ruim); assert.strictEqual(r.status, 400, JSON.stringify(ruim));
    }
    // PLC que nao aplica a escrita: 504 "incerto" (nao diz que ligou)
    h.plc.falhas.escrita = true; r = await post(h, '/api/totem/bc56/chave', { indice: 2, ligar: true }); h.plc.falhas.escrita = false;
    assert.ok(r.status >= 400, 'escrita recusada nao pode virar 200: ' + r.status);
    // PLC fora (leitura parada): 503 e comando NAO enviado
    h.plc.falhas.leitura = true; await new Promise(res => setTimeout(res, 3000));
    assert.strictEqual((await get(h, '/api/totem/bc56')).status, 503);
    const antes = h.plc.escritas.length; r = await post(h, '/api/totem/bc56/chave', { indice: 3, ligar: true }); assert.strictEqual(r.status, 503); assert.strictEqual(h.plc.escritas.length, antes);
    h.plc.falhas.leitura = false;
    assert.deepStrictEqual(h.plc.escritas.filter(e => !/^DB(3950|3960),X[01]\.\d$/.test(e.addr)), [], 'escrita fora dos DBs/bits do totem');
  } finally { await h.para(); }
}, { timeout: 60000 });

test('E2E: toque na tela (rota PLC) -> Node-RED -> bit no DB -> verde; desligar; BC400 no DB3960', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  let srv, browser;
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/totem/bc56')).status === 200 && (await get(h, '/api/totem/bc400')).status === 200, 15000));
    srv = criaServidor({ alvo: '', alvoTeste: h.url, porta: 0, timeoutMs: 8000, log: () => { } });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    browser = await chromium.launch();
    const p = await browser.newPage({ viewport: { width: 1024, height: 768 } }), erros = []; p.on('pageerror', e => erros.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
    await p.click('#bChaves'); await p.click('#rotaSel button[data-r="plc"]'); await p.click('#dlgChaves [data-fecha]');
    await p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'), null, { timeout: 8000 });
    const ate = (b, i, k) => p.waitForFunction(([s, kk]) => document.querySelector(s).classList.contains(kk), ['.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]', k], { timeout: 8000 });
    await p.click('.tile[data-b="56"][data-i="0"]'); await ate('56', 1, 'on'); assert.strictEqual(h.plc.ler('DB3950,X0.0'), true);
    await p.click('.tile[data-b="400"][data-i="6"]'); await ate('400', 7, 'on'); assert.strictEqual(h.plc.ler('DB3960,X0.6'), true);
    assert.match(await p.textContent('.bk:nth-child(2) .kw'), /^50/);
    h.plc.escrever('DB3950,X0.3', true); await ate('56', 4, 'on');                              // bit ligado direto no PLC aparece na tela
    await p.click('.tile[data-b="56"][data-i="0"]'); await ate('56', 1, 'off'); assert.strictEqual(h.plc.ler('DB3950,X0.0'), false);
    assert.deepStrictEqual(erros, []);
  } finally { if (browser) await browser.close(); if (srv) { srv.closeAllConnections(); srv.close(); } await h.para(); }
}, { timeout: 60000 });
