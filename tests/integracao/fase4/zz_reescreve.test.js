'use strict';
/* =====================================================================================================================
   FASE 4 / REESCRITA do comando de chave (fluxos chaves-56 v3.15, chaves-400 v3.14, chaves-550 v1.15, chaves-595 v1.15) · 01/12/2026.
   PARA QUE SERVE (leigo): na bancada (teste de 01/12) 8 comandos de chave "se perderam": o PLC aceitou a escrita mas o bit nao ficou. O fluxo antigo so ficava lendo e dava 504.
   O fluxo novo escreve de novo o mesmo comando (so as chaves que faltam) se a leitura nao bater em 800 ms, ate 2 vezes, e conta isso ("reescritas").
   O QUE ESTE TESTE PROVA (Node-RED 5 real + PLC simulado que IGNORA escritas de proposito):
     R1  ligar 1 chave com UMA escrita perdida: fluxo ANTIGO (v3.14) => 504; fluxo NOVO (v3.15) => 200 com reescritas=1 e a chave ligada; o log /api/logs guarda "reescritas=1";
     R2  lote de 8 chaves com UM bit perdido: 200, todas ligadas, reescritas=1 (so a chave que faltava e reescrita: o PLC recebe 1 escrita extra);
     R3  desligar uma chave com uma escrita perdida: 200 e a chave desligada;
     R4  tudo funcionando: 200 SEM o campo reescritas e nenhuma escrita extra;
     R5  escrita perdida mais vezes que REESCREVE_MAX (3 perdas): 504 "em 2000 ms", reescritas=2 e quarentena como antes (a seguranca nao mudou);
     R6  REESCREVE_MAX=0 desliga a funcao (volta a dar 504);
     R7  estatico: dos 4 fluxos novos so mudam a aba e os nos monta/confere/responde; variaveis novas na aba; a janela e o watchdog nao mudam.
   NAO PROVA: PLC/ET200 reais. Nao diz POR QUE o bit se perde na bancada: so que, se for escrita perdida, o fluxo se recupera.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');

const ANTIGO = 'chaves-56-api-v3.14', NOVO = 'chaves-56-api-v3.15';
const PARES = [['chaves-56-api-v3.14', 'chaves-56-api-v3.15'], ['chaves-400-api-v3.13', 'chaves-400-api-v3.14'], ['chaves-550-api-v1.14', 'chaves-550-api-v1.15'], ['chaves-595-api-v1.14', 'chaves-595-api-v1.15']];

describe('Reescrita: estatico', () => {
  for (const [antes, depois] of PARES) {
    test('R7: ' + depois + ' so difere de ' + antes + ' na aba e nos nos monta/confere/responde', () => {
      const a = JSON.parse(fs.readFileSync(caminhoFluxo(antes), 'utf8')), d = JSON.parse(fs.readFileSync(caminhoFluxo(depois), 'utf8')), poA = Object.fromEntries(a.map(n => [n.id, n]));
      assert.deepEqual(d.map(n => n.id).sort(), a.map(n => n.id).sort(), 'mesmos nos');
      const mud = d.filter(n => JSON.stringify(n) !== JSON.stringify(poA[n.id])).map(n => n.type === 'tab' ? 'tab' : n.name).sort(); assert.deepEqual(mud, ['confere leitura x escrita', 'monta escritas por variavel', 'responde + libera fila', 'tab']);
      const tab = d.find(n => n.type === 'tab'), ev = n => tab.env.find(e => e.name === n);
      assert.equal(ev('REESCREVE_APOS_MS').value, '800'); assert.equal(ev('REESCREVE_MAX').value, '2'); assert.equal(ev('CONF_JANELA_MS').value, '2000'); assert.equal(ev('CONF_JANELA_LOTE_MS').value, '6000');
      assert.equal(d.find(n => n.type === 'trigger' && /watchdog/.test(n.name)).duration, a.find(n => n.type === 'trigger' && /watchdog/.test(n.name)).duration, 'watchdog igual');
    });
  }
});

describe('Reescrita: Node-RED real + PLC simulado que ignora escritas (BC56)', () => {
  let h, e;
  const prepara = async (fluxo, envAbas = {}) => {
    if (h) await h.para();
    h = await sobe({ fluxos: [fluxo], env: ENV_TESTE, envAbas });
    e = enderecos('56'); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura'); await new Promise(r => setTimeout(r, 1500));
  };
  // o PLC "perde" as proximas N escritas do bit (aceita e nao aplica) e conta as escritas recebidas
  const perde = (addr, valor, n) => { const orig = h.plc.escrever.bind(h.plc); const est = { perdidas: 0, recebidas: 0 }; h.plc.escrever = (a, v) => { if (a === addr && v === valor) { est.recebidas++; if (est.perdidas < n) { est.perdidas++; return; } } return orig(a, v); }; return est; };
  const lig = (i, v = true) => post(h, '/api/chaves/56/ligar', { indice: i, ligar: v });
  after(async () => { if (h) await h.para(); });

  test('R1: UMA escrita perdida ao ligar: fluxo antigo 504; fluxo novo 200 com reescritas=1; log guarda', async () => {
    await prepara(ANTIGO); perde(e.cb(3), true, 1); const r0 = await lig(3); assert.equal(r0.status, 504, 'antigo: ' + r0.status + ' ' + r0.t);
    await prepara(NOVO); const est = perde(e.cb(3), true, 1), t0 = Date.now(), r = await lig(3), dt = Date.now() - t0;
    assert.equal(r.status, 200, 'novo: ' + r.status + ' ' + r.t); assert.equal(r.j.reescritas, 1); assert.equal(h.plc.ler(e.cb(3)), true); assert.equal(est.recebidas, 2);
    const lg = await get(h, '/api/logs/56'); assert.ok(JSON.stringify(lg.j).includes('reescritas=1'), 'log sem reescritas=1'); console.log('   R1: chave perdida recuperada em ' + dt + ' ms'); assert.ok(dt < 2500, 'demorou ' + dt);
  });

  test('R2: lote de 8 chaves com UM bit perdido: 200, todas ligadas, so a faltante reescrita', async () => {
    await prepara(NOVO); const est = perde(e.cb(8), true, 1), r = await post(h, '/api/chaves/56/lote', { ligar: [1, 2, 3, 4, 5, 6, 7, 8] });
    assert.equal(r.status, 200, r.status + ' ' + r.t); assert.equal(r.j.reescritas, 1); assert.deepEqual(r.j.ligadas, [1, 2, 3, 4, 5, 6, 7, 8]);
    for (let i = 1; i <= 8; i++) assert.equal(h.plc.ler(e.cb(i)), true, 'chave ' + i); assert.equal(est.recebidas, 2, 'o PLC recebeu 1 escrita extra so da chave 8');
  });

  test('R3: desligar uma chave com uma escrita perdida: 200 e desligada', async () => {
    await prepara(NOVO); assert.equal((await lig(2)).status, 200); const est = perde(e.cb(2), false, 1), r = await lig(2, false);
    assert.equal(r.status, 200, r.status + ' ' + r.t); assert.equal(r.j.reescritas, 1); assert.equal(h.plc.ler(e.cb(2)), false); assert.equal(est.recebidas, 2);
  });

  test('R4: sem perda: 200 sem o campo reescritas e sem escrita extra', async () => {
    await prepara(NOVO); const est = perde(e.cb(4), true, 0), r = await lig(4); assert.equal(r.status, 200); assert.deepEqual(r.j, { ok: true }); assert.equal(est.recebidas, 1);
  });

  test('R5: perdas alem de REESCREVE_MAX (3): 504 em 2000 ms, reescritas=2 e quarentena como antes', async () => {
    await prepara(NOVO); const est = perde(e.cb(5), true, 3), r = await lig(5);
    assert.equal(r.status, 504, r.status + ' ' + r.t); assert.match(r.j.erro, /em 2000 ms/); assert.equal(r.j.incerto, true); assert.equal(r.j.reescritas, 2); assert.equal(est.recebidas, 3);
    const r2 = await lig(5); assert.equal(r2.status, 503, 'quarentena: ' + r2.status + ' ' + r2.t);
  });

  test('R6: REESCREVE_MAX=0 desliga a funcao (uma perda => 504)', async () => {
    await prepara(NOVO, { REESCREVE_MAX: '0' }); const est = perde(e.cb(6), true, 1), r = await lig(6); assert.equal(r.status, 504, r.status + ' ' + r.t); assert.equal(est.recebidas, 1);
  });
});
