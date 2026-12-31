'use strict';
/* tests/fb/patamar_plc_v04.test.js — o que MUDOU no fb108_patamarPlc v0.4 (10/12/2026): kW em inteiros e parametros FIXOS. Modelo: patamar_plc_v0.4.js (espelha o SCL).
   Os 11 cenarios de regra (A1..A11) rodam tambem contra o v0.4 em patamar_plc.test.js. NAO prova o SCL compilado nem o 1515. */
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { PAR, milli, novoFb, novaIf, novoEt200, novoBanco, bit, EST, MOT } = require('./patamar_plc_v0.4.js');
const sel = (...ks) => ks.reduce((m, k) => m | bit(k), 0);
const roda = (fb, et, E, If, ms, dt = 10, log) => { for (let t = 0; t < ms; t += dt) { fb.passo(dt, E, If); et.passo(dt, E); if (log) log(t, E, If); } };
const cena = (n = 13, kw = 5) => { const fb = novoFb(), et = novoEt200(200), E = novoBanco(n, kw), If = novaIf(); If.ativo = true; return { fb, et, E, If }; };
const ligadas = E => { const r = []; for (let i = 1; i <= E.n; i++) if (E.cb[i]) r.push(i); return r; };

test('N1 parametros FIXOS: grupo, espaco, confirmacao e histerese escritos no pedido sao ignorados e o FB devolve o valor fixo', () => {
  const { fb, et, E, If } = cena(); If.modo = 1; If.selecao = sel(1, 2, 3, 4, 5, 7); If.grupo = 8; If.espacoMs = 0; If.confMs = 1; If.histMs = 0;
  const marcas = []; roda(fb, et, E, If, 3000, 10, (t, E) => { const l = ligadas(E).length; if (!marcas.length || marcas[marcas.length - 1][1] !== l) marcas.push([t, l]); });
  assert.deepEqual(marcas.map(m => m[1]), [3, 6], 'grupos de 3 (nao de 8)'); assert.ok(marcas[1][0] - marcas[0][0] >= PAR.espacoMs, 'espaco de 1000 ms entre grupos (nao 0)');
  assert.deepEqual([If.grupo, If.espacoMs, If.confMs, If.histMs], [3, 1000, 3000, 2000], 'o FB devolve o valor fixo no pedido');
  assert.notEqual(If.estado, EST.FALHA, 'confMs=1 escrito nao pode causar falha: vale 3000');
});

test('N2 kW em inteiros: 10 chaves de 0,1 kW cabem EXATAMENTE em kwTotalMax = 1,0 e kwPlano sai 1,0', () => {
  const { fb, et, E, If } = cena(10, 0.1); If.modo = 1; If.selecao = sel(1, 2, 3, 4, 5, 6, 7, 8, 9, 10); If.kwTotalMax = 1.0;
  roda(fb, et, E, If, 6000); assert.equal(ligadas(E).length, 10, 'as 10 entram'); assert.equal(If.kwPlano, 1); assert.equal(If.kwAplicado, 1); assert.equal(If.kwDiferenca, 0); assert.notEqual(If.motivo, MOT.TOTAL_EXCEDE);
});

test('N3 limite por passo exato: 7 chaves de 0,1 kW com kwPassoMax = 0,3 entram em grupos de 3 (nunca 4)', () => {
  const { fb, et, E, If } = cena(7, 0.1); If.modo = 1; If.selecao = sel(1, 2, 3, 4, 5, 6, 7); If.kwPassoMax = 0.3; const grupos = []; let ant = 0;
  roda(fb, et, E, If, 8000, 10, (t, E) => { const l = ligadas(E).length; if (l !== ant) { grupos.push(l - ant); ant = l; } }); assert.deepEqual(grupos, [3, 3, 1]);
});

test('N4 somas com kW decimais (4,1 / 3,7 / 0,3): kwPlano e kwAplicado = soma exata em milesimos', () => {
  const { fb, et, E, If } = cena(3, 1); E.nominal[1] = 4.1; E.nominal[2] = 3.7; E.nominal[3] = 0.3; If.modo = 1; If.selecao = sel(1, 2, 3);
  roda(fb, et, E, If, 3000); assert.equal(If.kwPlano, 8.1); assert.equal(If.kwAplicado, 8.1); assert.equal(If.kwDiferenca, 0);
});

test('N5 por que inteiros: em REAL de 32 bits (como no S7) 7 x 0,1 passa de 0,7 e bloquearia a 7a chave', () => {
  const f = Math.fround; let s = 0; for (let i = 0; i < 7; i++) s = f(s + f(0.1));
  assert.ok(s > f(0.7), 'em REAL32 a soma passa do limite: ' + s + ' > ' + f(0.7));   // o SCL v0.3 comparava REAL sem tolerancia
  let m = 0; for (let i = 0; i < 7; i++) m += milli(0.1); assert.equal(m, milli(0.7), 'em inteiros (milesimos) a soma e exata');
});

test('N6 o SCL v0.4 (rascunho) espelha o modelo: constantes fixas, nenhuma comparacao de kW em REAL, nenhum uso dos parametros escritos', () => {
  const scl = require('fs').readFileSync(require('path').join(__dirname, '../../plc/bt2/patamar_plc_v0.4/fb108_patamarPlc_v0.4.scl'), 'utf8');
  const c = n => new RegExp(n + ' : (Int|DInt) := (\\d+);').exec(scl);
  assert.equal(c('GRUPO')[2], String(PAR.grupo)); assert.equal(c('ESPACO_MS')[2], String(PAR.espacoMs)); assert.equal(c('CONF_MS')[2], String(PAR.confMs)); assert.equal(c('HIST_MS')[2], String(PAR.histMs));
  assert.ok(!/kw(Ap|Pl)?\s*:\s*Real/i.test(scl.replace(/\/\/.*$/gm, '')), 'somas de kW nao podem ser REAL');
  assert.ok(!/Pat\.kwPassoMax\s*[>]|Pat\.kwTotalMax\s*[>]/.test(scl), 'limite comparado em REAL');
  const sem = scl.replace(/\/\/.*$/gm, ''); ['#Pat.grupo', '#Pat.espacoMs', '#Pat.confMs', '#Pat.histMs'].forEach(k => { const usos = sem.split(k).length - 1, ecos = (sem.match(new RegExp(k.replace('.', '\\.') + ' := #'))||[]).length; assert.equal(usos, ecos, k + ' so pode aparecer no eco de saida'); });
  assert.ok(/REAL_TO_DINT\(#KwNominal\[#i\] \* 1000\.0\)/.test(scl) && /DINT_TO_REAL\(#kwPl\) \/ 1000\.0/.test(scl));
});
