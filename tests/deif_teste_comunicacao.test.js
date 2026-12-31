'use strict';
/* Prova o fluxo nodered/flows/deif-teste-comunicacao-v0.1.json: SO LEITURA (nada de escrita Modbus), 1 registrador FC04 em 22315, aba propria, JSON valido. NAO prova a comunicacao com o AGC 150 real. */
const { test } = require('node:test'); const assert = require('node:assert/strict'); const fs = require('fs'), path = require('path');
const N = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'nodered', 'flows', 'deif-teste-comunicacao-v0.1.json'), 'utf8'));
test('so leitura: nenhum no de escrita Modbus e nenhum function code de escrita', () => {
  assert.ok(!N.some(n => /modbus-(write|flex-write|flex-sequencer)/.test(n.type)), 'no de escrita');
  assert.ok(!N.some(n => /fc:\s*(5|6|15|16)\b/.test(n.func || '')), 'function code de escrita');
});
test('le 1 registrador FC04 no endereco 22315 e usa a escala 1', () => {
  const p = N.find(n => n.id === 'deif_t_prep'); assert.match(p.func, /fc: 4,.*address: 22315, quantity: 1/); assert.match(N.find(n => n.id === 'deif_t_ok').func, /raw \/ 10/);
});
test('aba propria, ids unicos, fios apontam para nos existentes, cliente Modbus TCP 502 e leitura ciclica nasce desativada', () => {
  const ids = N.map(n => n.id); assert.equal(new Set(ids).size, ids.length);
  for (const n of N) for (const w of (n.wires || []).flat()) assert.ok(ids.includes(w), n.id + ' -> ' + w);
  assert.ok(N.filter(n => n.z).every(n => n.z === 'deif_t_tab')); const c = N.find(n => n.type === 'modbus-client'); assert.equal(c.tcpPort, '502'); assert.equal(c.clienttype, 'tcp');
  assert.equal(N.find(n => n.id === 'deif_t_inj2').d, true);
});
