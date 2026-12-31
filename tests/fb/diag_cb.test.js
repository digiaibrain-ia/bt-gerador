'use strict';
/* tests/fb/diag_cb.test.js — MODELO em JavaScript do fb102_diagCb v0.1 (plc/bt2/diagnostico_cb_v0.1). Prova a LOGICA de classificacao (subida, queda externa, queda interna e motivo);
   NAO prova o SCL compilado nem o 1515: o SCL tem que ser compilado no TIA. Mantenha este modelo igual ao SCL. 01/12/2026 */
const { test } = require('node:test'); const assert = require('node:assert/strict');
function novoFb() {
  const s = { iniciado: false, ciclo: 0, seq: 0, prox: 0, chaveSelAnt: 0, pre: Array(17).fill(false), posAnt: Array(17).fill(false), nSub: Array(17).fill(0), nInt: Array(17).fill(0), nExt: Array(17).fill(0), lista: Array.from({ length: 64 }, () => ({ n: 0 })), qInt: 0, qExt: 0, zera: false };
  s.chama = (depois, e) => {   // e = { cb[1..16], lig, sel, com, chaveSel, hab[], falha[], colado[], sb[] }
    if (s.zera) { s.nSub.fill(0); s.nInt.fill(0); s.nExt.fill(0); s.lista.forEach(x => x.n = 0); s.qInt = s.qExt = s.seq = s.prox = 0; s.zera = false; }
    if (!depois) s.ciclo++;
    for (let i = 1; i <= 16; i++) {
      let tipo = 0, motivo = 0;
      if (!depois) {
        if (s.iniciado && e.cb[i] !== s.posAnt[i]) { if (e.cb[i]) s.nSub[i]++; else { s.nExt[i]++; s.qExt++; tipo = 3; motivo = 100; } }
        s.pre[i] = e.cb[i];
      } else {
        if (s.iniciado && s.pre[i] && !e.cb[i]) {
          s.nInt[i]++; s.qInt++; tipo = 2;
          if (!e.lig) motivo = !e.sel ? 2 : 1; else if (!e.hab[i]) motivo = 3; else if (e.falha[i] || e.colado[i]) motivo = 4; else if (e.chaveSel !== s.chaveSelAnt) motivo = 5; else motivo = 0;
        }
        s.posAnt[i] = e.cb[i];
      }
      if (tipo === 2) { s.seq++; s.lista[s.prox] = { n: s.seq, ciclo: s.ciclo, chave: i, tipo, motivo, lig: e.lig, sel: e.sel, hab: e.hab[i], falha: e.falha[i], colado: e.colado[i], sb: e.sb[i], chaveSel: e.chaveSel }; s.prox = (s.prox + 1) % 64; }
    }
    if (depois) { s.chaveSelAnt = e.chaveSel; s.iniciado = true; }
  };
  return s;
}
const ent = (o = {}) => Object.assign({ cb: Array(17).fill(false), lig: true, sel: true, com: true, chaveSel: 0, hab: Array(17).fill(true), falha: Array(17).fill(false), colado: Array(17).fill(false), sb: Array(17).fill(false) }, o);
// um ciclo do OB1: antes -> (programa muda o cb) -> depois. `fora` = valores que chegam por escrita de fora ANTES do ciclo; `prog` = o que o programa zera no ciclo
function ciclo(fb, e, fora = {}, prog = {}) { Object.assign(e.cb, fora); fb.chama(false, e); Object.assign(e.cb, prog); fb.chama(true, e); }

test('D1: primeiro ciclo (STOP->RUN) nao gera evento falso', () => { const fb = novoFb(), e = ent({ cb: Object.assign(Array(17).fill(false), { 3: true }) }); ciclo(fb, e); assert.equal(fb.seq, 0); assert.equal(fb.nSub[3], 0); });
test('D2: escrita de fora que CHEGA conta uma subida; o desligar de fora e queda EXTERNA (tipo 3, motivo 100)', () => {
  const fb = novoFb(), e = ent(); ciclo(fb, e); ciclo(fb, e, { 3: true }); assert.equal(fb.nSub[3], 1); ciclo(fb, e); ciclo(fb, e, { 3: false });
  assert.equal(fb.nExt[3], 1); assert.equal(fb.qExt, 1); assert.equal(fb.qInt, 0); assert.equal(fb.seq, 0, 'v0.2: queda externa nao entra na lista');
});
test('D3: comando que NAO chega (nenhuma subida, nenhum evento): e a assinatura de escrita perdida antes do PLC', () => {
  const fb = novoFb(), e = ent(); ciclo(fb, e); for (let k = 0; k < 5; k++) ciclo(fb, e); assert.equal(fb.nSub[3], 0); assert.equal(fb.seq, 0);
});
test('D4: o programa derruba a chave NO MESMO ciclo: queda INTERNA com o motivo certo', () => {
  const casos = [['banco desligado', { lig: true }, 1, e => { e.lig = false; }], ['seletora fora de Auto', {}, 2, e => { e.lig = false; e.sel = false; }], ['desabilitada', {}, 3, e => { e.hab[3] = false; }],
    ['falha de retorno', {}, 4, e => { e.falha[3] = true; }], ['troca de chaveSel', {}, 5, e => { e.chaveSel = 7; }], ['nao identificada', {}, 0, e => {}]];
  for (const [nome, , motivo, prep] of casos) {
    const fb = novoFb(), e = ent(); ciclo(fb, e); ciclo(fb, e, { 3: true }); ciclo(fb, e); fb.chama(false, e); prep(e); e.cb[3] = false; fb.chama(true, e);
    assert.equal(fb.qInt, 1, nome); assert.equal(fb.lista[0].tipo, 2, nome); assert.equal(fb.lista[0].motivo, motivo, nome);
  }
});
test('D5: subida + queda interna no mesmo comando (o caso "foi derrubado"): 1 subida, 1 queda interna, 0 externa', () => {
  const fb = novoFb(), e = ent(); ciclo(fb, e); ciclo(fb, e, { 2: true }, { 2: false }); assert.equal(fb.nSub[2], 1); assert.equal(fb.nInt[2], 1); assert.equal(fb.nExt[2], 0);
});
test('D6: a lista guarda os ULTIMOS 64 eventos INTERNOS (circular) e "zera" limpa tudo; 200 desligares legitimos nao a enchem', () => {
  const fb = novoFb(), e = ent(); ciclo(fb, e); for (let k = 0; k < 200; k++) { ciclo(fb, e, { 5: true }); ciclo(fb, e, { 5: false }); } assert.equal(fb.seq, 0); assert.equal(fb.qExt, 200); assert.equal(fb.nSub[5], 200);
  for (let k = 0; k < 70; k++) ciclo(fb, e, { 5: true }, { 5: false });
  assert.equal(fb.seq, 70); assert.equal(Math.max(...fb.lista.map(x => x.n)), 70); assert.equal(Math.min(...fb.lista.map(x => x.n)), 7); fb.zera = true; fb.chama(false, e);
  assert.equal(fb.qExt, 0); assert.ok(fb.lista.every(x => x.n === 0)); assert.equal(fb.nSub[5], 0);
});
