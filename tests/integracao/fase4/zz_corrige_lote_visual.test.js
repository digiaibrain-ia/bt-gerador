'use strict';
/* =====================================================================================================================
   FASE 4 / CORRECAO APOS TESTE DE BANCADA 02/12/2026 (noite): chaves-56 v3.18, chaves-400 v3.17, chaves-550 v1.18, chaves-595 v1.18.
   O PLC real recusou o lote em pedido unico (erro 0x8104 em todos os lotes). Estes fluxos voltam ao 1 pedido S7 por bit, corrigem a versao da nota de cabecalho e afastam um no sobreposto.
   K1 estatico: so mudam aba, 'monta escritas por variavel', nota de cabecalho e 'reserva de capacidade' (x); K2 o 'monta' fica IDENTICO ao da v3.15-equivalente (sem lote unico);
   K3 a nota de cabecalho tem a mesma versao da aba; K4 nenhum no da area compartilhada fica sobreposto (largura pelo nome); K5 Node-RED real: lote de 8 = 8 pedidos de 1 item e a guarda 409 continua.
   NAO PROVA: que o PLC real aceite o lote (so a bancada).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');
const PARES = [['chaves-56-api-v3.17', 'chaves-56-api-v3.18'], ['chaves-400-api-v3.16', 'chaves-400-api-v3.17'], ['chaves-550-api-v1.17', 'chaves-550-api-v1.18'], ['chaves-595-api-v1.17', 'chaves-595-api-v1.18']];
const le = n => JSON.parse(fs.readFileSync(caminhoFluxo(n), 'utf8'));
describe('Correcao lote/visual: estatico', () => {
  for (const [antes, depois] of PARES) {
    test('K1/K2: ' + depois + ' difere de ' + antes + ' so em aba, monta, nota e reserva; monta sem lote unico', () => {
      const a = le(antes), d = le(depois), po = Object.fromEntries(a.map(n => [n.id, n]));
      assert.deepEqual(d.map(n => n.id).sort(), a.map(n => n.id).sort());
      assert.deepEqual(d.filter(n => JSON.stringify(n) !== JSON.stringify(po[n.id])).map(n => n.type === 'tab' ? 'tab' : n.name).sort(), ['Chaves BC' + (depois.includes('-595-') ? '59,5' : depois.split('-')[1]) + ' (API) v' + depois.split('-v')[1] + ' — leia o info (ícone i)', 'monta escritas por variavel', 'reserva de capacidade na saida da fila (C2)', 'tab'].sort());
      const m = d.find(n => n.name === 'monta escritas por variavel').func; assert.ok(!m.includes('UNICO pedido') && !m.includes('num pedido so'));
    });
    test('K3/K4: ' + depois + ': nota com a versao da aba e sem nos sobrepostos', () => {
      const d = le(depois), tab = d.find(n => n.type === 'tab'), v = tab.label.match(/v\d+\.\d+/)[0], nota = d.find(n => n.name && n.name.includes('leia o info'));
      assert.ok(nota.name.includes(v), nota.name + ' x ' + tab.label);
      const larg = n => Math.max(110, 7 * (n.name || n.type).length + 55), ns = d.filter(n => n.x !== undefined && !['group', 'tab', 'link in', 'link out', 'comment'].includes(n.type)), ov = [];
      for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) { const a = ns[i], b = ns[j]; if (a.z === b.z && Math.abs(a.y - b.y) < 26 && Math.abs(a.x - b.x) < (larg(a) + larg(b)) / 2) ov.push(a.name + ' x ' + b.name); }
      assert.deepEqual(ov, []);
    });
  }
});
describe('Correcao lote/visual: Node-RED real + PLC simulado (BC56 v3.18)', () => {
  let h, e;
  after(async () => { if (h) await h.para(); });
  test('K5: lote de 8 = 8 pedidos de 1 item, resultado 200; guarda 409 do Patamar continua', async () => {
    h = await sobe({ fluxos: ['chaves-56-api-v3.18'], env: ENV_TESTE }); e = enderecos('56'); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000)); await new Promise(r => setTimeout(r, 1500)); h.plc.pedidosS7 = [];
    const r = await post(h, '/api/chaves/56/lote', { ligar: [1, 2, 3, 4, 5, 6, 7, 8] }); assert.equal(r.status, 200, r.t); assert.deepEqual(h.plc.pedidosS7, [1, 1, 1, 1, 1, 1, 1, 1]);
    for (let i = 1; i <= 8; i++) assert.equal(h.plc.ler(e.cb(i)), true);
    assert.ok(le('chaves-56-api-v3.18').find(n => n.name === 'valida ligar').func.includes('PATAMAR_NO_PLC'));
  });
});
