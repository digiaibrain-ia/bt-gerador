'use strict';
/* Prova o fluxo deif-teste-comunicacao-v0.4.json: SO LEITURA FC04, enderecos da planilha oficial, interpretador correto (escala, sinal, bits). NAO prova a comunicacao com o AGC 150 real. */
const { test } = require('node:test'); const assert = require('node:assert/strict'); const fs = require('fs'), path = require('path');
const N = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'nodered', 'flows', 'deif-teste-comunicacao-v0.4.json'), 'utf8'));
const F = id => N.find(n => n.id === id);
test('so leitura: sem no de escrita e sem FC 5/6/15/16', () => {
  assert.ok(!N.some(n => /modbus-(write|flex-write|flex-sequencer)/.test(n.type)));
  assert.ok(!N.some(n => /fc:\s*(5|6|15|16)\b/.test(n.func || '')));
});
test('4 blocos FC04 nos enderecos conferidos', () => {
  const f = F('deif_t_prep').func; assert.match(f, /fc: 4/);
  for (const [a, q] of [[501, 38], [558, 19], [1018, 2], [22315, 1]]) assert.match(f, new RegExp('address: ' + a + ', quantity: ' + q));
});
test('estrutura: ids unicos, fios validos, aba propria, 502, ciclico desativado', () => {
  const ids = N.map(n => n.id); assert.equal(new Set(ids).size, ids.length);
  for (const n of N) for (const w of (n.wires || []).flat()) assert.ok(ids.includes(w));
  assert.ok(N.filter(n => n.z).every(n => n.z === 'deif_t_tab')); assert.equal(F('deif_t_cli').tcpPort, '502'); assert.equal(F('deif_t_inj2').d, true); assert.equal(F('deif_t_get').keepMsgProperties, true);
});
function roda(bloco, regs) {
  const fn = new Function('msg', 'node', 'flow', F('deif_t_ok').func); const st = []; return fn({ bloco, payload: regs }, { status: s => st.push(s) }, { get: () => Date.now() }).payload;
}
test('interpretador: escala, sinal e bits', () => {
  const a = new Array(38).fill(0); a[0] = 380; a[6] = 6000; a[18] = 65535; a[37] = 98; // 501=380 V, 507=60,00 Hz, 519=-1 kW, 538 PF 0,98
  const o = roda('A_eletrico', a); assert.equal(o.tensaoV.L1L2, 380); assert.equal(o.frequenciaHz.L1, 60); assert.equal(o.potenciaKW.total, -1); assert.equal(o.fp, 0.98);
  const b = new Array(19).fill(0); b[9] = 242; b[18] = 1800; const ob = roda('B_contadores_bateria_rpm', b); assert.equal(ob.bateriaV, 24.2); assert.equal(ob.rpm, 1800);
  const oc = roda('C_status_modos', [(1 << 6) | (1 << 11), 1 << 3]); assert.equal(oc.motorRodando, true); assert.equal(oc.gbDesligado, true); assert.equal(oc.modo, 'AUTO');
  assert.equal(roda('D_bateria_22315', [242]).bateriaV, 24.2);
});
