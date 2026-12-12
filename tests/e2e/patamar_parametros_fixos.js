// Medidor 1.10.249: o card "Parametros do Patamar" e SOMENTE LEITURA e nada vem do navegador. Uso: node tests/e2e/patamar_parametros_fixos.js (MEDIDOR=nome.html)
// P1 valores alterados no localStorage (limite 50, grupo 8, pausa 99...) NAO entram: valem os fixos; P2 o card existe e nao tem campo editavel (input/select);
// P3 secoes Seguranca / Entrada das chaves / Sub-degraus com os valores; P4 so o combustivel continua sendo escolha; P5 sem erro de script. file://, sem Node-RED.
const { chromium } = require('playwright'); const path = require('path');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('medidor.guiado.v1', JSON.stringify({ pctLim: 50, exc: 9, deg: 7, pausa: 99, desl: false, tolDseS: 77, esc: { ativo: false, grupo: 8, espacoMs: 5, janelaS: 9, pausaSubS: 9, sobrePts: 30, trechos: [{ de: 30, ate: 50, passos: '1' }, { de: 50, ate: 100, passos: '1' }, { de: 100, ate: 107, passos: '1' }] }, comb: 'diesel' })); } catch (e) { /* sem armazenamento */ } });
  await p.route('**/api/**', r => r.fulfill({ status: 503, body: '{}' })); await p.goto('file://' + ARQ); await p.waitForTimeout(2200);
  await p.evaluate(() => document.getElementById('bPatDet').click()); await p.waitForTimeout(500);
  const g = await p.evaluate(() => { const G = GUIADO_DBG.G; return { pctLim: G.pctLim, exc: G.exc, deg: G.deg, pausa: G.pausa, desl: G.desl, tol: G.tolDseS, grupo: G.esc.grupo, esp: G.esc.espacoMs, ativo: G.esc.ativo, sob: G.esc.sobrePts, tr: G.esc.trechos.map(t => t.passos).join('|') }; });
  ok('P1 localStorage alterado e ignorado (limite 110, excesso 2,5, pausa 5, DSE 5 s, grupo 3, 1000 ms, sobreposicao 5, passos 5|10|3,4)', g.pctLim === 110 && g.exc === 2.5 && g.deg === '' && g.pausa === 5 && g.desl === true && g.tol === 5 && g.grupo === 3 && g.esp === 1000 && g.ativo === true && g.sob === 5 && g.tr === '5|10|3,4', JSON.stringify(g));
  const c = await p.evaluate(() => { const d = document.querySelector('.gd-fix'); if (!d) return null; return { campos: d.querySelectorAll('input,select,textarea').length, secoes: [...d.querySelectorAll('h5')].map(h => h.textContent), texto: d.textContent.replace(/\s+/g, ' ') }; });
  ok('P2 card existe e nao tem nenhum campo editavel', c && c.campos === 0, c && ('campos=' + c.campos));
  ok('P3 tres secoes com os valores fixos', c && c.secoes.join('|') === 'Segurança|Entrada das chaves|Sub-degraus' && /110 %/.test(c.texto) && /2,5 pontos \(até 109,5 %\)/.test(c.texto) && /1000 ms/.test(c.texto) && /Subida 30 → 50 %5 pts/.test(c.texto) && /Subida 100 → 107 %3 e 4 pts/.test(c.texto), c && c.texto.slice(0, 260));
  const f = await p.evaluate(() => [...document.querySelectorAll('[data-gd="f"],[data-gd="e"],[data-gd="et"]')].map(e => e.dataset.gd + ':' + e.dataset.k));
  ok('P4 so o combustivel e escolha (sem campos data-gd e/et e sem pctLim/exc/deg/pausa)', f.every(x => x === 'f:comb'), JSON.stringify(f));
  ok('P5 sem erro de script', erros.length === 0, erros.join(' | '));
  await b.close(); const falhas = R.filter(x => !x).length; console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
