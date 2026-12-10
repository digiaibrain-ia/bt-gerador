// Medidor 1.10.250: Conferencia passo a passo do Patamar (mesmo ciclo). Uso: node tests/e2e/patamar_conferencia.js (MEDIDOR=nome.html)
// C1 ciclo completo "so calcula" para 3 potencias: todos os passos, sem erro de limite, sem comandar nada; C2 "Nao confere" e registrado e o ciclo segue; C3 fim de cada patamar dentro da regra;
// C4 memoria (localStorage) e exportacao JSON/CSV; C5 Revalidar catalogo: roda todos os modelos, sem passar do limite de seguranca; C6 comandando as chaves (Demo local): o 1o patamar executa
// de verdade e o estado das chaves fica igual a selecao calculada; C7 recusa com o ensaio em curso; C8 sem erro de script.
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
  const clica = a => p.evaluate(a => { const e = document.querySelector('[data-gd="' + a + '"]'); if (e && !e.disabled) { e.click(); return true } return false }, a);
  const roda = (passoMax, nao) => p.evaluate(([max, nao]) => { let n = 0, i = 0; const cl = a => { const e = document.querySelector('[data-gd="' + a + '"]'); if (e && !e.disabled) { e.click(); return true } return false };
    while (i++ < 800) { if (nao && n === 2) { cl('cfNao'); n++; continue } if (cl('cfOk')) { n++; if (max && n >= max) break; continue } if (cl('cfProx')) continue; break } return n }, [passoMax || 0, nao || 0]);
  const memo = () => p.evaluate(() => window.PATAMAR_CONF_MEM());
  // C1 / C3
  for (const kw of [29.1, 135, 363.6]) {
    await setKw(kw); await p.waitForTimeout(300); await p.evaluate(() => { const e = document.querySelector('[data-gd="cfSim"]'); e && e.click(); });
    const abriu = await p.evaluate(() => !!document.querySelector('.gd-cf-top'));
    const n = await roda(); const m = (await memo()).pop();
    const st = await p.evaluate(() => Object.keys(window.SIM ? SIM.ch : {}).filter(k => SIM.ch[k]).length);
    ok('C1 ' + kw + ' kW: conferencia abre e percorre o ciclo (' + n + ' passos)', abriu && n >= 8 && m && m.modo === 'simulado' && m.passos === n && m.completo, m && (m.resultado + ' ' + m.passos));
    ok('C3 ' + kw + ' kW: nenhum passo acima do limite de seguranca e 4 patamares', m && m.erros === 0 && m.etapas.length === 4 && m.etapas.every(e => e.nivel !== 'erro'), m && JSON.stringify(m.etapas.map(e => e.pct + ':' + e.tot + '/' + e.alvo + ':' + e.nivel)));
    ok('C1b ' + kw + ' kW: so calcula — nenhuma chave real mudou e nenhum POST', st === 0 && posts.length === 0, 'ligadas=' + st + ' posts=' + posts.length);
    await clica('cfFecha');
  }
  // C2
  await setKw(135); await clica('cfSim'); const n2 = await roda(0, 1); const m2 = (await memo()).pop();
  ok('C2 "Nao confere" registra e o ciclo continua (modo so calcula)', m2 && m2.nao === 1 && m2.passos === n2 && m2.resultado === 'DIVERGE', m2 && (m2.nao + ' ' + m2.resultado)); await clica('cfFecha');
  // C4
  const mem = await memo(); const ls = await p.evaluate(() => JSON.parse(localStorage.getItem('medidor.guiado.conferidos.v1') || '[]').length);
  ok('C4 memoria guardada no navegador (4 conferencias)', mem.length === 4 && ls === 4, mem.length + '/' + ls);
  const [d1] = await Promise.all([p.waitForEvent('download'), clica('cfJson')]); const j = JSON.parse(fs.readFileSync(await d1.path(), 'utf8'));
  const [d2] = await Promise.all([p.waitForEvent('download'), clica('cfCsv')]); const csv = fs.readFileSync(await d2.path(), 'utf8');
  ok('C4b exporta JSON e CSV com os passos', j.conferencias.length === 4 && /^﻿quando;modelo/.test(csv) && csv.split('\r\n').length > 40, 'json=' + j.conferencias.length + ' linhas csv=' + csv.split('\r\n').length);
  // C5
  await p.evaluate(csv => window.CATDSE.carrega(csv), CSV); await p.waitForTimeout(300);
  await clica('cfCat'); await p.waitForFunction(() => window.PATAMAR_CONF_MEM().some(m => m.modo === 'catalogo'), null, { timeout: 120000 });
  const cat = (await memo()).find(m => m.modo === 'catalogo');
  ok('C5 revalidar catalogo: roda todos os modelos com kW e nenhum passa do limite de seguranca', cat && cat.erros === 0, cat && (cat.modelo + ' · ok ' + cat.ok + ' · avisos ' + cat.avisos + ' · erros ' + cat.erros + ' · sem kW ' + cat.semKw + ' · ' + JSON.stringify((cat.problemas || []).slice(0, 4))));
  ok('C5b avisos so de faixa (nunca de decimal): ate 0,05 kW nao reprova', cat && (cat.problemas || []).every(x => x.nivel !== 'aviso' || !/dif/.test(x.nota)), '');
  await clica('cfFecha');
  // C6 comandando (Demo local: clique nas chaves)
  await setKw(135); await p.evaluate(() => { const e = document.getElementById('demo'); if (e && !e.checked) e.click(); }); await p.waitForTimeout(400);
  await clica('cfPlc'); await p.waitForTimeout(200);
  const antes = await p.evaluate(() => Object.keys(SIM.ch).filter(k => SIM.ch[k]).length);
  const ncmd = await p.evaluate(async () => { let n = 0; const cl = a => { const e = document.querySelector('[data-gd="' + a + '"]'); if (e && !e.disabled) { e.click(); return true } return false };
    for (let i = 0; i < 40; i++) { if (cl('cfOk')) { n++; for (let w = 0; w < 80 && !document.querySelector('[data-gd="cfOk"]:not([disabled])') && !document.querySelector('[data-gd="cfProx"]'); w++) await new Promise(r => setTimeout(r, 250)); continue } break } return n });
  const sel = await p.evaluate(() => { const G = GUIADO_DBG.G; const c = []; return { esperado: Object.values(G.sel).flat().filter(Boolean).length, ligadas: Object.keys(SIM.ch).filter(k => SIM.ch[k]).length }; });
  ok('C6 comandando: o 1o patamar executou os passos e as chaves ligadas = selecao calculada', antes === 0 && ncmd >= 1 && sel.esperado > 0 && sel.ligadas === sel.esperado, 'passos=' + ncmd + ' esperado=' + sel.esperado + ' ligadas=' + sel.ligadas);
  await clica('cfParar'); await clica('cfFecha');
  // C7
  await p.evaluate(() => { T.started = true; }); await clica('cfSim'); const on = await p.evaluate(() => GUIADO_DBG.CF.on); await p.evaluate(() => { T.started = false; });
  ok('C7 com o ensaio em curso a conferencia nao abre', on === false, 'on=' + on);
  ok('C8 sem erro de script', erros.length === 0, erros.join(' | '));
  await b.close(); const falhas = R.filter(x => !x).length; console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
