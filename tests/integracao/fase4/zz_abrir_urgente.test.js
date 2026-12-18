'use strict';
/* =====================================================================================================================
   BUG-20261201-RH3K (BK-LOTE-01) — "ABRIR TODAS" TEM QUE ABRIR TAMBEM AS CHAVES COM COMANDO EM VOO · 01/12/2026.
   PARA QUE SERVE (leigo): a parada de emergencia do Patamar (botao Abrir TODAS, DSE sem resposta, degrau de 0 %) tem que deixar TODAS as chaves abertas, mesmo as que ainda estavam sendo enviadas ao PLC.
   Antes da 1.10.235 o clique de abrir era ignorado para chave "em envio" e as chaves terminavam LIGADAS. Spec: docs/bt2/modulos/MANUAL_GUIADO_v0.5.md, item 3 ("abre todas as chaves ligadas ou comandadas, sem esperar o plano").
   TESTES (Node-RED real + PLC simulado LENTO; o botao real "Abrir TODAS" do dialogo do Patamar):
     R1  REPRODUCAO: lote de 3 chaves em voo (fluxo v3.14, 700 ms por escrita) e "abrir todas" 300 ms depois => as 3 chaves terminam ABERTAS;
     R2  estado INCERTO: o lote deu 504 (janela de 1 s) e a tela voltou as chaves para "abertas", mas o PLC ainda aplica => "abrir todas" abre mesmo assim (passa pela quarentena: desligar e comando de seguranca);
     R3  fluxo ANTIGO sem /lote (chaves-56 v3.9) com 4 cliques de ligar (um fica na fila de POST do navegador) => "abrir todas" => as 4 terminam abertas (o ligar que ainda nao saiu e CANCELADO);
     R4  o clique do OPERADOR numa chave em envio continua ignorado (comportamento antigo preservado: so a parada de emergencia passa por cima).
   NAO PROVA: PLC/ET200 reais. Cobertura do Demo local: tests/e2e/abrir_todas_demo_local.js.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, sobe } = require('../ajudas.js');
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();

async function abre(fluxo, envAbas = {}) {
  const h = await sobe({ fluxos: [fluxo, 'simulador-dse-demo-v7', 'registro-ensaio-db2100-api-v1.10'], env: ENV_TESTE, envAbas: Object.assign({ BT2_BANCADA: '1' }, envAbas), servirHtml: true });
  const e = enderecos('56'); assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura');
  h.plc.escrever(e.comOk, true); h.plc.escrever(e.seletora, true); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
  const db = /DB(\d+)/.exec(e.hab(1))[1], bitR = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  for (let i = 1; i <= 13; i++) h.plc.escrever(bitR(464, i), true); h.plc.escrever('DB' + db + ',X470.0', true);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.route('**/*', r => { const u = r.request().url(); if (/\/api\/gerador/.test(u)) { return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, idadeSegundos: 0.3, modo: 'MANUAL', dse: { modeloConfigurado: 'DSE 4520' }, tensaoL1L2: 381.7, tensaoL2L3: 381.8, tensaoL3L1: 382.4, correnteL1: 0, correnteL2: 0, correnteL3: 0, kw: 0, tempAguaC: 60, rpm: 1869, bateria: 28.3, percCarga: 0, leds: { stop: false, manual: true, teste: false, auto: false, disjuntorGerador: true, geradorDisponivel: true }, saidaCombustivel: true, saidaPartida: false }) }); } return u.startsWith(h.url) ? r.continue() : r.abort(); });
  await p.goto(h.url + '/html/' + HTML);
  assert.ok(await esperaAte(() => p.evaluate(() => (document.getElementById('gEstado') || {}).textContent.includes('OPERANDO') && !!window.CH_PLC_ATIVO !== undefined), 20000)); await p.waitForTimeout(3000);
  return { h, e, b, p };
}
const abrirTodas = async p => { await p.evaluate(() => document.getElementById('bGuiado').click()); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#dlgGuiado [data-gd=drop]').click()); };
const ligadas = (h, e, n = 6) => Array.from({ length: n }, (_, i) => i + 1).filter(i => h.plc.ler(e.cb(i)) === true);

describe('BUG RH3K: Abrir TODAS com comando em voo (Node-RED real + PLC simulado lento)', () => {
  let S = null;
  after(async () => { if (S) { await S.b.close(); await S.h.para(); } });
  const novo = async (fluxo, env) => { if (S) { await S.b.close(); await S.h.para(); } S = await abre(fluxo, env); return S; };
  const todasAbertas = async (h, e, n, ms = 14000) => { await esperaAte(async () => ligadas(h, e, n).length === 0, ms, 200); await new Promise(r => setTimeout(r, 2500)); return ligadas(h, e, n); };

  test('R1 (reproducao): lote de 3 chaves em voo + abrir todas => as 3 terminam abertas', async () => {
    const { h, e, p } = await novo('chaves-56-api-v3.14'); h.plc.latencia.escritaMs = 700;
    const lote = p.evaluate(() => CH_LOTE('56', [0, 1, 2], [])); await p.waitForTimeout(300); await abrirTodas(p); await lote;
    assert.deepEqual(await todasAbertas(h, e, 6), [], 'chaves que ficaram LIGADAS');
  });

  test('R2: lote deu 504 (estado incerto; a tela volta para "aberta" mas o PLC aplica depois) + abrir todas => abre mesmo assim', async () => {
    const { h, e, p } = await novo('chaves-56-api-v3.14', { CONF_JANELA_LOTE_MS: '1000' }); h.plc.latencia.escritaMs = 700;
    const r = await p.evaluate(() => CH_LOTE('56', [0, 1, 2], []));   // 504 em 1 s: o PLC ainda vai escrever (3 x 700 ms)
    assert.equal(r, true, 'lote tratado'); assert.deepEqual(await p.evaluate(() => CH_CMD.slice(0, 3).map(Boolean)), [false, false, false], 'a tela voltou as chaves para abertas depois do 504');
    await abrirTodas(p); assert.deepEqual(await todasAbertas(h, e, 6), [], 'chaves que ficaram LIGADAS (estado incerto)');
  });

  test('R3: fluxo ANTIGO sem /lote, 4 cliques de ligar (um na fila de POST do navegador) + abrir todas => as 4 terminam abertas', async () => {
    const { h, e, p } = await novo('chaves-56-api-v3.9'); h.plc.latencia.escritaMs = 700;
    await p.evaluate(() => { for (const i of [0, 1, 2, 3]) document.querySelector('#bancos .tile[data-i="' + i + '"]').click(); }); await p.waitForTimeout(300); await abrirTodas(p);
    assert.deepEqual(await todasAbertas(h, e, 6), [], 'chaves que ficaram LIGADAS (fluxo antigo)');
  });

  test('R4: o clique do OPERADOR (nao e emergencia) numa chave em envio continua ignorado', async () => {
    const { h, e, p } = await novo('chaves-56-api-v3.14'); h.plc.latencia.escritaMs = 700;
    const lote = p.evaluate(() => CH_LOTE('56', [0], [])); await p.waitForTimeout(200);
    const pend = await p.evaluate(() => CH_PEND.has(0)); assert.equal(pend, true, 'a chave 0 esta em envio');
    await p.evaluate(() => { const t = document.querySelector('#bancos .tile[data-i="0"]'); t.dispatchEvent(new MouseEvent('click', { bubbles: true })); });   // clique de operador (nao programatico)
    await lote; await p.waitForTimeout(1500); assert.deepEqual(ligadas(h, e, 3), [1], 'o clique do operador em envio nao desligou: o comando de ligar valeu');
  });
});
