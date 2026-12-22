'use strict';
/* =====================================================================================================================
   degraus_exatos.test.js — O CÁLCULO DOS DEGRAUS NÃO PODE ERRAR CONTA (pedido do Reginaldo, 10/12/2026).
   PARA QUE SERVE (leigo): confere, para TODAS as potências de gerador do catálogo e para os patamares 30, 50, 100 e 107 %, que
   (1) o alvo em kW é exato, (2) a seleção de chaves nunca passa do alvo (ou, no 107 %, fica dentro do excesso aceito) e é a MELHOR possível,
   (3) os sub-degraus (35, 40, 45 % ...) são exatos. A conta de referência usa só números INTEIROS (milésimos de kW), sem decimal.
   O QUE PROVA: o módulo rodizio_chaves_v0.7 (o mesmo copiado no medidor 1.10.249). NÃO PROVA: PLC nem Node-RED reais.
   ===================================================================================================================== */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const R = require('../../dashboard/modulos-fonte/rodizio_chaves_v0.7.js');
const R06 = require('../../dashboard/modulos-fonte/rodizio_chaves_v0.6.js');

const K56 = [5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 3], K400 = [5, 5, 10, 10, 10, 10, 50, 50, 50, 50, 50, 50, 50];
const banco = (id, k) => ({ id, kws: k, habil: k.map(() => true), estado: { acion: k.map(() => 0), horas: k.map(() => 0) }, atual: k.map(() => false) });
const M = k => Math.round(k * 1000);   // kW -> milésimos de kW (inteiro)
// potências (kW a 100 %) = as do catálogo + as do ensaio de 09/12/2026
const KW100 = (() => {
  const s = new Set([29.1, 54.5, 90.9, 145.5, 229.1, 290.9, 327.3, 363.6, 9, 40, 91]);
  const csv = fs.readFileSync(path.join(__dirname, '../../catalogo/catalogo_modelos_v0.1.csv'), 'utf8').split('\n').slice(1);
  for (const l of csv) { const v = parseFloat(l.split(';')[14]); if (v > 0 && v < 1500) s.add(v); }
  return [...s].sort((a, b) => a - b);
})();
// todas as somas possíveis dos dois bancos (BC56 + BC400), em milésimos de kW, por programação dinâmica inteira
const SOMAS = (() => { let S = new Set([0]); for (const k of [...K56, ...K400]) { const n = new Set(S); for (const s of S) n.add(s + M(k)); S = n; } return [...S].sort((a, b) => a - b); })();

test('alvoKw: igual à conta exata em inteiros para todas as potências x 0..110 %', () => {
  for (const kw of KW100) for (let pct = 0; pct <= 110; pct++) {
    const esperado = Math.floor((M(kw) * pct + 50) / 100) / 1000;   // arredonda metade para cima, só com inteiros
    assert.equal(R.alvoKw(kw, pct), esperado, `${kw} kW x ${pct} %`);
  }
  assert.equal(R.alvoKw(29.1, 30), 8.73); assert.equal(R.alvoKw(0, 30), null); assert.equal(R.alvoKw(40, NaN), null);
});

test('subDegraus: passos exatos (30->50 de 5, 50->100 de 10, 100->107 em 3 e 4), sem erro de decimal', () => {
  assert.deepEqual(R.subDegraus(30, 50, [5]), [35, 40, 45]);
  assert.deepEqual(R.subDegraus(50, 100, [10]), [60, 70, 80, 90]);
  assert.deepEqual(R.subDegraus(100, 107, [3, 4]), [103]);
  assert.deepEqual(R.subDegraus(30, 50, []), []); assert.deepEqual(R.subDegraus(50, 30, [5]), []); assert.deepEqual(R.subDegraus(30, 30, [5]), []);
  assert.deepEqual(R.subDegraus(0, 1, [0.1]), [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]);   // 0,1 somado 10x em decimal puro daria 0,30000000000000004
  for (const passo of [0.1, 0.2, 0.3, 0.7, 2.5, 3, 5]) {   // todo valor sai múltiplo exato do passo (em centésimos) e nunca chega ao alvo
    const out = R.subDegraus(30, 50, [passo]);
    out.forEach((v, i) => assert.equal(Math.round(v * 100), Math.round(3000 + passo * 100 * (i + 1)), `passo ${passo} #${i}`));
    if (out.length) assert.ok(out[out.length - 1] < 50);
  }
});

test('Sugestão (BC56 + BC400): menor erro possível, nunca passa do alvo; 107 % dentro do excesso — todas as potências do catálogo', () => {
  let casos = 0;
  for (const kw100 of KW100) for (const pct of [30, 50, 100, 107]) {
    casos++;
    const alvo = R.alvoKw(kw100, pct), alvoM = M(alvo);
    const ent = { bancos: [banco('56', K56), banco('400', K400)], alvoKw: alvo };
    if (pct > 100) { ent.modoAlvo = 'minimo'; ent.excessoMaxKw = R.alvoKw(kw100, 2.5); }
    const s = R.sugere(ent), t = M(s.total);
    // a soma informada é a soma real das chaves escolhidas
    const real = ['56', '400'].reduce((acc, id) => acc + (id === '56' ? K56 : K400).reduce((u, k, i) => u + (s.selecao[id][i] ? M(k) : 0), 0), 0);
    assert.equal(t, real, `${kw100} kW ${pct} %: total informado difere da soma`);
    if (pct <= 100) {
      let melhor = 0; for (const x of SOMAS) { if (x <= alvoM) melhor = x; else break; }
      assert.equal(t, melhor, `${kw100} kW ${pct} %: não é a melhor soma abaixo do alvo (${t} x ${melhor})`);
    } else {
      const exM = M(R.alvoKw(kw100, 2.5)), viaveis = SOMAS.filter(x => x >= alvoM && x <= alvoM + exM);
      if (viaveis.length) assert.ok(t >= alvoM && t <= alvoM + exM, `${kw100} kW 107 %: existe soma dentro do excesso e a sugestão não a achou (${t})`);
    }
  }
  assert.equal(casos, KW100.length * 4);
});

test('Limite de segurança: guarda bloqueia acima de pct x kW100 (conta exata)', () => {
  for (const kw100 of [29.1, 40, 91, 229.1, 363.6]) {
    const lim = R.limiteKw(kw100, 110), limM = M(lim);
    assert.equal(limM, Math.floor((M(kw100) * 110 + 50) / 100));
    const bancos = [banco('56', K56), banco('400', K400)];
    const todas = { 56: K56.map(() => true), 400: K400.map(() => true) };   // 456 kW ligados: só passa se couber
    const g = R.guarda({ kw100, pctLimite: 110, bancos, selecao: todas });
    assert.equal(g.ok, 456000 <= limM, `${kw100} kW: guarda com 456 kW ligados`);
  }
});

test('Compatibilidade: o módulo v0.7 sugere IGUAL ao v0.6 (nada mudou além das duas funções novas)', () => {
  for (const kw100 of KW100.filter((_, i) => i % 5 === 0)) for (const pct of [30, 50, 100, 107]) {
    const mk = () => { const e = { bancos: [banco('56', K56), banco('400', K400)], alvoKw: kw100 * pct / 100 }; if (pct > 100) { e.modoAlvo = 'minimo'; e.excessoMaxKw = 2.5 / 100 * kw100; } return e; };
    const a = R.sugere(mk()), b = R06.sugere(mk());
    assert.equal(a.total, b.total, `${kw100} kW ${pct} %`);
  }
  const fonte = fs.readFileSync(path.join(__dirname, '../../dashboard/src/js/01_rodizio_chaves.js'), 'utf8').trim();
  const v07 = fs.readFileSync(path.join(__dirname, '../../dashboard/modulos-fonte/rodizio_chaves_v0.7.js'), 'utf8');
  assert.ok(v07.includes(fonte), 'a cópia embutida no medidor (src/js/01) tem de estar contida no módulo-fonte v0.7');
});
