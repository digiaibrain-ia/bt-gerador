'use strict';
/* Prova o fluxo deif-diagnostico-v0.1.json: SO LEITURA (FC01-04), 7 pedidos x 3 IDs, coleta monta a tabela. NAO prova a comunicacao com o AGC 150. */
const { test } = require('node:test'); const assert = require('node:assert/strict'); const fs = require('fs'), path = require('path');
const N = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'nodered', 'flows', 'deif-diagnostico-v0.1.json'), 'utf8')); const F = id => N.find(n => n.id === id);
test('so leitura e estrutura valida', () => {
  assert.ok(!N.some(n => /modbus-(write|flex-write|flex-sequencer)/.test(n.type))); assert.ok(!/fc:\s*(5|6|15|16)\b/.test(F('deif_d_prep').func));
  const ids = N.map(n => n.id); assert.equal(new Set(ids).size, ids.length); for (const n of N) for (const w of (n.wires || []).flat()) assert.ok(ids.includes(w));
  assert.equal(F('deif_d_cli').tcpPort, '502'); assert.equal(F('deif_d_cli').tcpHost, '192.168.1.100');
});
test('monta 21 leituras e a coleta junta ok e erro', () => {
  const env = []; const flowM = {}; const flow = { get: k => flowM[k], set: (k, v) => { flowM[k] = v; } };
  new Function('msg', 'node', 'flow', F('deif_d_prep').func)({}, { send: m => env.push(m) }, flow); assert.equal(env.length, 21); assert.ok(env.every(m => [1, 2, 3, 4].includes(m.payload.fc)));
  assert.deepEqual([...new Set(env.map(m => m.payload.unitid))], [1, 0, 3]);
  const out = []; const ctx = {}; const timers = []; const col = new Function('msg', 'node', 'flow', 'context', 'setTimeout', 'clearTimeout', F('deif_d_col').func);
  const nd = { status() {}, send: m => out.push(m) }; const c = { get: k => ctx[k], set: (k, v) => { ctx[k] = v; } }; const st = (f) => { timers.push(f); return timers.length; };
  env.forEach((m, i) => col(i % 2 ? Object.assign({}, m, { error: new Error('Modbus exception 1: Illegal function') }) : Object.assign({}, m, { payload: [242] }), nd, flow, c, st, () => {}));
  timers[timers.length - 1](); assert.equal(out.length, 1); assert.equal(out[0].payload.recebidas, 21); assert.ok(out[0].payload.tabela.some(x => x.startsWith('✔')) && out[0].payload.tabela.some(x => x.includes('Illegal function')));
});
