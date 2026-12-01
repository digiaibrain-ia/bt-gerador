'use strict';
/* =====================================================================================================================
   ACHADO DA INSPECAO (skill Reversa / depth-inspection, 01/12/2026): "ABRIR TODAS" COM UM LOTE EM VOO NAO ABRE AS CHAVES DO LOTE.
   PARA QUE SERVE (leigo): a parada de emergencia do Patamar (Abrir TODAS, DSE sem resposta, etapa 0 %) abre as chaves clicando em cada uma UMA vez. O clique de uma chave que ainda esta "em envio"
   (comando em voo) e ignorado ("Comando anterior ainda em envio"). Com o lote, ate 3 chaves ficam em envio por ate ~6 s; se a parada cair nesse intervalo essas chaves terminam LIGADAS.
   ESTE TESTE e o resultado ESPERADO (as chaves do lote tem que estar abertas depois da parada). Hoje FALHA: por isso esta marcado como TODO (nao apagado, nao enfraquecido). ID: BK-LOTE-01 (Alta, seguranca operacional).
   COMO REPRODUZ: Node-RED real (chaves-56 v3.14) + PLC simulado lento (700 ms por escrita => lote de 3 chaves leva ~2 s); dispara o lote, 300 ms depois faz o mesmo que derrubaTudo (clicar nas chaves comandadas).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, sobe } = require('../ajudas.js');
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();

describe('Parada de emergencia com lote em voo (Node-RED real + PLC simulado lento)', () => {
  let h, b;
  after(async () => { if (b) await b.close(); if (h) await h.para(); });
  test('BK-LOTE-01: depois de "abrir todas" com um lote em voo, nenhuma chave do lote pode ficar ligada', { todo: 'BK-LOTE-01 (Alta): o clique de abrir ignora chave com comando em voo (31_chaves_e_bancos_painel.js:741-743)' }, async () => {
    h = await sobe({ fluxos: ['chaves-56-api-v3.14', 'simulador-dse-demo-v7', 'registro-ensaio-db2100-api-v1.10'], env: ENV_TESTE, envAbas: { BT2_BANCADA: '1' }, servirHtml: true });
    const e = enderecos('56'); assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000));
    h.plc.escrever(e.comOk, true); h.plc.escrever(e.seletora, true); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    const db = /DB(\d+)/.exec(e.hab(1))[1], bitR = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
    for (let i = 1; i <= 13; i++) h.plc.escrever(bitR(464, i), true); h.plc.escrever('DB' + db + ',X470.0', true);
    b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
    await p.route('**/*', r => { const u = r.request().url(); if (/\/api\/gerador/.test(u)) { return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, idadeSegundos: 0.3, modo: 'MANUAL', dse: { modeloConfigurado: 'DSE 4520' }, tensaoL1L2: 381.7, tensaoL2L3: 381.8, tensaoL3L1: 382.4, correnteL1: 0, correnteL2: 0, correnteL3: 0, kw: 0, tempAguaC: 60, rpm: 1869, bateria: 28.3, percCarga: 0, leds: { stop: false, manual: true, teste: false, auto: false, disjuntorGerador: true, geradorDisponivel: true }, saidaCombustivel: true, saidaPartida: false }) }); } return u.startsWith(h.url) ? r.continue() : r.abort(); });
    await p.goto(h.url + '/html/' + HTML);
    assert.ok(await esperaAte(() => p.evaluate(() => !!window.CH_LOTE && window.CH_LOTE_USAVEL() && (document.getElementById('gEstado') || {}).textContent.includes('OPERANDO')), 20000)); await p.waitForTimeout(2500);
    h.plc.latencia.escritaMs = 700;
    const lote = p.evaluate(() => CH_LOTE('56', [0, 1, 2], []));          // 3 chaves, ~2 s em voo
    await p.waitForTimeout(300);
    await p.evaluate(() => { for (const i of [0, 1, 2]) { const t = document.querySelector('#bancos .tile[data-i="' + i + '"]'); if (t) t.click(); } });   // = derrubaTudo(): clica UMA vez em cada chave comandada
    await lote; await p.waitForTimeout(1500); h.plc.latencia.escritaMs = 0;
    const ligadas = [1, 2, 3].filter(i => h.plc.ler(e.cb(i)) === true);
    assert.deepEqual(ligadas, [], 'chaves do lote que ficaram LIGADAS depois do "abrir todas": ' + JSON.stringify(ligadas));
  });
});
