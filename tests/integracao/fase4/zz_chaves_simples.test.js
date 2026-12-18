'use strict';
/* =====================================================================================================================
   FLUXO SIMPLES DAS CHAVES (chaves-56-simples-v0.2) · 02/12/2026. Node-RED 5 real + PLC simulado.
   S1 ligar 1 chave: 200, cb ligado, 0 reescritas, 1 pedido S7 de 1 item; S2 1a escrita perdida: reescreve sozinho e fecha 200 (reescritas>=1);
   S3 lote de 8 (desligar e ligar): 200, 8 pedidos de 1 item; S4 PLC nunca aplica: 504 em ~5 s com a lista das que faltaram;
   S5 depois de confirmado, se o PLC derrubar a chave o fluxo NAO liga de novo (seguranca e do PLC); S6 GET traz o contrato usado pelo HTML + 403 sem origem + 400 indice invalido; S7 tamanho do fluxo.
   NAO PROVA: o PLC real (so a bancada diz se a taxa de reescrita cai ou some).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');
const FLUXO = 'chaves-56-simples-v0.2';
describe('Fluxo simples BC56', () => {
  let h, e;
  const sobeNovo = async () => { if (h) await h.para(); h = await sobe({ fluxos: [FLUXO], env: ENV_TESTE }); e = enderecos('56'); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'sem leitura'); await new Promise(r => setTimeout(r, 800)); h.plc.pedidosS7 = []; };
  after(async () => { if (h) await h.para(); });

  test('S1: ligar 1 chave', async () => { await sobeNovo(); const r = await post(h, '/api/chaves/56/ligar', { indice: 3, ligar: true }); assert.equal(r.status, 200, r.t); assert.equal(r.j.reescritas, 0); assert.equal(h.plc.ler(e.cb(3)), true); assert.deepEqual(h.plc.pedidosS7, [1]);
    const d = await post(h, '/api/chaves/56/ligar', { indice: 3, ligar: false }); assert.equal(d.status, 200); assert.equal(h.plc.ler(e.cb(3)), false); });
  test('S2: 1a escrita perdida: reescreve e fecha 200', async () => { await sobeNovo(); const orig = h.plc.escrever.bind(h.plc); let perde = 2; h.plc.escrever = (a, v) => { if (perde > 0 && a === e.cb(5) && v === true) { perde--; return; } return orig(a, v); };
    const r = await post(h, '/api/chaves/56/ligar', { indice: 5, ligar: true }); assert.equal(r.status, 200, r.t); assert.ok(r.j.reescritas >= 1, 'reescritas=' + r.j.reescritas); assert.equal(h.plc.ler(e.cb(5)), true); });
  test('S3: lote de 8 (liga) e depois lote desligar+ligar', async () => { await sobeNovo(); const r = await post(h, '/api/chaves/56/lote', { ligar: [1, 2, 3, 4, 5, 6, 7, 8] }); assert.equal(r.status, 200, r.t); assert.deepEqual(h.plc.pedidosS7, [1, 1, 1, 1, 1, 1, 1, 1]);
    for (let i = 1; i <= 8; i++) assert.equal(h.plc.ler(e.cb(i)), true); const r2 = await post(h, '/api/chaves/56/lote', { desligar: [1, 2], ligar: [9, 10] }); assert.equal(r2.status, 200, r2.t);
    assert.deepEqual([1, 2, 9, 10].map(i => h.plc.ler(e.cb(i))), [false, false, true, true]); });
  test('S4: PLC nunca aplica: 504 com a lista das que faltaram', async () => { await sobeNovo(); const orig = h.plc.escrever.bind(h.plc); h.plc.escrever = (a, v) => { if (a === e.cb(7)) return; return orig(a, v); };
    const t0 = Date.now(); const r = await post(h, '/api/chaves/56/lote', { ligar: [6, 7] }); assert.equal(r.status, 504, r.t); assert.deepEqual(r.j.faltam, [7]); assert.ok(Date.now() - t0 >= 4500 && Date.now() - t0 < 7500, 'tempo ' + (Date.now() - t0)); assert.ok(r.j.reescritas >= 5); });
  test('S5: confirmado e depois derrubado pelo PLC: o fluxo nao liga de novo', async () => { await sobeNovo(); assert.equal((await post(h, '/api/chaves/56/ligar', { indice: 2, ligar: true })).status, 200); h.plc.pedidosS7 = [];
    h.plc.escrever(e.cb(2), false); await new Promise(r => setTimeout(r, 1500)); assert.equal(h.plc.ler(e.cb(2)), false); assert.deepEqual(h.plc.pedidosS7, []); });
  test('S6: GET (contrato), 403 sem origem, 400 indice invalido, 400 lote vazio', async () => { await sobeNovo(); const g = await get(h, '/api/chaves/56'); assert.equal(g.status, 200);
    for (const k of ['habilitada', 'ligada', 'cbLigar', 'habResp', 'falhaRetorno', 'contatorColado']) assert.equal(g.j[k].length, 16, k); assert.equal(g.j.bancoLigado, true);
    const sem = await fetch(h.url + '/api/chaves/56/ligar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ indice: 1, ligar: true }) }); assert.equal(sem.status, 403);
    assert.equal((await post(h, '/api/chaves/56/ligar', { indice: 17, ligar: true })).status, 400); assert.equal((await post(h, '/api/chaves/56/lote', {})).status, 400); });

  test('S8: ligar/desligar o BANCO (LigarBanco), 409 sem ComOk ou com seletora em Manual, desligar sempre permitido', async () => { await sobeNovo();
    h.plc.escrever(e.comOk, true); h.plc.escrever(e.seletora, true); h.plc.escrever(e.cbBanco, false); await new Promise(r => setTimeout(r, 600));
    const on = await post(h, '/api/chaves/56/banco', { ligar: true }); assert.equal(on.status, 200, on.t); assert.equal(h.plc.ler(e.cbBanco), true);
    const off = await post(h, '/api/chaves/56/banco', { ligar: false }); assert.equal(off.status, 200, off.t); assert.equal(h.plc.ler(e.cbBanco), false);
    h.plc.escrever(e.seletora, false); await new Promise(r => setTimeout(r, 600)); const man = await post(h, '/api/chaves/56/banco', { ligar: true }); assert.equal(man.status, 409, man.t); assert.equal(h.plc.ler(e.cbBanco), false);
    h.plc.escrever(e.seletora, true); h.plc.escrever(e.comOk, false); await new Promise(r => setTimeout(r, 600)); const sem = await post(h, '/api/chaves/56/banco', { ligar: true }); assert.equal(sem.status, 409, sem.t);
    h.plc.escrever(e.cbBanco, true); await new Promise(r => setTimeout(r, 600)); assert.equal((await post(h, '/api/chaves/56/banco', { ligar: false })).status, 200); assert.equal(h.plc.ler(e.cbBanco), false);
    assert.equal((await post(h, '/api/chaves/56/banco', { ligar: 'sim' })).status, 400); });
  test('S9: habilitar / desabilitar chave e selecionar chave (so com banco ligado e chave habilitada)', async () => { await sobeNovo();
    assert.equal((await post(h, '/api/chaves/56/habilitar', { indice: 4, habilitada: false })).status, 200); assert.equal(h.plc.ler(e.hab(4)), false);
    assert.equal((await post(h, '/api/chaves/56/habilitar', { indice: 4, habilitada: true })).status, 200); assert.equal(h.plc.ler(e.hab(4)), true);
    assert.equal((await post(h, '/api/chaves/56/habilitar', { indice: 14, habilitada: true })).status, 400);
    const s = await post(h, '/api/chaves/56/selecionar', { indice: 3 }); assert.equal(s.status, 200, s.t); assert.equal(h.plc.ler(e.chaveSel), 3);
    assert.equal((await post(h, '/api/chaves/56/selecionar', { indice: 0 })).status, 200); assert.equal(h.plc.ler(e.chaveSel), 0);
    await post(h, '/api/chaves/56/habilitar', { indice: 5, habilitada: false }); assert.equal((await post(h, '/api/chaves/56/selecionar', { indice: 5 })).status, 400);
    h.plc.escrever(e.cbBanco, false); await new Promise(r => setTimeout(r, 600)); assert.equal((await post(h, '/api/chaves/56/selecionar', { indice: 2 })).status, 409); });
  test('S7: o fluxo e pequeno e so escreve CbLigar', () => { const f = JSON.parse(fs.readFileSync(caminhoFluxo(FLUXO), 'utf8')); assert.ok(f.length <= 30, f.length + ' nos'); assert.equal(f.filter(n => n.type === 's7 out').length, 1);
    assert.ok(!f.some(n => n.type === 'delay'), 'sem espera'); });
});
