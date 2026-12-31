'use strict';
/* =====================================================================================================================
   FASE 4 / LOTE EM UM UNICO PEDIDO S7 (fluxos chaves-56 v3.16, chaves-400 v3.15, chaves-550 v1.16, chaves-595 v1.16) · 02/12/2026.
   PARA QUE SERVE (leigo): na bancada ~7 % de cada bit escrito nao pega na 1a tentativa; o lote mandava um pedido S7 por bit, em paralelo. Agora manda UM pedido com todos os bits.
   O QUE ESTE TESTE PROVA (Node-RED 5 real + PLC simulado; o no 's7 out' de teste conta pedidos e itens por pedido):
     P1  lote de 8 chaves: v3.15 = 8 pedidos de 1 item; v3.16 = 1 pedido de 8 itens; resultado igual (200, todas ligadas);
     P2  desligar e ligar no mesmo lote: o pedido vai em ORDEM (desligar primeiro) e o resultado e o esperado;
     P3  uma escrita perdida no lote: a reescrita tambem vai em 1 pedido (so a chave faltante) e fecha 200 com reescritas=1;
     P4  ligar UMA chave continua sendo 1 pedido de 1 item (nada mudou fora do lote);
     P5  estatico: dos 4 fluxos novos so mudam a aba e o no 'monta escritas por variavel'.
   NAO PROVA: que o PLC real deixe de perder bits; isso so a bancada diz (Validacao: comparar a taxa de reescritas).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');
const ANTIGO = 'chaves-56-api-v3.15', NOVO = 'chaves-56-api-v3.16';
const PARES = [['chaves-56-api-v3.15', 'chaves-56-api-v3.16'], ['chaves-400-api-v3.14', 'chaves-400-api-v3.15'], ['chaves-550-api-v1.15', 'chaves-550-api-v1.16'], ['chaves-595-api-v1.15', 'chaves-595-api-v1.16']];

describe('Lote em pedido unico: estatico', () => {
  for (const [antes, depois] of PARES) test('P5: ' + depois + ' so difere de ' + antes + ' na aba e no no monta', () => {
    const a = JSON.parse(fs.readFileSync(caminhoFluxo(antes), 'utf8')), d = JSON.parse(fs.readFileSync(caminhoFluxo(depois), 'utf8')), poA = Object.fromEntries(a.map(n => [n.id, n]));
    assert.deepEqual(d.map(n => n.id).sort(), a.map(n => n.id).sort());
    assert.deepEqual(d.filter(n => JSON.stringify(n) !== JSON.stringify(poA[n.id])).map(n => n.type === 'tab' ? 'tab' : n.name).sort(), ['monta escritas por variavel', 'tab']);
  });
});

describe('Lote em pedido unico: Node-RED real + PLC simulado (BC56)', () => {
  let h, e;
  const prepara = async fluxo => { if (h) await h.para(); h = await sobe({ fluxos: [fluxo], env: ENV_TESTE }); e = enderecos('56'); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura'); await new Promise(r => setTimeout(r, 1500)); h.plc.pedidosS7 = []; };
  const lote = b => post(h, '/api/chaves/56/lote', b);
  after(async () => { if (h) await h.para(); });

  test('P1: lote de 8: v3.15 = 8 pedidos de 1 item; v3.16 = 1 pedido de 8 itens; mesmo resultado', async () => {
    await prepara(ANTIGO); const r0 = await lote({ ligar: [1, 2, 3, 4, 5, 6, 7, 8] }); assert.equal(r0.status, 200); assert.deepEqual(h.plc.pedidosS7, [1, 1, 1, 1, 1, 1, 1, 1]);
    await prepara(NOVO); const r = await lote({ ligar: [1, 2, 3, 4, 5, 6, 7, 8] }); assert.equal(r.status, 200, r.t); assert.deepEqual(r.j.ligadas, [1, 2, 3, 4, 5, 6, 7, 8]); assert.deepEqual(h.plc.pedidosS7, [8]);
    for (let i = 1; i <= 8; i++) assert.equal(h.plc.ler(e.cb(i)), true, 'chave ' + i);
  });

  test('P2: desligar e ligar no mesmo lote: pedido unico, desligar primeiro', async () => {
    await prepara(NOVO); assert.equal((await lote({ ligar: [1, 2] })).status, 200); h.plc.pedidosS7 = []; h.plc.trace.length = 0;
    const r = await lote({ desligar: [1, 2], ligar: [3, 4] }); assert.equal(r.status, 200, r.t); assert.deepEqual(h.plc.pedidosS7, [4]);
    const ordem = h.plc.trace.filter(x => x.ok).sort((a, b) => a.ordem - b.ordem).map(x => x.addr); assert.deepEqual(ordem, [e.cb(1), e.cb(2), e.cb(3), e.cb(4)], 'ordem de aplicacao: desligar primeiro');
    assert.deepEqual([1, 2, 3, 4].map(i => h.plc.ler(e.cb(i))), [false, false, true, true]);
  });

  test('P3: uma escrita perdida no lote: a reescrita vai em 1 pedido so com a chave faltante', async () => {
    await prepara(NOVO); const orig = h.plc.escrever.bind(h.plc); let perde = 1; h.plc.escrever = (a, v) => { if (perde > 0 && a === e.cb(8) && v === true) { perde--; return; } return orig(a, v); };
    const r = await lote({ ligar: [1, 2, 3, 4, 5, 6, 7, 8] }); assert.equal(r.status, 200, r.t); assert.equal(r.j.reescritas, 1); assert.deepEqual(h.plc.pedidosS7, [8, 1]); assert.equal(h.plc.ler(e.cb(8)), true);
  });

  test('P4: ligar UMA chave continua 1 pedido de 1 item', async () => {
    await prepara(NOVO); const r = await post(h, '/api/chaves/56/ligar', { indice: 3, ligar: true }); assert.equal(r.status, 200); assert.deepEqual(h.plc.pedidosS7, [1]);
  });
});
