// Gerenciador de logs v1.10: "📍 Marcar instante" + "Mostrar: tudo | só desde a marca". Prova: antes da marca o JSON tem tudo; depois da marca so o que veio depois (e o JSON diz que foi recortado); "tudo" volta; a marca sobrevive ao F5.
// Uso: node tests/e2e/gerenciador_marca.js (GEREN=nome.html)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.GEREN || 'gerenciador_logs_v1.10.html');
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1536, height: 694 }, acceptDownloads: true })).newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
  const velho = Date.now() - 3600e3; const evs = [1, 2, 3].map(n => ({ sessao: 's1', n, t: new Date(velho + n * 1000).toISOString(), ms: n, v: '1.10.237', modo: 'demoPlc', card: 'bco', tipo: 'api', acao: 'POST /api/chaves/56/ligar → 504', res: 'falha', det: { status: 504 }, _o: 'html' }));
  await p.addInitScript(([ev]) => { try { if (!localStorage.getItem('bt2.devobs.v1')) localStorage.setItem('bt2.devobs.v1', JSON.stringify({ v: 1, cursor: 0, boot: null, limpoEm: 0, ev })); } catch (e) {} }, [evs]);
  const abre = async () => { await p.goto('file://' + ARQ); await p.waitForTimeout(800); };
  const json = async () => { const [d] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('#bExp'); await p.getByText('JSON (.json)').click(); })()]); return JSON.parse(fs.readFileSync(await d.path(), 'utf8')); };
  await abre();
  let j = await json(); ok('antes da marca: o JSON tem os 3 eventos antigos', j.eventos.length === 3 && j.filtro.escopo === 'tudo', 'n=' + j.eventos.length);
  ok('sem marca: info "sem marca" e opcao "so desde a marca" desabilitada', (await p.textContent('#marcaInfo')).includes('sem marca') && await p.$eval('#escopo option[value=marca]', o => o.disabled));
  await p.click('#bMarca'); await p.waitForTimeout(500);
  ok('apos marcar: chip mostra a hora (📍) e o escopo vira "so desde a marca"', (await p.textContent('#marcaInfo')).includes('📍') && await p.$eval('#escopo', s => s.value) === 'marca', await p.textContent('#marcaInfo'));
  j = await json(); ok('JSON recortado: so o evento da marca, e o arquivo diz que foi recortado', j.eventos.length === 1 && /MARCA/.test(j.eventos[0].acao) && j.filtro.escopo === 'desde-a-marca' && !!j.filtro.marcaEm, 'n=' + j.eventos.length);
  await p.selectOption('#escopo', 'tudo'); await p.waitForTimeout(300); j = await json(); ok('Mostrar > tudo: volta a ter os 4 eventos', j.eventos.length === 4 && j.filtro.escopo === 'tudo', 'n=' + j.eventos.length);
  await p.selectOption('#escopo', 'marca'); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(900);
  ok('a marca sobrevive ao F5', (await p.textContent('#marcaInfo')).includes('📍') && await p.$eval('#escopo', s => s.value) === 'marca');
  ok('sem erro de JavaScript', erros.length === 0, erros.join(' | ')); await b.close();
  console.log('\n' + R.filter(Boolean).length + ' ok, ' + R.filter(x => !x).length + ' falha(s)'); process.exit(R.every(Boolean) ? 0 : 1);
})();
