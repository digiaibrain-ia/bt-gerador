// Medidor 1.10.254 (dialogo proprio via chip; sem modo comandando): Conferencia passo a passo do Patamar (mesmo ciclo). Uso: node tests/e2e/patamar_conferencia.js (MEDIDOR=nome.html)
// C1 ciclo completo "so calcula" para 3 potencias: todos os passos, sem erro de limite, sem comandar nada; C2 "Nao confere" e registrado e o ciclo segue; C3 fim de cada patamar dentro da regra;
// C4 memoria (localStorage) e exportacao JSON/CSV; C5 Revalidar catalogo: roda todos os modelos, sem passar do limite de seguranca; C6 fechar no meio guarda INTERROMPIDA, bloqueio com DSE real e checkbox DEV 'sem Ligar banco' (so Demo/SIDSE); C7 recusa com o ensaio em curso; C8 sem erro de script.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const CSV = fs.readFileSync(path.resolve(__dirname, '..', '..', 'catalogo', 'catalogo_modelos_v0.1.csv'), 'utf8');
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const erros = []; const posts = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/api/**', r => { if (r.request().method() !== 'GET') posts.push(r.request().url()); r.fulfill({ status: 503, body: '{}' }); });
  await p.goto('file://' + ARQ); await p.waitForTimeout(2200);
  const setKw = kw => p.evaluate(k => { window.DADOS_MODELO = { arquivo: 'teste_' + k, kVA: 100, V: 380, Hz: 60, kW: k }; }, kw);
  const abre = async () => { await p.evaluate(() => { const d = document.getElementById('dlgConfPat'); if (!d.open) document.getElementById('bConfPat').click(); }); await p.waitForTimeout(100); };
  const clica = a => p.evaluate(a => { const e = document.querySelector('[data-gd="' + a + '"]'); if (e && !e.disabled) { e.click(); return true } return false }, a);
  const roda = (passoMax, nao) => p.evaluate(([max, nao]) => { let n = 0, i = 0; const cl = a => { const e = document.querySelector('[data-gd="' + a + '"]'); if (e && !e.disabled) { e.click(); return true } return false };
    while (i++ < 800) { if (nao && n === 2) { cl('cfNao'); n++; continue } if (cl('cfOk')) { n++; if (max && n >= max) break; continue } if (cl('cfProx')) continue; break } return n }, [passoMax || 0, nao || 0]);
  const memo = () => p.evaluate(() => window.PATAMAR_CONF_MEM());
  // C1 / C3
  for (const kw of [29.1, 135, 363.6]) {
    await setKw(kw); await p.waitForTimeout(300); await abre(); await p.evaluate(() => { const e = document.querySelector('[data-gd="cfSim"]'); e && e.click(); });
    const abriu = await p.evaluate(() => !!document.querySelector('.gd-cf-top'));
    const n = await roda(); const m = (await memo()).pop();
    const st = await p.evaluate(() => Object.keys(window.SIM ? SIM.ch : {}).filter(k => SIM.ch[k]).length);
    ok('C1 ' + kw + ' kW: conferencia abre e percorre o ciclo (' + n + ' passos)', abriu && n >= 8 && m && m.modo === 'simulado' && m.passos === n && m.completo, m && (m.resultado + ' ' + m.passos));
    ok('C3 ' + kw + ' kW: nenhum passo acima do limite de seguranca e 4 patamares', m && m.erros === 0 && m.etapas.length === 4 && m.etapas.every(e => e.nivel !== 'erro'), m && JSON.stringify(m.etapas.map(e => e.pct + ':' + e.tot + '/' + e.alvo + ':' + e.nivel)));
    ok('C1b ' + kw + ' kW: so calcula — nenhuma chave real mudou e nenhum POST', st === 0 && posts.length === 0, 'ligadas=' + st + ' posts=' + posts.length);
    await clica('cfFecha');
  }
  // C2
  await setKw(135); await abre(); await clica('cfSim'); const n2 = await roda(0, 1); const m2 = (await memo()).pop();
  ok('C2 "Nao confere" registra e o ciclo continua (modo so calcula)', m2 && m2.nao === 1 && m2.passos === n2 && m2.resultado === 'DIVERGE', m2 && (m2.nao + ' ' + m2.resultado)); await clica('cfFecha');
  // C4
  const mem = await memo(); const ls = await p.evaluate(() => JSON.parse(localStorage.getItem('medidor.guiado.conferidos.v1') || '[]').length);
  ok('C4 memoria guardada no navegador (4 conferencias)', mem.length === 4 && ls === 4, mem.length + '/' + ls);
  await abre(); const exporta = async rot => { await clica('cfExp'); await p.waitForTimeout(150); const [d] = await Promise.all([p.waitForEvent('download'), p.locator('.expmenu button', { hasText: rot }).first().click()]); return d };
  const d1 = await exporta('JSON'); const j = JSON.parse(fs.readFileSync(await d1.path(), 'utf8'));
  const d2 = await exporta('CSV'); const csv = fs.readFileSync(await d2.path(), 'utf8');
  ok('C4c nome do arquivo AAAAMMDD_HHMMSS (com _) e um unico botao Exportar', /^conferencia_patamar_\d{8}_\d{6}\.json$/.test(d1.suggestedFilename()) && /^conferencia_patamar_\d{8}_\d{6}\.csv$/.test(d2.suggestedFilename()) && await p.evaluate(() => !document.querySelector('#dlgConfPat [data-gd="cfJson"],#dlgConfPat [data-gd="cfCsv"]') && document.querySelectorAll('#dlgConfPat [data-gd="cfExp"]').length === 1), d1.suggestedFilename());
  ok('C4b exporta JSON e CSV com os passos', j.conferencias.length === 4 && /^﻿quando;modelo/.test(csv) && csv.split('\r\n').length > 40, 'json=' + j.conferencias.length + ' linhas csv=' + csv.split('\r\n').length);
  // C5
  await p.evaluate(csv => window.CATDSE.carrega(csv), CSV); await p.waitForTimeout(300);
  await abre(); await clica('cfCat'); await p.waitForFunction(() => window.PATAMAR_CONF_MEM().some(m => m.modo === 'catalogo'), null, { timeout: 120000 });
  const cat = (await memo()).find(m => m.modo === 'catalogo');
  ok('C5 revalidar catalogo: roda todos os modelos com kW e nenhum passa do limite de seguranca', cat && cat.erros === 0, cat && (cat.modelo + ' · ok ' + cat.ok + ' · avisos ' + cat.avisos + ' · erros ' + cat.erros + ' · sem kW ' + cat.semKw + ' · ' + JSON.stringify((cat.problemas || []).slice(0, 4))));
  ok('C5b avisos so de faixa (nunca de decimal): ate 0,05 kW nao reprova', cat && (cat.problemas || []).every(x => x.nivel !== 'aviso' || !/dif/.test(x.nota)), '');
  await clica('cfFecha');
  // C6 fechar no meio guarda como INTERROMPIDA; o card avisa e o Aplicar some; DSE real bloqueia; DEV sem Ligar banco
  await setKw(135); await abre(); await clica('cfSim'); await roda(3);
  const duranteC = await p.evaluate(() => ({ card: !!document.querySelector('#mgCorpo [data-gd="cfAbre"]'), aplica: document.getElementById('bAplicaPat').hidden, fechar: !!document.querySelector('#dlgConfPat [data-gd="cfFecha"]') }));
  await p.evaluate(() => document.querySelector('#dlgConfPat [data-fecha]').click()); await p.waitForTimeout(150);
  const m6 = (await memo()).pop(); const cf6 = await p.evaluate(() => ({ on: GUIADO_DBG.CF.on, aberto: document.getElementById('dlgConfPat').open }));
  ok('C6 fechar pelo X no meio guarda INTERROMPIDA e encerra; card avisa e Aplicar some durante', duranteC.card && duranteC.aplica && duranteC.fechar && m6.resultado === 'INTERROMPIDA' && m6.passos === 3 && !cf6.on && !cf6.aberto, JSON.stringify([duranteC, m6.resultado, m6.passos, cf6]));
  await p.evaluate(() => { const e = document.getElementById('demo'); if (e && e.checked) e.click(); GUIADO_DBG.G.fonteDse = 'REAL'; });
  await abre(); await clica('cfSim'); const real = await p.evaluate(() => ({ on: GUIADO_DBG.CF.on, aviso: (document.querySelector('#dlgConfPatCp .gd-cf-er') || {}).textContent || '' }));
  ok('C6b com DSE real a conferencia nao abre e explica', real.on === false && /DSE real/.test(real.aviso), JSON.stringify(real));
  await p.evaluate(() => { GUIADO_DBG.G.fonteDse = 'SIDSE'; document.getElementById('dlgConfPat').close(); });
  const dev = await p.evaluate(() => { const r = {}; const id = BANCOS[0].id; const s = BKS[id], salvo = s && { sel: s.sel, lig: s.lig };
    if (s) { s.sel = 'auto'; s.lig = false } r.bloqueadoNormal = !bkLiberado(id);
    document.getElementById('bPatDet').click(); const c = document.getElementById('chkDevSb'); r.achou = !!c; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true }));
    r.liberadoSidse = bkLiberado(id); GUIADO_DBG.G.fonteDse = 'REAL'; r.liberadoReal = bkLiberado(id); GUIADO_DBG.G.fonteDse = 'SIDSE';
    const c2 = document.getElementById('chkDevSb'); c2.checked = false; c2.dispatchEvent(new Event('change', { bubbles: true })); r.voltou = !bkLiberado(id); if (s) { s.sel = salvo.sel; s.lig = salvo.lig } return r });
  ok('C6c DEV sem Ligar banco: libera so com Demo/SIDSE (DSE real bloqueia) e desligar volta ao normal', dev.achou && dev.bloqueadoNormal && dev.liberadoSidse && !dev.liberadoReal && dev.voltou, JSON.stringify(dev));
  // C7
  await p.evaluate(() => { T.started = true; }); await abre(); await clica('cfSim'); const on = await p.evaluate(() => GUIADO_DBG.CF.on); await p.evaluate(() => { T.started = false; });
  ok('C7 com o ensaio em curso a conferencia nao abre', on === false, 'on=' + on);
  ok('C8 sem erro de script', erros.length === 0, erros.join(' | '));
  await b.close(); const falhas = R.filter(x => !x).length; console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
