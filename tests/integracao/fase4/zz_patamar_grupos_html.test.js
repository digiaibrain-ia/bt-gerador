'use strict';
/* =====================================================================================================================
   FASE 4 / medidor 1.10.234 — O PATAMAR ENTRA EM GRUPOS DE CHAVES: Aplicar -> grupos -> POST /lote -> PLC simulado · 01/12/2026.
   PARA QUE SERVE (leigo): o Patamar nao entra chave a chave: entra em grupos de ate 3 chaves por banco, com uma pausa entre os grupos, e cada grupo e um comando so no Node-RED (rota /lote).
   O QUE ESTE TESTE PROVA (tela real do medidor no navegador + Node-RED real com chaves-56 v3.14 + PLC em memoria; so o BC56 ligado; 40 kW a 100 %, sub-degraus desligados e degrau maximo gigante = um passo so com todas as chaves):
     G1  o Aplicar do degrau de 100 % faz POST /lote em grupos de NO MAXIMO 3 chaves (nenhum /ligar), a soma dos grupos e a selecao inteira, e todas as chaves chegam ao PLC;
     G2  entre um grupo e o proximo ha pelo menos "Tempo entre grupos" (1000 ms) DEPOIS do fim do grupo anterior (o inicio do 2o POST e pelo menos 1000 ms depois do inicio do 1o);
     G3  com "Chaves por grupo" = 2 os grupos passam a ter no maximo 2 chaves (o campo manda).
   NAO PROVA: PLC/ET200 reais, o Patamar com ensaio em andamento (sub-degraus; coberto pelo e2e em Demo local) nem o tempo real da bancada.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, sobe } = require('../ajudas.js');
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();
const FLUXO = 'chaves-56-api-v3.14';

async function abre() {
  const h = await sobe({ fluxos: [FLUXO, 'simulador-dse-demo-v7', 'registro-ensaio-db2100-api-v1.10'], env: ENV_TESTE, envAbas: { BT2_BANCADA: '1' }, servirHtml: true });
  const e = enderecos('56');
  assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura');
  h.plc.escrever(e.comOk, true); h.plc.escrever(e.seletora, true); h.plc.escrever(e.cbBanco, true);
  for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
  const db = /DB(\d+)/.exec(e.hab(1))[1], bitR = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  for (let i = 1; i <= 13; i++) h.plc.escrever(bitR(464, i), true); h.plc.escrever('DB' + db + ',X470.0', true);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } }), lotes = [], ligars = [], erros = [];
  p.on('pageerror', x => erros.push(x.message));
  p.on('request', r => { if (r.method() !== 'POST') return; const u = r.url(); if (/\/api\/chaves\/56\/lote/.test(u)) lotes.push({ t: Date.now(), corpo: JSON.parse(r.postData() || '{}') }); else if (/\/api\/chaves\/56\/ligar/.test(u)) ligars.push(Date.now()); });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (/\/api\/gerador/.test(u)) { const kw = +h.plc.ler('DB2000,REAL84') || 0; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, idadeSegundos: 0.3, modo: 'MANUAL', dse: { modeloConfigurado: 'DSE 4520' }, tensaoL1L2: 381.7, tensaoL2L3: 381.8, tensaoL3L1: 382.4, correnteL1: kw * 1.5, correnteL2: kw * 1.5, correnteL3: kw * 1.5, kw, tempAguaC: 60, rpm: 1869, bateria: 28.3, percCarga: kw / 91 * 100, leds: { stop: false, manual: true, teste: false, auto: false, disjuntorGerador: true, geradorDisponivel: true }, saidaCombustivel: true, saidaPartida: false }) }); }
    return u.startsWith(h.url) ? r.continue() : r.abort();
  });
  await p.goto(h.url + '/html/' + HTML);
  assert.ok(await esperaAte(async () => ((await p.evaluate(() => (document.getElementById('gEstado') || {}).textContent || '')).includes('OPERANDO')), 15000), 'a tela nao mostrou o gerador OPERANDO');
  assert.ok(await esperaAte(() => p.evaluate(() => !!window.CH_LOTE && window.CH_LOTE_USAVEL()), 15000), 'tela fora do modo Node-RED real');
  await p.waitForTimeout(2500);
  return { h, e, b, p, lotes, ligars, erros };
}

describe('Medidor 1.10.234: Patamar em grupos (Node-RED real + PLC simulado)', () => {
  let S = null;
  after(async () => { if (S) { await S.b.close(); await S.h.para(); } });
  const roda = async grupo => {
    const { h, e, p, lotes, ligars } = S;
    await p.evaluate(async g => {   // so o BC56; 40 kW a 100 %; patamar 100 %; grupo escolhido
      const G = GUIADO_DBG.G; for (const k in G.usa) G.usa[k] = (k === '56'); G.esc.grupo = g; G.esc.espacoMs = 1000; G.esc.ativo = false; G.deg = 1000;   // sem sub-degraus e com degrau gigante: UM passo com todas as chaves (e o corte em grupos que se mede)
     
      const e = document.getElementById('dPot'); e.value = '40'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
      G.pat = ETAPAS.findIndex(x => x.alvo === 100); GUIADO_DBG.sugere();
    }, grupo);
    await p.waitForTimeout(500);
    const sel = await p.evaluate(() => { const s = GUIADO_DBG.G.sel['56'] || []; return s.length; });
    lotes.length = 0; ligars.length = 0; await p.evaluate(() => GUIADO_DBG.aplica());
    const alvo = await p.evaluate(() => GUIADO_DBG.G.plano.passos.reduce((n, x) => n + x.liga.length, 0));
    assert.ok(alvo >= 4, 'o plano deveria ter varias chaves a ligar (tem ' + alvo + '; selecao ' + sel + ')');
    assert.ok(await esperaAte(async () => lotes.reduce((n, l) => n + l.corpo.ligar.length, 0) >= alvo, 25000, 100), 'os grupos nao chegaram ao fim: ' + JSON.stringify(lotes.map(l => l.corpo)));
    await p.waitForTimeout(1200);
    return { alvo, lotes: lotes.slice(), ligars: ligars.slice(), ligadas: (await get(h, '/api/chaves/56')).j.cbLigar.filter(Boolean).length, e };
  };

  test('G1 e G2: grupos de ate 3, so /lote, pausa de 1000 ms entre grupos, tudo no PLC', async () => {
    S = await abre(); const r = await roda(3);
    console.log('   G1: ' + r.alvo + ' chaves em ' + r.lotes.length + ' grupos: ' + JSON.stringify(r.lotes.map(l => l.corpo.ligar.length + 'lig/' + (l.corpo.desligar || []).length + 'des')) + ' | inicios: ' + JSON.stringify(r.lotes.map(l => l.t - r.lotes[0].t)));
    assert.equal(r.ligars.length, 0, 'nenhum POST /ligar'); assert.ok(r.lotes.every(l => l.corpo.ligar.length + (l.corpo.desligar || []).length <= 3), 'grupo com mais de 3 chaves');
    assert.equal(r.lotes.reduce((n, l) => n + l.corpo.ligar.length, 0), r.alvo, 'a soma dos grupos e a selecao inteira'); assert.equal(r.lotes.length, Math.ceil(r.alvo / 3), 'grupos de 3: ' + r.alvo + ' chaves => ' + Math.ceil(r.alvo / 3) + ' grupos');
    for (let i = 1; i < r.lotes.length; i++) assert.ok(r.lotes[i].t - r.lotes[i - 1].t >= 1000, 'G2: o grupo ' + (i + 1) + ' saiu ' + (r.lotes[i].t - r.lotes[i - 1].t) + ' ms depois do anterior');
    assert.equal(r.ligadas, r.alvo, 'todas as chaves ligaram no PLC'); assert.deepEqual(S.erros, []);
  });

  test('G3: com "Chaves por grupo" = 2 os grupos tem no maximo 2 chaves', async () => {
    await S.b.close(); await S.h.para(); S = await abre(); const r = await roda(2);
    console.log('   G3: ' + r.alvo + ' chaves em ' + r.lotes.length + ' grupos: ' + JSON.stringify(r.lotes.map(l => l.corpo.ligar.length)));
    assert.equal(r.lotes.length, Math.ceil(r.alvo / 2)); assert.ok(r.lotes.every(l => l.corpo.ligar.length <= 2), 'grupo com mais de 2 chaves'); assert.equal(r.lotes.reduce((n, l) => n + l.corpo.ligar.length, 0), r.alvo); assert.equal(r.ligadas, r.alvo);
  });
});
