'use strict';
/* =====================================================================================================================
   FASE 4 / medidor 1.10.233 — O MEDIDOR USA O COMANDO EM LOTE: window.CH_LOTE contra o Node-RED real + PLC simulado · 01/12/2026.
   PARA QUE SERVE (leigo): no Patamar, cada passo liga/desliga varias chaves. Antes o medidor mandava um comando por chave (fila de ~0,6 s cada; o ultimo da fila estourava os 2 s = 504). Agora manda UM comando por banco.
   O QUE ESTE TESTE PROVA (tela real do medidor no navegador, fluxo chaves-56 v3.13 real, PLC em memoria):
     H1  CH_LOTE(56, ligar 5 chaves) faz EXATAMENTE 1 POST /lote (e nenhum /ligar), as 5 chaves chegam ao PLC e a tela fica sem comando em voo;
     H2  ligar e desligar no mesmo lote: 1 POST, bits certos, as outras chaves nao mudam;
     H3  (a) chave desabilitada: a tela nao envia o lote (false, cai no clique a clique); (b) recusa do fluxo (SEM_ECO) => tudo ou nada: nada escrito, a tela REVERTE as chaves (CH_CMD) e devolve true (tratado);
     H4  fluxo ANTIGO (chaves-56 v3.9, sem a rota /lote): 404 => CH_LOTE devolve false, CH_LOTE_USAVEL passa a false (o Patamar volta ao espaco entre chaves) e nada fica comandado;
     H5  velocidade: 8 chaves num lote terminam bem antes de 8 comandos em sequencia (mesma tela, mesmo PLC).
   NAO PROVA: PLC/ET200 reais, o tempo real da bancada, nem o Patamar inteiro (isso o teste e2e do Escalonador cobre em Demo local).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');
void caminhoFluxo;
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();

async function abre(fluxo) {
  const h = await sobe({ fluxos: [fluxo, 'simulador-dse-demo-v7', 'registro-ensaio-db2100-api-v1.10'], env: ENV_TESTE, envAbas: { BT2_BANCADA: '1' }, servirHtml: true });
  const e = enderecos('56');
  assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura');
  h.plc.escrever(e.comOk, true); h.plc.escrever(e.seletora, true); h.plc.escrever(e.cbBanco, true);
  for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
  // com ComOk = true o fluxo tambem exige a RESPOSTA do PLC do banco (habResp de cada chave + eco do pacote); aqui o "PLC do banco" e imitado: habResp acompanha hab e o eco fica TRUE
  const db = /DB(\d+)/.exec(e.hab(1))[1], bitR = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  for (let i = 1; i <= 13; i++) h.plc.escrever(bitR(464, i), true); h.plc.escrever('DB' + db + ',X470.0', true);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } }), posts = [], erros = [], resp = [];
  p.on('pageerror', x => erros.push(x.message)); p.on('response', async r => { if (r.request().method() === 'POST' && /\/api\/chaves\/56\/lote/.test(r.url())) { let t = ''; try { t = await r.text(); } catch (x) { t = '?'; } resp.push(r.status() + ' ' + t.slice(0, 160)); } }); p.on('requestfailed', r => { if (r.method() === 'POST') resp.push('FALHOU ' + r.url().slice(-30) + ' ' + (r.failure() && r.failure().errorText)); }); p.on('request', r => { if (r.method() === 'POST' && /\/api\/chaves\/56\//.test(r.url())) posts.push(r.url().split('/api/chaves/56/')[1]); });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (/\/api\/gerador/.test(u)) { const kw = +h.plc.ler('DB2000,REAL84') || 0; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, idadeSegundos: 0.3, modo: 'MANUAL', dse: { modeloConfigurado: 'DSE 4520' }, tensaoL1L2: 381.7, tensaoL2L3: 381.8, tensaoL3L1: 382.4, correnteL1: kw * 1.5, correnteL2: kw * 1.5, correnteL3: kw * 1.5, kw, tempAguaC: 60, rpm: 1869, bateria: 28.3, percCarga: kw / 91 * 100, leds: { stop: false, manual: true, teste: false, auto: false, disjuntorGerador: true, geradorDisponivel: true }, saidaCombustivel: true, saidaPartida: false }) }); }
    return u.startsWith(h.url) ? r.continue() : r.abort();
  });
  await p.goto(h.url + '/html/' + HTML);
  assert.ok(await esperaAte(async () => ((await p.evaluate(() => (document.getElementById('gEstado') || {}).textContent || '')).includes('OPERANDO')), 15000), 'a tela nao mostrou o gerador OPERANDO');
  // a tela precisa ver o banco liberado (seletora Auto + Ligar banco) antes de comandar
  assert.ok(await esperaAte(() => p.evaluate(() => !!window.CH_LOTE && window.CH_LOTE_USAVEL()), 15000), 'CH_LOTE nao disponivel / tela nao esta no modo Node-RED real');
  await p.waitForTimeout(2500);
  return { h, e, b, p, posts, erros, resp };
}
const cbs = async h => ((await get(h, '/api/chaves/56')).j.cbLigar || []);

describe('Medidor 1.10.233 usa o lote (Node-RED real + PLC simulado)', () => {
  let S = null;
  after(async () => { if (S) { await S.b.close(); await S.h.para(); } });

  test('H1 a H3 e H5 (fluxo chaves-56 v3.13, com /lote)', async () => {
    S = await abre('chaves-56-api-v3.13'); const { h, e, p, posts, erros, resp } = S;
    const emVoo = () => p.evaluate(() => CH_PEND.size);
    // H1: 5 chaves, 1 POST /lote
    posts.length = 0; const r1 = await p.evaluate(() => CH_LOTE('56', [0, 1, 2, 3, 4], []));
    assert.equal(r1, true, 'H1 devolveu ' + r1); assert.deepEqual(posts, ['lote'], 'H1: so 1 POST /lote, nenhum /ligar: ' + JSON.stringify(posts));
    for (let i = 1; i <= 5; i++) assert.equal(h.plc.ler(e.cb(i)), true, 'H1 chave ' + i + ' | resposta do fluxo: ' + JSON.stringify(resp)); assert.equal(h.plc.ler(e.cb(6)), false);
    assert.equal(await emVoo(), 0, 'H1: nenhuma chave deveria ficar "em envio"');
    // H2: liga a 6 e desliga a 1 no mesmo lote
    posts.length = 0; assert.equal(await p.evaluate(() => CH_LOTE('56', [5], [0])), true);
    assert.deepEqual(posts, ['lote']); assert.equal(h.plc.ler(e.cb(1)), false, 'H2 desligou a 1'); assert.equal(h.plc.ler(e.cb(6)), true, 'H2 ligou a 6'); assert.equal(h.plc.ler(e.cb(2)), true, 'H2 as outras nao mudam');
    // H3a: chave desabilitada: a PROPRIA tela ja sabe (DIS) e nao envia o lote; devolve false e o Patamar usa o clique a clique, que mostra o aviso de sempre
    h.plc.escrever(e.hab(9), false); await p.waitForTimeout(1500);
    let nEsc = h.plc.escritas.length; posts.length = 0;
    assert.equal(await p.evaluate(() => CH_LOTE('56', [6, 8], [])), false, 'H3a: com chave desabilitada o lote nao e enviado (false)');
    assert.deepEqual(posts, [], 'H3a: nenhum POST'); assert.equal(h.plc.escritas.length, nEsc, 'H3a: nada escrito');
    h.plc.escrever(e.hab(9), true); await p.waitForTimeout(1500);
    // H3b: o fluxo recusa por um motivo que a tela NAO sabe (o PLC do banco deixou de confirmar o pacote = SEM_ECO): tudo ou nada, nada escrito e a tela REVERTE todas as chaves do lote
    const db = /DB(\d+)/.exec(e.hab(1))[1]; h.plc.escrever('DB' + db + ',X470.0', false); await p.waitForTimeout(1500);
    const antes = await p.evaluate(() => CH_CMD.slice(0, 13).map(Boolean)); nEsc = h.plc.escritas.length; resp.length = 0; posts.length = 0;
    assert.equal(await p.evaluate(() => CH_LOTE('56', [6, 7], [])), true, 'H3b: a recusa e tratada (nao cai no clique)');
    assert.deepEqual(posts, ['lote']); await esperaAte(async () => resp.length > 0, 3000, 50); assert.ok(/^409 .*SEM_ECO/.test(resp[0] || ''), 'H3b: resposta do fluxo ' + JSON.stringify(resp));
    assert.equal(h.plc.escritas.length, nEsc, 'H3b: tudo ou nada, nada escrito'); assert.equal(h.plc.ler(e.cb(7)), false, 'H3b: nenhuma chave do lote ligou');
    assert.deepEqual(await p.evaluate(() => CH_CMD.slice(0, 13).map(Boolean)), antes, 'H3b: a tela reverteu todas as chaves do lote');
    assert.equal(await emVoo(), 0, 'H3b: nenhuma chave em envio');
    h.plc.escrever('DB' + db + ',X470.0', true); await p.waitForTimeout(1500);
    // limpa e H5: velocidade (8 chaves)
    await p.evaluate(() => CH_LOTE('56', [], [1, 2, 3, 4, 5])); await p.waitForTimeout(800);
    const t0 = Date.now(); assert.equal(await p.evaluate(() => CH_LOTE('56', [0, 1, 2, 3, 6, 7, 8, 9], [])), true); const dLote = Date.now() - t0;
    await p.evaluate(() => CH_LOTE('56', [], [0, 1, 2, 3, 6, 7, 8, 9])); await p.waitForTimeout(800);
    const t1 = Date.now(); for (const i of [0, 1, 2, 3, 6, 7, 8, 9]) await p.evaluate(k => document.querySelector('#bancos .tile[data-i="' + k + '"]').click(), i);
    assert.ok(await esperaAte(async () => (await cbs(h)).slice(0, 10).filter(Boolean).length === 8, 15000, 100)); const dClique = Date.now() - t1;
    console.log('   H5: lote de 8 chaves = ' + dLote + ' ms; 8 cliques = ' + dClique + ' ms');
    assert.ok(dLote < dClique, 'H5: o lote (' + dLote + ' ms) deveria ser mais rapido que 8 comandos (' + dClique + ' ms)');
    assert.deepEqual(erros, [], 'erro de JavaScript na pagina');
  });

  test('H4: fluxo ANTIGO sem /lote (chaves-56 v3.9): 404 => false, lote indisponivel, nada comandado', async () => {
    await S.b.close(); await S.h.para(); S = await abre('chaves-56-api-v3.9'); const { h, e, p, posts } = S;
    posts.length = 0; const r = await p.evaluate(() => CH_LOTE('56', [0, 1, 2], []));
    assert.equal(r, false, 'sem a rota CH_LOTE tem que devolver false (o Patamar usa o clique a clique)');
    assert.equal(await p.evaluate(() => window.CH_LOTE_USAVEL()), false, 'depois do 404 o lote fica indisponivel');
    assert.deepEqual(posts, ['lote'], 'tentou uma vez'); for (let i = 1; i <= 3; i++) assert.equal(h.plc.ler(e.cb(i)), false);
    assert.deepEqual(await p.evaluate(() => CH_CMD.slice(0, 3).map(Boolean)), [false, false, false], 'a tela nao ficou com comando fantasma');
    posts.length = 0; assert.equal(await p.evaluate(() => CH_LOTE('56', [0], [])), false); assert.deepEqual(posts, [], 'depois do 404 nao tenta de novo');
  });
});
