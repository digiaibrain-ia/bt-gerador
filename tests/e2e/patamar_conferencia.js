// Medidor 1.10.258: dialogo "Revalidar catalogo" (chip Conferir). Sem passo a passo. Uso: node tests/e2e/patamar_conferencia.js (MEDIDOR=nome.html)
// C1 revalidar roda todos os modelos, so calcula (nenhuma chave, nenhum POST) e nenhum passa do limite de seguranca; C2 memoria + Exportar unico + nome AAAAMMDD_HHMMSS; C3 fechar no meio cancela;
// C4 bloqueio com DSE real; C5 DEV 'sem Ligar banco' so Demo/SIDSE; C6 nada da conferencia no card; C7 recusa com ensaio em curso; C8 sem erro de script.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const CSV = fs.readFileSync(path.resolve(__dirname, '..', '..', 'catalogo', 'catalogo_modelos_v0.1.csv'), 'utf8');
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const erros = []; const posts = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/api/**', r => { if (r.request().method() !== 'GET') posts.push(r.request().url()); r.fulfill({ status: 503, body: '{}' }); });
  await p.goto('file://' + ARQ); await p.waitForTimeout(2200);
  const abre = async () => { await p.evaluate(() => { const d = document.getElementById('dlgConfPat'); if (!d.open) document.getElementById('bConfPat').click(); }); await p.waitForTimeout(100); };
  const clica = a => p.evaluate(a => { const e = document.querySelector('[data-gd="' + a + '"]'); if (e && !e.disabled) { e.click(); return true } return false }, a);
  const memo = () => p.evaluate(() => window.PATAMAR_CONF_MEM());
  const card = await p.evaluate(() => !!document.querySelector('#mgCorpo .gd-cf-id,#mgCorpo [data-gd="cfCat"],#mgCorpo [data-gd="cfSim"]'));
  ok('C6 o card do Patamar nao mostra nada da conferencia (so o dialogo)', card === false);
  await p.evaluate(csv => window.CATDSE.carrega(csv), CSV); await p.waitForTimeout(300);
  await abre(); ok('C1a sem "Conferir passo a passo" no dialogo', await p.evaluate(() => !document.querySelector('[data-gd="cfSim"]') && !!document.querySelector('#dlgConfPat [data-gd="cfCat"]')));
  await clica('cfCat'); await p.waitForFunction(() => window.PATAMAR_CONF_MEM().some(m => m.modo === 'catalogo'), null, { timeout: 120000 });
  const cat = (await memo()).find(m => m.modo === 'catalogo'); const st = await p.evaluate(() => Object.keys(window.SIM ? SIM.ch : {}).filter(k => SIM.ch[k]).length);
  ok('C1 revalidar catalogo: todos os modelos, nenhum passa do limite de seguranca', cat && cat.erros === 0 && /1663/.test(cat.modelo), cat && (cat.modelo + ' · ok ' + cat.ok + ' · avisos ' + cat.avisos + ' · erros ' + cat.erros));
  ok('C1b so calcula: nenhuma chave mudou e nenhum POST', st === 0 && posts.length === 0, 'ligadas=' + st + ' posts=' + posts.length);
  ok('C1c avisos so de faixa (nunca de decimal)', (cat.problemas || []).every(x => x.nivel !== 'aviso' || !/dif/.test(x.nota)));
  const exporta = async rot => { await clica('cfExp'); await p.waitForTimeout(150); const [d] = await Promise.all([p.waitForEvent('download'), p.locator('.expmenu button', { hasText: rot }).first().click()]); return d };
  const d1 = await exporta('JSON'); const j = JSON.parse(fs.readFileSync(await d1.path(), 'utf8')); const d2 = await exporta('CSV'); const csv = fs.readFileSync(await d2.path(), 'utf8');
  ok('C2 Exportar unico, nome AAAAMMDD_HHMMSS, JSON e CSV', /^conferencia_patamar_\d{8}_\d{6}\.json$/.test(d1.suggestedFilename()) && /^conferencia_patamar_\d{8}_\d{6}\.csv$/.test(d2.suggestedFilename()) && j.conferencias.length === 1 && /^﻿quando;modelo/.test(csv) && await p.evaluate(() => document.querySelectorAll('#dlgConfPat [data-gd="cfExp"]').length === 1 && !document.querySelector('[data-gd="cfJson"],[data-gd="cfCsv"]')), d1.suggestedFilename());
  await clica('cfFecha'); await p.waitForTimeout(100);
  // C3 fechar no meio cancela
  await abre(); const n0 = (await memo()).length; await p.evaluate(() => document.querySelector('#dlgConfPat [data-gd="cfCat"]').click()); await p.evaluate(() => document.querySelector('#dlgConfPat [data-fecha]').click()); await p.waitForTimeout(1500);
  ok('C3 fechar no meio cancela: nada guardado, conferencia encerrada', (await memo()).length === n0 && await p.evaluate(() => !GUIADO_DBG.CF.on && !GUIADO_DBG.CF.auto));
  // C4 DSE real
  await p.evaluate(() => { const e = document.getElementById('demo'); if (e && e.checked) e.click(); GUIADO_DBG.G.fonteDse = 'REAL'; });
  await abre(); await clica('cfCat'); const real = await p.evaluate(() => ({ on: GUIADO_DBG.CF.on, aviso: (document.querySelector('#dlgConfPatCp .gd-cf-er') || {}).textContent || '' }));
  ok('C4 com DSE real nao abre e explica', real.on === false && /DSE real/.test(real.aviso), JSON.stringify(real));
  await p.evaluate(() => { GUIADO_DBG.G.fonteDse = 'SIDSE'; document.getElementById('dlgConfPat').close(); });
  const dev = await p.evaluate(() => { const r = {}; const id = BANCOS[0].id; const s = BKS[id], salvo = s && { sel: s.sel, lig: s.lig };
    if (s) { s.sel = 'auto'; s.lig = false } r.bloqueadoNormal = !bkLiberado(id);
    document.getElementById('bPatDet').click(); const c = document.getElementById('chkDevSb'); r.achou = !!c; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true }));
    r.liberadoSidse = bkLiberado(id); GUIADO_DBG.G.fonteDse = 'REAL'; r.liberadoReal = bkLiberado(id); GUIADO_DBG.G.fonteDse = 'SIDSE';
    const c2 = document.getElementById('chkDevSb'); c2.checked = false; c2.dispatchEvent(new Event('change', { bubbles: true })); r.voltou = !bkLiberado(id); if (s) { s.sel = salvo.sel; s.lig = salvo.lig } return r });
  ok('C5 DEV sem Ligar banco: libera so com Demo/SIDSE e desligar volta ao normal', dev.achou && dev.bloqueadoNormal && dev.liberadoSidse && !dev.liberadoReal && dev.voltou, JSON.stringify(dev));
  await p.evaluate(() => { T.started = true; }); await abre(); await clica('cfCat'); const on = await p.evaluate(() => GUIADO_DBG.CF.on); await p.evaluate(() => { T.started = false; });
  ok('C7 com o ensaio em curso nao abre', on === false, 'on=' + on);
  ok('C8 sem erro de script', erros.length === 0, erros.join(' | '));
  await b.close(); const falhas = R.filter(x => !x).length; console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
