'use strict';
/* =====================================================================================================================
   LIGAR BANCO reescreve (chaves-56 v3.19 / chaves-400 v3.19, 550 e 595 v3.19 - os 4 no mesmo numero) · 03/12/2026.
   POR QUE: no teste de Patamar (02/12) o Ligar banco do BC400 deu 504 "PLC nao manteve" + 15 s de quarentena, com seletora Auto e ComOk TRUE.
   Hipotese: a 1a escrita do bit se perde (~7 %) e a rota BANCO nao reescrevia. PROVA (Node-RED real + PLC simulado que ignora escritas):
     B1 UMA escrita perdida do cbBanco.ligar: fluxo antigo 504; fluxo novo 200 e log reescritas=1 e o banco ligado;
     B2 desligar banco com uma escrita perdida: 200;
     B3 perdas alem do limite (3): 504, mensagem nova, SEM quarentena: o clique seguinte nao recebe 503;
     B4 sem perda: 200 sem escrita extra;
     B5 estatico: nao ha mais no de capacidade (C1/C2) e nenhum fio solto.
   NAO PROVA: PLC real. Se a falha na bancada for FB101 zerando o bit, a reescrita nao cura (e a mensagem do 504 aponta SeletoraAuto/ComOk).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');
const NOVOS = { '56': ['chaves-56-api-v3.18', 'chaves-56-api-v3.19'], '400': ['chaves-400-api-v3.17', 'chaves-400-api-v3.19'], '550': ['chaves-550-api-v1.18', 'chaves-550-api-v3.19'], '595': ['chaves-595-api-v1.18', 'chaves-595-api-v3.19'] };

describe('Ligar banco reescreve', () => {
  let h, e;
  const prepara = async (b, fluxo) => {
    if (h) await h.para(); h = await sobe({ fluxos: [fluxo], env: ENV_TESTE }); e = enderecos(b);
    h.plc.escrever(e.seletora, true); h.plc.escrever(e.comOk, true); for (let i = 1; i <= (e.n || 13); i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/' + b)).status === 200, 10000), 'sem leitura'); await new Promise(r => setTimeout(r, 1500));
  };
  const perde = (addr, valor, n) => { const orig = h.plc.escrever.bind(h.plc); const est = { perdidas: 0, recebidas: 0 }; h.plc.escrever = (a, v) => { if (a === addr && v === valor) { est.recebidas++; if (est.perdidas < n) { est.perdidas++; return; } } return orig(a, v); }; return est; };
  const banco = (b, v) => post(h, '/api/chaves/' + b + '/banco', { ligar: v });
  after(async () => { if (h) await h.para(); });
  for (const b of ['56', '400', '550', '595']) {
    const [ANT, NOV] = NOVOS[b];
    test('B1 (BC' + b + '): UMA escrita perdida ao ligar banco: antigo 504; novo 200 e log reescritas=1', async () => {
      await prepara(b, ANT); perde(enderecos(b).cbBanco, true, 1); const r0 = await banco(b, true); assert.equal(r0.status, 504, 'antigo: ' + r0.status + ' ' + r0.t);
      await prepara(b, NOV); const est = perde(e.cbBanco, true, 1), r = await banco(b, true);
      assert.equal(r.status, 200, r.status + ' ' + r.t); assert.equal(h.plc.ler(e.cbBanco), true); assert.equal(est.recebidas, 2); assert.ok(JSON.stringify((await get(h, '/api/logs/' + b)).j).includes('reescritas=1'), 'log sem reescritas=1');
    });
    test('B2 (BC' + b + '): desligar banco com uma escrita perdida: 200', async () => {
      await prepara(b, NOV); assert.equal((await banco(b, true)).status, 200); const est = perde(e.cbBanco, false, 1), r = await banco(b, false);
      assert.equal(r.status, 200, r.status + ' ' + r.t); assert.equal(h.plc.ler(e.cbBanco), false); assert.equal(est.recebidas, 2);
    });
    test('B3 (BC' + b + '): perdas alem do limite: 504 sem quarentena (proximo clique funciona)', async () => {
      await prepara(b, NOV); perde(e.cbBanco, true, 3); const r = await banco(b, true);
      assert.equal(r.status, 504, r.status + ' ' + r.t); assert.match(r.j.erro, /SeletoraAuto\/ComOk/); assert.equal(r.j.incerto, true);
      const r2 = await banco(b, true); assert.equal(r2.status, 200, 'sem quarentena: ' + r2.status + ' ' + r2.t); assert.equal(h.plc.ler(e.cbBanco), true);
    });
    test('B4 (BC' + b + '): sem perda: 200 sem escrita extra', async () => {
      await prepara(b, NOV); const est = perde(e.cbBanco, true, 0), r = await banco(b, true); assert.equal(r.status, 200); assert.deepEqual(r.j, { ok: true }); assert.equal(est.recebidas, 1);
    });
    test('B5 (BC' + b + '): estatico: sem nos de capacidade e sem fio solto', () => {
      const f = JSON.parse(fs.readFileSync(caminhoFluxo(NOV), 'utf8')), ids = new Set(f.map(n => n.id));
      assert.ok(!f.some(n => /_c1_|_c2_/.test(n.id)), 'sobrou no C1/C2');
      for (const n of f) for (const ws of (n.wires || [])) for (const w of ws) assert.ok(ids.has(w), n.id + ' -> ' + w);
      for (const n of f.filter(x => x.type === 'group')) for (const x of n.nodes) assert.ok(ids.has(x), 'grupo ' + n.id + ' -> ' + x);
    });
  }
});
