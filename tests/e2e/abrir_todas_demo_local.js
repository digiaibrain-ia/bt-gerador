// BUG-20261201-RH3K: no Demo local (sem Node-RED) o "Abrir TODAS" continua abrindo as chaves ligadas (caminho do clique, como sempre). Garante que a correcao do modo PLC real nao mudou o Demo.
// Uso: node tests/e2e/abrir_todas_demo_local.js (MEDIDOR=nome.html)
const { chromium } = require('playwright'); const path = require('path');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1536, height: 900 } })).newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/api/**', r => r.fulfill({ status: 503, body: '{}' })); await p.goto('file://' + ARQ); await p.waitForTimeout(2200);
  await p.evaluate(() => { const d = document.getElementById('demo'); d.checked = true; d.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { for (const i of [0, 1, 2, 3, 4]) document.querySelector('#bancos .tile[data-i="' + i + '"]').click(); }); await p.waitForTimeout(500);
  const antes = await p.evaluate(() => SIM.ch.filter(Boolean).length); ok('5 chaves ligadas no Demo local antes de abrir', antes === 5, 'ligadas=' + antes);
  await p.evaluate(() => document.getElementById('bGuiado').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#dlgGuiado [data-gd=drop]').click()); await p.waitForTimeout(1200);
  const depois = await p.evaluate(() => SIM.ch.filter(Boolean).length); ok('Abrir TODAS abre todas no Demo local (caminho do clique)', depois === 0, 'ligadas=' + depois);
  ok('sem erro de JavaScript', erros.length === 0, erros.slice(0, 2).join(' | '));
  await b.close(); const f = R.filter(x => !x).length; console.log('\n' + R.filter(x => x).length + ' ok, ' + f + ' falha(s)'); process.exit(f ? 1 : 0);
})();
