// Medidor 1.10.234: o Escalonador entra em GRUPOS de chaves ("Chaves por grupo", padrão 3) com "Tempo entre grupos (ms)" (padrão 1000) entre eles; 1 por grupo = chave a chave.
// Mede o instante de cada clique nas chaves durante o Aplicar. Demo local, só BC56, 40 kW a 100 % (30 % = 12 kW = 3 chaves), ensaio acelerado (10x). file://.
// Uso: node tests/e2e/escalonador_grupos_de_chaves.js (MEDIDOR=nome.html)
const { chromium } = require('playwright'); const path = require('path');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };

async function rodada(b, grupo, espacoMs) {
  const p = await (await b.newContext({ viewport: { width: 1536, height: 900 } })).newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/api/**', r => r.fulfill({ status: 503, body: '{}' })); await p.goto('file://' + ARQ); await p.waitForTimeout(2200);
  await p.evaluate(() => { const d = document.getElementById('demo'); d.checked = true; d.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1500);
  const pot = () => p.evaluate(() => { const e = document.getElementById('dPot'); e.value = '40'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await pot();
  await p.evaluate(() => document.getElementById('mAuto') && document.getElementById('mAuto').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('bPatDet').click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const c = [...document.querySelectorAll('input[data-gd=u]')].find(e => e.dataset.bk === '400' || /BC400/.test(e.closest('label') ? e.closest('label').textContent : '')); if (c && c.checked) c.click(); });
  const padrao = await p.evaluate(() => { const g = document.querySelector('input[data-gd=e][data-k=grupo]'), e = document.querySelector('input[data-gd=e][data-k=espacoMs]'); return { grupo: g && g.value, espaco: e && e.value }; });
  const seta = (k, v) => p.evaluate(([k, v]) => { const e = document.querySelector('input[data-gd=e][data-k=' + k + ']'); e.value = String(v); e.dispatchEvent(new Event('change', { bubbles: true })); }, [k, v]);
  if (grupo != null) await seta('grupo', grupo); if (espacoMs != null) await seta('espacoMs', espacoMs);
  await p.evaluate(() => window.__setSalvaModo('P')); await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#velSeg [data-v="10"]'); v && v.click(); });
  await p.evaluate(() => { const d = document.getElementById('dlgGuiado'); if (d && d.open) d.close(); });
  await p.evaluate(() => { window.__cl = []; document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#bancos .tile'); if (t) window.__cl.push(Math.round(performance.now())); }, true); });
  await p.evaluate(() => document.getElementById('bIni').click()); await p.waitForTimeout(800); await pot(); await p.evaluate(() => { const o = document.getElementById('dOk'); if (o && o.offsetParent) o.click(); }); await p.waitForTimeout(800);
  let cl = null;
  for (let i = 0; i < 80 && !cl; i++) {
    await p.waitForTimeout(500);
    const s = await p.evaluate(() => ({ et: T.et, mae: GUIADO_MAE.estado })); if (s.et >= 1 && s.mae === 'AGUARDA_APLICAR') { await p.evaluate(() => { window.__cl = []; GUIADO_DBG.aplica(); }); await p.waitForTimeout(9000); cl = await p.evaluate(() => window.__cl.slice()); }
  }
  await p.close(); return { padrao, cl, erros, gaps: cl ? cl.slice(1).map((t, i) => t - cl[i]) : [] };
}

(async () => {
  const b = await chromium.launch();
  const a = await rodada(b, null, null);   // padrão (3 por grupo, 1000 ms)
  ok('campos novos existem com o padrão 3 chaves por grupo e 1000 ms entre grupos', a.padrao.grupo === '3' && a.padrao.espaco === '1000', JSON.stringify(a.padrao));
  ok('padrão: as 3 chaves do passo entram JUNTAS (1 grupo)', a.cl && a.cl.length === 3 && Math.max(...a.gaps) < 100, 'cliques=' + (a.cl && a.cl.length) + ' intervalos=' + JSON.stringify(a.gaps));
  ok('sem erro de JavaScript (padrão)', a.erros.length === 0, a.erros.slice(0, 2).join(' | '));
  const g2 = await rodada(b, 2, 700);      // grupos de 2: [2 juntas] pausa [1]
  ok('2 por grupo e 700 ms: 3 chaves = 2 juntas, pausa >= 650 ms, 1', g2.cl && g2.cl.length === 3 && g2.gaps[0] < 100 && g2.gaps[1] >= 650, 'intervalos=' + JSON.stringify(g2.gaps));
  ok('sem erro de JavaScript (2 por grupo)', g2.erros.length === 0, g2.erros.slice(0, 2).join(' | '));
  const g1 = await rodada(b, 1, 700);      // 1 por grupo = chave a chave
  ok('1 por grupo e 700 ms: chave a chave, cada intervalo >= 650 ms', g1.cl && g1.cl.length === 3 && g1.gaps.every(x => x >= 650), 'intervalos=' + JSON.stringify(g1.gaps));
  ok('sem erro de JavaScript (1 por grupo)', g1.erros.length === 0, g1.erros.slice(0, 2).join(' | '));
  await b.close(); const f = R.filter(x => !x).length; console.log('\n' + R.filter(x => x).length + ' ok, ' + f + ' falha(s)'); process.exit(f ? 1 : 0);
})();
