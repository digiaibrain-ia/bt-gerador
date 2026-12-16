/* TOTEM — rota "DB de teste" de ponta a ponta: tela (Chromium) -> servidor do totem (/api-teste) -> Node-RED REAL (fluxo totem-chaves-api-v0.1 gerado do v3.19)
   -> PLC SIMULADO em memoria com o eco do bloco fb950/fb951 emulado -> resposta. Prova a LOGICA (pedido/resposta, DBs 3950/3960, nada em DB de producao).
   NAO prova o PLC real, o bloco SCL compilado, a rede nem o driver S7 real.
   Requer: npm --prefix tests/integracao/runtime install node-red@5.0.9 (ver tests/integracao/LEIA-ME.md). Rodar: node --test tests/integracao/totem/totem_nodered.test.js */
'use strict';
process.env.BT2_AMBIENTE_TESTE = 'local';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { sobe } = require('../harness.js');
const { ENV_TESTE, esperaAte, get } = require('../ajudas.js');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const { emulaFb } = require('./emula_fb950.js');
const R = path.join(__dirname, '../../..');
const FLUXO = path.join(R, 'nodered/flows/bt2/totem-chaves-api-v0.1.json');
const PUB = path.join(R, 'totem/public');

test('gerador: o fluxo do totem esta em dia e nao sobra nada de producao', () => {
  const antes = fs.readFileSync(FLUXO, 'utf8');
  execFileSync('python3', [path.join(R, 'nodered/gerador/gerar_totem_chaves_v0.1.py')]);
  assert.strictEqual(fs.readFileSync(FLUXO, 'utf8'), antes, 'rode nodered/gerador/gerar_totem_chaves_v0.1.py e commite');
  const fl = JSON.parse(antes), txt = JSON.stringify(fl);
  for (const db of [3000, 3002, 3100, 3102]) assert.ok(!new RegExp('DB' + db + ',|db' + db + '_').test(txt), 'endereco de producao DB' + db);
  assert.ok(!txt.includes('${PLC_IP}') && txt.includes('${PLC_TOTEM_IP}'));
  const urls = fl.filter(n => n.type === 'http in').map(n => n.method.toUpperCase() + ' ' + n.url);
  for (const u of ['GET /api/chaves/56', 'POST /api/chaves/56/ligar', 'POST /api/chaves/56/banco', 'POST /api/chaves/56/habilitar', 'POST /api/chaves/400/ligar', 'POST /api/chaves/400/tensao'])
    assert.ok(urls.includes(u), 'falta a rota ' + u);
});

test('blocos do PLC gerados: DBs de teste com o MESMO layout dos de producao e nenhum acesso a DB de producao', () => {
  execFileSync('python3', [path.join(R, 'plc/bt2/gerador/gerar_totem_db_teste_v0.1.py')]);
  const T = path.join(R, 'plc/bt2/totem_db_teste_v0.1'), BC = path.join(R, 'plc/bt2/bancos_cargas');
  const corpo = f => { const t = fs.readFileSync(f, 'utf8'); return t.slice(t.indexOf('   VAR')); };   // so a estrutura/valores (sem cabecalho e comentarios de topo)
  const pares = [['db3950_TotemBC56_Chaves_v0.1.db', 'db3000_BC56_Chaves_v0.3.db'], ['db3952_TotemBC56_SetupPorTensao_v0.1.db', 'db3002_BC56_SetupPorTensao_v0.2.db'],
    ['db3960_TotemBC400_Chaves_v0.1.db', 'db3100_BC400_Chaves_v0.3.db'], ['db3962_TotemBC400_SetupPorTensao_v0.1.db', 'db3102_BC400_SetupPorTensao_v0.2.db']];
  for (const [novo, orig] of pares) assert.strictEqual(corpo(path.join(T, novo)), corpo(path.join(BC, orig)), novo + ' difere do layout de ' + orig);
  for (const f of ['fb950_totemEcoBC56_v0.1.scl', 'fb951_totemEcoBC400_v0.1.scl']) {
    const t = fs.readFileSync(path.join(T, f), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');   // so o codigo, sem comentarios
    assert.ok(!/db3000|db3002|db3100|db3102|"db3900|%I|%Q|%M|%DB3000/i.test(t), f + ' acessa DB/area de producao');
    assert.ok(/db395|db396/.test(t));
    assert.ok(!/\bPEEK|POKE|"I"|\bQ\d|\bI\d/.test(t.replace(/\bIF\b|\bEND_IF\b/g, '')), f + ' parece acessar I/O');
  }
});

test('E2E rota "DB de teste": toque -> fluxo -> DB3950/3960 -> eco -> verde; nada em DB de producao; trava do guarda "totem-"', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  const f56 = emulaFb(h.plc, 3950), f400 = emulaFb(h.plc, 3960);
  let srv, browser;
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200 && (await get(h, '/api/chaves/400')).status === 200, 15000), 'fluxo sem leitura');
    const g = await get(h, '/api/chaves/56'); assert.strictEqual(g.j.flow, 'totem-chaves-v2.5');
    const pub = fs.mkdtempSync(path.join(os.tmpdir(), 'totem-pub-')); fs.cpSync(PUB, pub, { recursive: true });
    const c = JSON.parse(fs.readFileSync(path.join(pub, 'totem.config.json'), 'utf8')); c.chaves.modo = 'teste'; fs.writeFileSync(path.join(pub, 'totem.config.json'), JSON.stringify(c));
    srv = criaServidor({ alvo: '', alvoTeste: h.url, porta: 0, timeoutMs: 8000, log: () => { }, publico: pub });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    browser = await chromium.launch();
    const p = await browser.newPage({ viewport: { width: 1024, height: 768 } }), erros = []; p.on('pageerror', e => erros.push(e.message));
    await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
    assert.match(await p.textContent('#selo'), /TESTE · DB DO TOTEM/);
    const cl = async (b, i) => (await p.getAttribute('.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]', 'class')).split(/\s+/);
    const ate = (b, i, k, ms) => p.waitForFunction(([s, kk]) => document.querySelector(s).classList.contains(kk), ['.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]', k], { timeout: ms || 8000 });
    await p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'));
    // 1) banco desligado: o fluxo/tela recusam ligar chave
    await p.click('.tile[data-b="56"][data-i="0"]'); assert.match(await p.textContent('#msg'), /desligado/);
    // 2) Liga Comando -> grava cbBanco.ligar no DB3950 (X460.0) e a tela confirma pela releitura
    await p.click('.bk:nth-child(1) .lc'); await p.waitForFunction(() => document.querySelector('.bk .lc').classList.contains('ok'), null, { timeout: 8000 });
    assert.strictEqual(h.plc.ler('DB3950,X460.0'), true);
    // 3) toque na chave 1: cb em DB3950 X0.0, retorno sb X2.0 vem do "bloco" e a tela fica verde so no retorno
    await p.click('.tile[data-b="56"][data-i="0"]'); await ate('56', 1, 'pend', 3000);
    assert.ok(!(await cl('56', 1)).includes('on'));
    await ate('56', 1, 'on'); assert.strictEqual(h.plc.ler('DB3950,X0.0'), true); assert.strictEqual(h.plc.ler('DB3950,X2.0'), true);
    // 4) BC400 separado: DB3960
    await p.click('.bk:nth-child(2) .lc'); await p.waitForFunction(() => document.querySelectorAll('.bk .lc')[1].classList.contains('ok'), null, { timeout: 8000 });
    await p.click('.tile[data-b="400"][data-i="6"]'); await ate('400', 7, 'on'); assert.strictEqual(h.plc.ler('DB3960,X0.6'), true);
    // 5) desligar chave; habilitar/desabilitar pela janela Chaves
    await p.click('.tile[data-b="56"][data-i="0"]'); await ate('56', 1, 'off');
    await p.click('#bChaves'); await p.click('#listaChaves .rw[data-i="4"]'); await ate('56', 5, 'dis'); assert.strictEqual(h.plc.ler('DB3950,X4.4'), false);
    // 6) NADA foi escrito em DB de producao
    assert.ok(h.plc.trace.length > 0, 'o fluxo nao escreveu nada?');
    assert.deepStrictEqual(h.plc.escritas.filter(e => !/^DB(3950|3952|3960|3962),/.test(e.addr)), [], 'escrita fora dos DBs de teste (fluxo ou emulador)');
    assert.deepStrictEqual(erros, []);
  } finally { if (browser) await browser.close(); if (srv) { srv.closeAllConnections(); srv.close(); } f56.para(); f400.para(); await h.para(); }
}, { timeout: 90000 });
