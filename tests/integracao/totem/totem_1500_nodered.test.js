/* Totem — DBs do PLC 1500 (CB / SB / habilitada) + FB950 + fluxo do Node-RED, de PONTA A PONTA com o Node-RED REAL (fluxo gerado de bancos/bc56.json e bc400.json)
   e o PLC SIMULADO em memoria com o FB950 EMULADO (mesma logica do .scl). NAO prova o PLC real, a compilacao no TIA nem o driver S7 real.
   Requer o Node-RED de teste (tests/integracao/LEIA-ME.md). Rodar: node --test tests/integracao/totem/totem_1500_nodered.test.js */
'use strict';
process.env.BT2_AMBIENTE_TESTE = 'local';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { sobe } = require('../harness.js');
const { ENV_TESTE, esperaAte, get, post } = require('../ajudas.js');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const { emulaFb } = require('./emula_fb950.js');
const R = path.join(__dirname, '../../..');
const FLUXO = path.join(R, 'nodered/flows/bt2/totem-1500-api-v0.4.json');
const PUB = path.join(R, 'totem/public'), PLC = path.join(R, 'plc/bt2/totem_1500_v0.4');
const bancos = ['bc56.json', 'bc400.json'].map(f => JSON.parse(fs.readFileSync(path.join(PUB, 'bancos', f), 'utf8')));
const semComentarios = t => t.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

test('PLC: UDT unico (cb/sb/setup, igual ao DB principal), DBs criados desse UDT, FB com o banco inteiro em IN_OUT, sem I/O e sem DB fixo', () => {
  assert.deepStrictEqual(bancos.map(b => [b.id, b.rota, b.plc.db, b.chavesKw.length, b.plc.cb, b.plc.sb, b.plc.habilitada]), [['56', 'bc56', 3950, 13, 'X0.0', 'X2.0', 'X4.0'], ['400', 'bc400', 3960, 13, 'X0.0', 'X2.0', 'X4.0']]);
  const principal = fs.readFileSync(path.join(R, 'plc/bt2/bancos_cargas/db3000_BC56_Chaves_v0.3.db'), 'utf8');
  assert.match(principal, /cb : Struct[\s\S]*ligar : Array\[1\.\.16\] of Bool/); assert.match(principal, /sb : Struct[\s\S]*ligada : Array\[1\.\.16\] of Bool/); assert.match(principal, /habilitada\s*: Array\[1\.\.16\] of Bool/);
  const udt = fs.readFileSync(path.join(PLC, 'udt_TotemBanco_v0.4.udt'), 'utf8');
  assert.match(udt, /TYPE "udt_TotemBanco"/); assert.match(udt, /END_TYPE/);
  for (const re of [/cb : Struct\s+\/\/ X0\.0[\s\S]*?ligar : Array\[1\.\.16\] of Bool;/, /sb : Struct\s+\/\/ X2\.0[\s\S]*?ligada : Array\[1\.\.16\] of Bool;/, /setup : Struct\s+\/\/ X4\.0[\s\S]*?habilitada : Array\[1\.\.16\] of Bool;/]) assert.match(udt, re);
  for (const b of bancos) {
    const f = fs.readFileSync(path.join(PLC, b.plc.nomeDb + '_v0.4.db'), 'utf8');
    assert.match(f, new RegExp('DATA_BLOCK "' + b.plc.nomeDb + '"')); assert.match(f, /S7_Optimized_Access := 'FALSE'/); assert.match(f, new RegExp('\\(DB' + b.plc.db + '\\)'));
    assert.match(semComentarios(f), /^\s*"udt_TotemBanco"\s*$/m, 'o DB tem que ser criado do UDT');
  }
  const fb = semComentarios(fs.readFileSync(path.join(PLC, 'fb950_totemEco_v0.4.scl'), 'utf8'));
  assert.match(fb, /S7_Optimized_Access := 'FALSE'/); assert.match(fb, /VAR_IN_OUT\s+Banco\s*:\s*"udt_TotemBanco";/);
  assert.ok(!/"db\d+_|%[IQM]|PEEK|POKE/i.test(fb), 'o FB nao pode referenciar DB fixo nem I/O');
  assert.match(fb, /#Banco\.sb\.ligada\[#i\] := #tmr\[#i\]\.Q/); assert.match(fb, /#Banco\.cb\.ligar\[#i\] := FALSE/); assert.match(fb, /#Banco\.setup\.habilitada\[#i\] := \(#i <= #NumChaves\)/);
  const ob = semComentarios(fs.readFileSync(path.join(PLC, 'ob30_totem_v0.4.scl'), 'utf8'));
  assert.match(ob, /ORGANIZATION_BLOCK "CyclicInterrupt"/); assert.match(ob, /END_ORGANIZATION_BLOCK/);
  for (const [inst, b] of [['db3955i_totemEco_BC56', bancos[0]], ['db3965i_totemEco_BC400', bancos[1]]]) assert.match(ob, new RegExp('"' + inst + '"\\(NumChaves := 13,\\s+AtrasoMs := T#300MS,\\s+Banco := "' + b.plc.nomeDb + '"\\);'));
  for (const i of ['db3955i_totemEco_BC56_v0.4.db', 'db3965i_totemEco_BC400_v0.4.db']) assert.match(fs.readFileSync(path.join(PLC, i), 'utf8'), /"fb950_totemEco"\s+BEGIN/);
});

test('gerador: fluxo em dia com os JSONs dos bancos, sem IP; cb/sb/hab (48 variaveis por banco) nos enderecos certos', () => {
  const antes = fs.readFileSync(FLUXO, 'utf8');
  execFileSync('python3', [path.join(R, 'nodered/gerador/gerar_totem_1500_v0.4.py')]);
  assert.strictEqual(fs.readFileSync(FLUXO, 'utf8'), antes, 'rode nodered/gerador/gerar_totem_1500_v0.4.py e commite');
  const fl = JSON.parse(antes);
  for (const b of bancos) {
    const ep = fl.find(n => n.id === 'tot_' + b.rota + '_ep');
    assert.strictEqual(ep.address, '${PLC_TOTEM_IP}'); assert.strictEqual(ep.vartable.length, 48);
    const dev = { cb: 0, sb: 2, hab: 4 };
    for (const [pref, base] of Object.entries(dev)) for (let n = 1; n <= 16; n++) {
      const v = ep.vartable.find(x => x.name === pref + n); const k = n - 1;
      assert.strictEqual(v.addr, 'DB' + b.plc.db + ',X' + (base + Math.floor(k / 8)) + '.' + (k % 8), pref + n);
    }
  }
  assert.ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(antes));
});

test('Node-RED real + PLC simulado + FB950 emulado: GET le cb/sb/hab; chave so da 200 quando o SB confirma; hab; erros; FB parado = 202 pendente; so escreve cb e hab', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  const fb56 = emulaFb(h.plc, 3950), fb400 = emulaFb(h.plc, 3960);
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/totem/bc56')).status === 200 && (await get(h, '/api/totem/bc400')).status === 200, 15000), 'sem leitura');
    let g = await get(h, '/api/totem/bc56'); assert.strictEqual(g.j.flow, 'totem-1500-v0.4');
    assert.deepStrictEqual(g.j.hab, Array.from({ length: 16 }, (_, i) => i < 13)); assert.deepStrictEqual(g.j.cb, Array(16).fill(false)); assert.deepStrictEqual(g.j.sb, Array(16).fill(false));
    let r = await post(h, '/api/totem/bc56/chave', { indice: 1, ligar: true }); assert.strictEqual(r.status, 200, JSON.stringify(r.j)); assert.strictEqual(r.j.sb, true);
    assert.strictEqual(h.plc.ler('DB3950,X0.0'), true); assert.strictEqual(h.plc.ler('DB3950,X2.0'), true);                      // cb e sb da chave 1
    r = await post(h, '/api/totem/bc56/chave', { indice: 9, ligar: true }); assert.strictEqual(r.status, 200); assert.strictEqual(h.plc.ler('DB3950,X1.0'), true); assert.strictEqual(h.plc.ler('DB3950,X3.0'), true);
    r = await post(h, '/api/totem/bc400/chave', { indice: 13, ligar: true }); assert.strictEqual(r.status, 200); assert.strictEqual(h.plc.ler('DB3960,X1.4'), true); assert.strictEqual(h.plc.ler('DB3950,X1.4'), false);
    r = await post(h, '/api/totem/bc56/chave', { indice: 1, ligar: false }); assert.strictEqual(r.status, 200); assert.strictEqual(h.plc.ler('DB3950,X0.0'), false); assert.strictEqual(h.plc.ler('DB3950,X2.0'), false);
    // habilitar / desabilitar
    r = await post(h, '/api/totem/bc56/habilitar', { indice: 9, habilitada: false }); assert.strictEqual(r.status, 200, JSON.stringify(r.j)); assert.strictEqual(h.plc.ler('DB3950,X5.0'), false);
    assert.ok(await esperaAte(() => h.plc.ler('DB3950,X1.0') === false && h.plc.ler('DB3950,X3.0') === false, 3000), 'desabilitar chave ligada tem que derrubar CB e SB (como o FB100)');
    r = await post(h, '/api/totem/bc56/chave', { indice: 9, ligar: true }); assert.strictEqual(r.status, 400); assert.match(r.j.erro, /desabilitada/);
    r = await post(h, '/api/totem/bc56/habilitar', { indice: 9, habilitada: true }); assert.strictEqual(r.status, 200);
    // pedidos invalidos
    for (const ruim of [{ indice: 0, ligar: true }, { indice: 14, ligar: true }, { indice: 'a', ligar: true }, { indice: 1, ligar: 'sim' }, {}]) { r = await post(h, '/api/totem/bc56/chave', ruim); assert.strictEqual(r.status, 400, JSON.stringify(ruim)); }
    r = await post(h, '/api/totem/bc56/habilitar', { indice: 2, habilitada: 'sim' }); assert.strictEqual(r.status, 400);
    // FB parado (nada copia CB -> SB): o fluxo NAO diz que ligou
    fb56.para(); r = await post(h, '/api/totem/bc56/chave', { indice: 3, ligar: true });
    assert.strictEqual(r.status, 202, JSON.stringify(r.j)); assert.strictEqual(r.j.pendente, true); assert.strictEqual(r.j.ok, true); assert.match(r.j.aviso, /retorno \(SB\) ainda nao confirmou/);
    assert.strictEqual(h.plc.ler('DB3950,X0.2'), true); assert.strictEqual(h.plc.ler('DB3950,X2.2'), false);                       // CB gravado, SB nao veio
    // SB que nao desce ao DESLIGAR (caso da bancada): cb false mantido, sb true => 202 pendente (nao e erro); PLC que derruba o cb => 504
    h.plc.escrever('DB3950,X2.3', true); r = await post(h, '/api/totem/bc56/chave', { indice: 4, ligar: false });
    assert.strictEqual(r.status, 202, JSON.stringify(r.j)); assert.strictEqual(r.j.pendente, true); assert.strictEqual(r.j.sb, true); h.plc.escrever('DB3950,X2.3', false);
    const derruba = setInterval(() => h.plc.escrever('DB3950,X0.4', false), 50); r = await post(h, '/api/totem/bc56/chave', { indice: 5, ligar: true }); clearInterval(derruba);
    assert.strictEqual(r.status, 504, JSON.stringify(r.j)); assert.strictEqual(r.j.incerto, true); assert.match(r.j.erro, /nao manteve o comando/);
    // PLC sem leitura: 503 e comando NAO enviado
    h.plc.falhas.leitura = true; await new Promise(res => setTimeout(res, 3000));
    assert.strictEqual((await get(h, '/api/totem/bc56')).status, 503);
    const antes = h.plc.escritas.length; r = await post(h, '/api/totem/bc56/chave', { indice: 6, ligar: true }); assert.strictEqual(r.status, 503); assert.strictEqual(h.plc.escritas.length, antes);
    h.plc.falhas.leitura = false;
    // o fluxo escreve SO cb e hab (nunca o SB, que e do PLC)
    assert.deepStrictEqual(h.plc.trace.filter(t => !/^DB(3950|3960),X(0\.\d|1\.\d|4\.\d|5\.\d)$/.test(t.addr)), [], 'o fluxo escreveu fora de cb/hab');
  } finally { fb56.para(); fb400.para(); await h.para(); }
}, { timeout: 90000 });

test('E2E: toque na tela (rota PLC) -> CB -> FB -> SB -> verde; hab pela janela Chaves; BC400 no DB3960', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  const fb56 = emulaFb(h.plc, 3950), fb400 = emulaFb(h.plc, 3960);
  let srv, browser;
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/totem/bc56')).status === 200 && (await get(h, '/api/totem/bc400')).status === 200, 15000));
    srv = criaServidor({ alvo: '', alvoTeste: h.url, porta: 0, timeoutMs: 9000, log: () => { } });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    browser = await chromium.launch();
    const p = await browser.newPage({ viewport: { width: 1024, height: 768 } }), erros = []; p.on('pageerror', e => erros.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
    await p.click('#rotaBtn'); await p.click('#rotaTog [data-r="plc"]');
    await p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'), null, { timeout: 8000 });
    const ate = (b, i, k) => p.waitForFunction(([s, kk]) => document.querySelector(s).classList.contains(kk), ['.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]', k], { timeout: 8000 });
    await p.click('.tile[data-b="56"][data-i="0"]'); await ate('56', 1, 'pend'); await ate('56', 1, 'on');
    assert.strictEqual(h.plc.ler('DB3950,X0.0'), true); assert.strictEqual(h.plc.ler('DB3950,X2.0'), true);
    await p.click('.tile[data-b="400"][data-i="6"]'); await ate('400', 7, 'on'); assert.strictEqual(h.plc.ler('DB3960,X0.6'), true); assert.strictEqual(h.plc.ler('DB3960,X2.6'), true);
    assert.match(await p.textContent('.bk:nth-child(2) .kw'), /^50/);
    await p.click('#bChaves'); await p.click('#listaChaves .rw[data-i="0"]'); await ate('56', 1, 'dis');                       // desabilita a chave 1 (ligada): hab=false derruba CB/SB
    assert.strictEqual(h.plc.ler('DB3950,X4.0'), false); assert.ok(await esperaAte(() => h.plc.ler('DB3950,X0.0') === false && h.plc.ler('DB3950,X2.0') === false, 3000));
    await p.click('#dlgChaves [data-fecha]');
    assert.deepStrictEqual(erros, []);
  } finally { if (browser) await browser.close(); if (srv) { srv.closeAllConnections(); srv.close(); } fb56.para(); fb400.para(); await h.para(); }
}, { timeout: 60000 });
