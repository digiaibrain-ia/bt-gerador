// Medidor 1.10.232: o Escalonador comanda UMA chave por vez, com "Espaço entre chaves (ms)" entre elas (padrão 500); 0 = rajada, como antes.
// Mede o instante de cada clique nas chaves durante o Aplicar. Demo local, só BC56, 40 kW a 100 %, ensaio acelerado (10x). file://.
// Uso: node tests/e2e/escalonador_espaco_chaves.js (MEDIDOR=nome.html)
const { chromium } = require('playwright'); const path = require('path');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };

async function rodada(b, espacoMs) {
  const p = await (await b.newContext({ viewport: { width: 1536, height: 900 } })).newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/api/**', r => r.fulfill({ status: 503, body: '{}' })); await p.goto('file://' + ARQ); await p.waitForTimeout(2200);
  await p.evaluate(() => { const d = document.getElementById('demo'); d.checked = true; d.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1500);
  const pot = () => p.evaluate(() => { const e = document.getElementById('dPot'); e.value = '40'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await pot();
  await p.evaluate(() => document.getElementById('mAuto') && document.getElementById('mAuto').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('bPatDet').click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = [...document.querySelectorAll('input[data-gd=u]')].find(e => e.dataset.bk === '400' || /BC400/.test(e.closest('label') ? e.closest('label').textContent : '')); if (c && c.checked) c.click(); });
  // campo novo: existe e vem com 500; depois ajusta para a rodada
  const campo = await p.evaluate(() => { const e = document.querySelector('input[data-gd=e][data-k=espacoMs]'); return e ? e.value : null; });
  if (espacoMs != null) await p.evaluate(v => { const e = document.querySelector('input[data-gd=e][data-k=espacoMs]'); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); }, espacoMs);
  await p.evaluate(() => window.__setSalvaModo('P')); await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#velSeg [data-v="10"]'); v && v.click(); });
  await p.evaluate(() => { const d = document.getElementById('dlgGuiado'); if (d && d.open) d.close(); });
  await p.evaluate(() => { window.__cl = []; document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#bancos .tile'); if (t) window.__cl.push(Math.round(performance.now())); }, true); });
  await p.evaluate(() => document.getElementById('bIni').click()); await p.waitForTimeout(800); await pot(); await p.evaluate(() => { const o = document.getElementById('dOk'); if (o && o.offsetParent) o.click(); }); await p.waitForTimeout(800);
  let plano = null;
  for (let i = 0; i < 80 && !plano; i++) {
    await p.waitForTimeout(500);
    const s = await p.evaluate(() => ({ et: T.et, mae: GUIADO_MAE.estado })); if (s.et >= 1 && s.mae === 'AGUARDA_APLICAR') {
      await p.evaluate(() => { window.__cl = []; GUIADO_DBG.aplica(); }); await p.waitForTimeout(9000);
      plano = await p.evaluate(() => ({ cl: window.__cl.slice(), dur: (window.GUIADO_DBG && GUIADO_DBG.plano && GUIADO_DBG.plano()) || null }));
    }
  }
  await p.close(); return { campo, plano, erros };
}

(async () => {
  const b = await chromium.launch();
  const a = await rodada(b, null);   // padrão (500)
  ok('campo "Espaço entre chaves (ms)" existe e vem com 500', a.campo === '500', 'valor=' + a.campo);
  ok('o Aplicar comandou chaves', a.plano && a.plano.cl.length >= 3, a.plano ? a.plano.cl.length + ' cliques' : 'sem plano');
  if (a.plano && a.plano.cl.length >= 3) {
    const g = a.plano.cl.slice(1).map((t, i) => t - a.plano.cl[i]); const min = Math.min(...g);
    ok('com 500 ms nenhum par de cliques fica a menos de ~450 ms', min >= 450, 'menor intervalo ' + min + ' ms em ' + a.plano.cl.length + ' cliques');
  }
  ok('sem erro de JavaScript (padrão)', a.erros.length === 0, a.erros.slice(0, 2).join(' | '));
  const z = await rodada(b, 0);      // 0 = rajada, como antes da 1.10.232
  ok('com 0 ms volta a rajada (há cliques a menos de 100 ms um do outro)', z.plano && z.plano.cl.length >= 3 && Math.min(...z.plano.cl.slice(1).map((t, i) => t - z.plano.cl[i])) < 100,
    z.plano ? 'menor intervalo ' + Math.min(...z.plano.cl.slice(1).map((t, i) => t - z.plano.cl[i])) + ' ms em ' + z.plano.cl.length + ' cliques' : 'sem plano');
  ok('sem erro de JavaScript (0 ms)', z.erros.length === 0, z.erros.slice(0, 2).join(' | '));
  await b.close(); const f = R.filter(x => !x).length; console.log('\n' + R.filter(x => x).length + ' ok, ' + f + ' falha(s)'); process.exit(f ? 1 : 0);
})();
