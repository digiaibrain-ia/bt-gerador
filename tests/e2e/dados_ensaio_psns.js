// Medidor 1.10.254: Dados do ensaio — PS/NS + Enter: limpa o restante, preenche kVA/Hz, PN, NS e kW, guarda rascunho escondido (sem PLC, sem fechar a janela).
const { chromium } = require('playwright'); const path = require('path');
const ARQ = path.resolve(__dirname, '..', '..', 'dashboard', 'ferramentas', process.env.MEDIDOR || require('../versoes.js').medidorAtual());
const R = []; const ok = (n, c, d) => { R.push(!!c); console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (d ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); const erros = [], posts = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('**/api/**', r => { if (r.request().method() !== 'GET') posts.push(r.request().url()); r.fulfill({ status: 503, body: '{}' }); });
  await p.goto('file://' + ARQ); await p.waitForTimeout(2000);
  await p.evaluate(() => document.getElementById('bDados').click()); await p.waitForTimeout(300);
  const v = id => p.evaluate(i => document.getElementById(i).value, id);
  await p.fill('#dServ', 'XYZ123'); await p.fill('#dTens', '220'); await p.fill('#dTamb', '30');
  await p.fill('#dPsNs', 'M9SGD40060019SDSWA00903'); await p.press('#dPsNs', 'Enter'); await p.waitForTimeout(200);
  ok('Enter: kVA/Hz lidos, kW pela tabela 60 Hz (400 kVA = 290,9 kW)', (await v('dFreq')) === '60' && (await v('dPot')) === '290.9', await v('dFreq') + ' / ' + await v('dPot'));
  ok('Enter: PN sem o M inicial e NS sem o S', (await v('dPn')) === '9SGD40060019' && (await v('dNs')) === 'DSWA00903', await v('dPn') + ' | ' + await v('dNs'));
  ok('Enter: limpou o restante (serie, tensao, temperatura) e manteve o PS/NS', (await v('dServ')) === '' && (await v('dTens')) === '' && (await v('dTamb')) === '' && (await v('dPsNs')) === 'M9SGD40060019SDSWA00903');
  const aberta = await p.evaluate(() => document.getElementById('dlgDados').open);
  const ras = await p.evaluate(() => { const d = DADOS; const ls = Object.keys(localStorage).filter(k => /dados/.test(k)).map(k => localStorage.getItem(k)).join(''); return { psns: d.psns, pn: d.pn, ns: d.ns, freq: d.freq, pot: d.pot, ls: /SDSWA00903/.test(ls) } });
  ok('rascunho escondido: DADOS e localStorage guardam PS/NS, PN, NS; janela segue aberta; nada enviado ao PLC', aberta && ras.psns === 'M9SGD40060019SDSWA00903' && ras.pn === '9SGD40060019' && ras.ns === 'DSWA00903' && ras.freq === 60 && ras.pot === 290.9 && ras.ls && posts.length === 0, JSON.stringify(ras) + ' posts=' + posts.length);
  await p.fill('#dServ', 'AB1'); await p.dispatchEvent('#dPsNs', 'change'); await p.waitForTimeout(100);
  ok('change depois do Enter nao limpa de novo o que foi digitado', (await v('dServ')) === 'AB1');
  await p.fill('#dPsNs', 'M9SGD35050S1'); await p.press('#dPsNs', 'Enter'); await p.waitForTimeout(100);
  ok('outro PS/NS (350 kVA / 50 Hz): so preenche a frequencia, kW fica para digitar', (await v('dFreq')) === '50' && (await v('dPn')) === '9SGD35050' && /digite a Pot/.test(await p.textContent('#dPsNsInfo')), await p.textContent('#dPsNsInfo'));
  ok('sem erro de script', erros.length === 0, erros.join(' | '));
  await b.close(); const f = R.filter(x => !x).length; console.log(f ? f + ' FALHA(S)' : 'todos passaram'); process.exit(f ? 1 : 0);
})();
