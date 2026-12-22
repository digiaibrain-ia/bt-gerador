'use strict';
/* Modelo JavaScript da LOGICA do fb109_tempoEtapas (1515) / fb_tempoEt200Banco (ET200): mesmas regras, ciclo a ciclo. NAO prova o SCL compilado no TIA. */
const { test } = require('node:test'); const assert = require('node:assert/strict');
function fb(nSeg, janela = 15000) {
  const st = { ini: false, cmdAnt: [], pend: [], comp: [], alvo: [], t0: [], seg: [], semRet: [], stat: {} };
  const S = (i, a, s) => st.stat[i + ',' + a + ',' + s] || (st.stat[i + ',' + a + ',' + s] = { n: 0, ult: 0, min: 0, max: 0, soma: 0 });
  const fecha = i => { const a = st.alvo[i] ? 1 : 2;
    if (st.comp[i]) for (let s = 1; s <= nSeg; s++) { const v = st.seg[i][s]; if (v >= 0) { const e = S(i, a, s); if (e.n === 0) { e.min = e.max = v; } else { e.min = Math.min(e.min, v); e.max = Math.max(e.max, v); } e.n++; e.ult = v; e.soma += v; } }
    else st.semRet[i] = (st.semRet[i] || 0) + 1;
    st.pend[i] = false; st.comp[i] = false; };
  // cmd, ret = vetores; ev = {sobe1:bool (trecho 1 do 1515: reqSobe / ET200: saida), put:bool}; ver chamadas
  st.passo = (agora, cmd, retorno, obs) => {
    for (let i = 1; i <= 16; i++) {
      const borda = st.ini && !!cmd[i] !== !!st.cmdAnt[i];
      if (st.pend[i] && (st.comp[i] || borda || (agora - st.t0[i]) > janela)) fecha(i);
      if (borda) { st.pend[i] = true; st.comp[i] = false; st.alvo[i] = !!cmd[i]; st.t0[i] = agora; st.seg[i] = Array(nSeg + 1).fill(-1); }
      if (st.pend[i] && !st.comp[i]) {
        for (const [s, cond] of obs(i, st)) if (cond && st.seg[i][s] < 0 && (s === 1 || st.seg[i][s - 1] >= 0 || nSeg === 2)) st.seg[i][s] = agora - st.t0[i];
        if (!!retorno[i] === st.alvo[i]) { st.seg[i][nSeg] = agora - st.t0[i]; st.comp[i] = true; }
      }
      st.cmdAnt[i] = !!cmd[i];
    }
    st.ini = true; };
  st.S = S; return st;
}
test('1515: ligar, desligar e estatistica dos 3 trechos', () => {
  const f = fb(3), cmd = {}, sb = {}; let req = false, put = false;
  const obs = (i) => [[1, req], [2, put]];
  const ciclo = (t) => f.passo(t, cmd, sb, obs);
  ciclo(0); cmd[2] = true; ciclo(10); req = true; ciclo(20); req = false; ciclo(30); put = true; ciclo(60); put = false; ciclo(70); sb[2] = true; ciclo(120); ciclo(130);
  const e1 = f.S(2, 1, 1), e2 = f.S(2, 1, 2), e3 = f.S(2, 1, 3);
  assert.deepEqual([e1.n, e1.ult, e2.ult, e3.ult], [1, 10, 50, 110]);
  cmd[2] = false; ciclo(1000); sb[2] = false; ciclo(1200); ciclo(1210);
  assert.equal(f.S(2, 2, 3).n, 1); assert.equal(f.S(2, 2, 3).ult, 200); assert.equal(f.S(2, 1, 3).n, 1, 'ligar nao e misturado com desligar');
});
test('sem retorno na janela: conta nSemRet e NAO entra na estatistica', () => {
  const f = fb(3, 1000), cmd = {}, sb = {}, obs = () => [];
  f.passo(0, cmd, sb, obs); cmd[1] = true; f.passo(10, cmd, sb, obs); f.passo(2000, cmd, sb, obs);
  assert.equal(f.semRet[1], 1); assert.equal(f.S(1, 1, 3).n, 0);
});
test('comando muda antes do retorno: a medicao aberta fecha como incompleta e abre outra', () => {
  const f = fb(3), cmd = {}, sb = {}, obs = () => [];
  f.passo(0, cmd, sb, obs); cmd[3] = true; f.passo(10, cmd, sb, obs); cmd[3] = false; f.passo(50, cmd, sb, obs);
  assert.equal(f.semRet[3], 1); assert.ok(f.pend[3] && f.alvo[3] === false);
});
test('ET200 (2 trechos): saida e retorno; retorno provisorio = saida da trecho igual', () => {
  const f = fb(2), cmd = {}, aux = {}; let saida = false;
  const obs = () => [[1, saida]];
  f.passo(0, cmd, aux, obs); cmd[5] = true; f.passo(5, cmd, aux, obs); saida = true; aux[5] = true; f.passo(15, cmd, aux, obs); f.passo(25, cmd, aux, obs);
  assert.deepEqual([f.S(5, 1, 1).ult, f.S(5, 1, 2).ult], [10, 10]);
  // contato NA real: retorno 80 ms depois da saida
  cmd[5] = false; saida = false; f.passo(500, cmd, aux, obs); aux[5] = false; f.passo(520, cmd, aux, obs); f.passo(530, cmd, aux, obs);
  assert.equal(f.S(5, 2, 2).ult, 20);
});
test('primeiro ciclo (STOP->RUN) nao gera medicao falsa', () => {
  const f = fb(3), cmd = { 1: true }, sb = {}; f.passo(0, cmd, sb, () => []); assert.ok(!f.pend[1]);
});
