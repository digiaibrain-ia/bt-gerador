'use strict';
/* Prova o registro_tempos_chaves_v0.12.html contra um servidor SIMULADO (nao e o PLC real).
   R1 liga/desliga individual e em lote: tempos medidos e CSV/JSON; R2 sem confirmacao de retorno nao para o teste; R3 "Parar" abre tudo; R4 Iniciar so com carga desacoplada. */
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const HTML = path.join(__dirname, '../../dashboard/ferramentas/registro_tempos_chaves_v0.12.html');
function servidor(opc = {}) {
  const N = 6, st = { 56: { cb: Array(N).fill(false), sb: Array(N).fill(false), banco: !opc.bancoDesligado }, 400: { cb: Array(N).fill(false), sb: Array(N).fill(false), banco: !opc.bancoDesligado } }, log = [];
  const HAB = { 56: [true, true, false, true, true, true], 400: [true, true, true, true, true, true] }, NOM = { 56: [5, 5, 4, 5, 5, 5], 400: [10, 10, 5, 5, 5, 5] };   // chave 3 do BC56 desabilitada (como a chave 6 real)
  const aplica = (b, k, v) => { const s = st[b]; setTimeout(() => { s.cb[k - 1] = v; }, 60); if (!(opc.semRetorno && k === opc.semRetorno)) setTimeout(() => { s.sb[k - 1] = v; }, 200); };
  const srv = http.createServer((q, r) => {
    let d = ''; q.on('data', c => d += c); q.on('end', () => {
      const m = /^\/api\/chaves\/(56|400)(?:\/(ligar|lote|banco))?$/.exec(q.url), j = o => { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
      if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(fs.readFileSync(HTML)); }
      if (!m) { r.writeHead(404); return r.end('{}'); }
      const b = m[1]; if (q.method === 'GET') { const corpo = { cbLigar: st[b].cb, ligada: st[b].sb, habilitada: HAB[b].concat(Array(0)), nominal: NOM[b], bancoLigado: st[b].banco, comEt200Ok: !opc.semEt200, seletora: opc.seletora || 'auto' }; return opc.lento ? setTimeout(() => j(corpo), opc.lento) : j(corpo); }
      const c = JSON.parse(d || '{}'); log.push([b, m[2], c]);
      if (m[2] === 'banco') { setTimeout(() => { st[b].banco = !!c.ligar; }, 80); return j({ ok: true }); }
      if (m[2] === 'ligar' && !HAB[b][c.indice - 1]) { r.writeHead(400, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ ok: false, erro: 'chave desabilitada' })); }
      if (m[2] === 'ligar') aplica(b, c.indice, !!c.ligar); else { (c.ligar || []).forEach(k => aplica(b, k, true)); (c.desligar || []).forEach(k => aplica(b, k, false)); }
      j({ ok: true, reescritas: 0 });
    });
  });
  return new Promise(ok => srv.listen(0, () => ok({ srv, st, log, url: 'http://127.0.0.1:' + srv.address().port + '/' })));
}
(async () => {
  const br = await chromium.launch(); let falhas = 0;
  const t = async (nome, fn) => { try { await fn(); console.log('ok   ' + nome); } catch (e) { falhas++; console.log('FALHOU ' + nome + ': ' + e.message); } };
  const abre = async o => { const s = await servidor(o), pg = await br.newPage(); await pg.goto(s.url); await pg.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await pg.uncheck('#mRot'); await pg.fill('#rep', '1'); await pg.fill('#pausa', '200'); await pg.fill('#janela', '3'); await pg.uncheck('#mDeg'); return { s, pg }; };
  await t('R0 titulo da tela mostra a versao do arquivo', async () => { const { s, pg } = await abre(); const v = /_v([\d.]+)\.html$/.exec(HTML)[1]; const h = await pg.textContent('h1'); assert.ok(h.includes('v' + v), 'titulo: ' + h + ' / arquivo v' + v); s.srv.close(); });
  await t('R4 Iniciar so habilita com carga desacoplada', async () => { const { s, pg } = await abre(); assert.ok(await pg.isDisabled('#ini')); await pg.check('#desac'); assert.ok(!(await pg.isDisabled('#ini'))); s.srv.close(); });
  await t('R1 chave a chave nos dois bancos: pula a desabilitada, tempos, CSV e tudo aberto no fim', async () => {
    const { s, pg } = await abre(); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => /^Conclu/.test(document.getElementById('st').textContent), null, { timeout: 120000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido');
    assert.equal(d.passos.length, (5 + 6) * 2, 'passos: BC56 5 chaves (a 3 desabilitada e pulada) + BC400 6 chaves, cada uma ligar+desligar');
    assert.deepEqual(d.meta.puladas['56'], [3]); assert.ok(!d.passos.some(p => p.erro), 'nenhum HTTP 400: a desabilitada nao e comandada'); assert.ok(!d.passos.some(p => p.banco === '56' && p.chaves === '3'));
    d.passos.forEach(p => { assert.ok(p.cmdMs != null && p.cbMs != null && p.sbMs != null, 'passo ' + p.n + ' sem tempo'); assert.ok(p.cbMs >= 50 && p.sbMs >= p.cbMs, 'ordem dos tempos'); assert.equal(p.fonte, 'ligada'); });
    assert.match(d.meta.aviso, /PROVISORIO/); assert.equal(d.meta.pausaMs, 200); assert.ok((await pg.evaluate(() => window.REG_TEMPOS.csv())).split('\n').length > 20);
    ['56', '400'].forEach(b => { assert.ok(s.st[b].cb.every(x => !x) && s.st[b].sb.every(x => !x), 'BC' + b + ' deve terminar aberto'); }); s.srv.close(); });
  await t('R6 banco desligado: o teste liga o banco antes e desliga no fim', async () => {
    const { s, pg } = await abre({ bancoDesligado: true }); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 120000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido'); assert.ok(d.meta.ligarBancoMs['56'] > 0, 'tempo de ligar banco'); assert.ok(s.log.some(l => l[1] === 'banco' && l[2].ligar === true) && s.log.some(l => l[1] === 'banco' && l[2].ligar === false), 'ligou e desligou');
    assert.equal(s.st['56'].banco, false, 'banco volta ao estado inicial (desligado)'); s.srv.close(); });
  await t('R6b banco desligado e "Ligar o banco antes" desmarcado: recusa com mensagem clara', async () => {
    const { s, pg } = await abre({ bancoDesligado: true }); await pg.uncheck('#ligBanco'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim, null, { timeout: 60000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.match(d.meta.fim, /DESLIGADO/); assert.equal(d.passos.length, 0); s.srv.close(); });
  await t('R7 degraus por modelo: sobe e desce em lote, todos confirmam, termina aberto', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#mInd'); await pg.check('#mDeg'); for (const k of [125, 200, 315, 400, 450, 500]) await pg.uncheck('#mod' + k); await pg.fill('#tolkw', '2'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim, null, { timeout: 120000 }); const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido', d.meta.fim);
    assert.deepEqual(d.meta.modelosDegrau, ['40 kVA', '75 kVA']); assert.equal(d.meta.degraus.length, 2); assert.equal(d.meta.degraus[0].patamares.length, 4, 'patamares 30/50/100/107');
    assert.ok(d.passos.length >= 12 && d.passos.every(p => p.modo === 'degrau' && p.sbMs != null && !p.erro && p.modelo), 'degraus confirmados'); assert.ok(d.passos.some(p => p.acao === 'subir') && d.passos.some(p => p.acao === 'descer'));
    d.meta.degraus.forEach(m => m.patamares.forEach(g => { assert.ok(g.somaKw <= g.alvoKw + 2 + 1e-9, 'nunca passa do alvo+tolerancia'); if (Math.abs(g.somaKw - g.alvoKw) > 2 + 1e-9) assert.ok(d.meta.avisos.some(a => a.startsWith(m.modelo + ' · ' + g.pct + ' %')), 'fora da tolerancia deve avisar: ' + m.modelo + ' ' + g.pct); }));
    assert.ok(await pg.evaluate(() => document.getElementById('tDeg').tBodies[0].rows.length) >= 12, 'tabela 2b'); assert.ok(!d.passos.some(p => p.banco === '56' && p.chaves.split(',').includes('3')), 'desabilitada fora dos degraus');
    ['56', '400'].forEach(b => { assert.ok(s.st[b].cb.every(x => !x) && s.st[b].sb.every(x => !x), 'BC' + b + ' deve terminar aberto'); }); s.srv.close(); });
  await t('R8 relatorio tecnico: chave a chave + Patamar, sem undefined/NaN', async () => {
    const { s, pg } = await abre(); await pg.check('#mDeg'); for (const k of [125, 200, 315, 400, 450, 500]) await pg.uncheck('#mod' + k); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 }); assert.ok(!(await pg.isDisabled('#bExp')), 'botao Exportar habilitado');
    const h = await pg.evaluate(() => window.REG_TEMPOS.relatorio()); assert.match(h, /Tempo chave a chave/); assert.match(h, /Teste de Patamar/); assert.match(h, /Modelo 40 kVA/); assert.match(h, /BANCO TODO/); assert.match(h, /PROVISÓRIO/);
    assert.ok(!/undefined|NaN|\[object/.test(h), 'relatorio sem undefined/NaN'); assert.ok(h.length > 3000);
    const [dl] = await Promise.all([pg.waitForEvent('download'), (async () => { await pg.click('#bExp'); await pg.click('.expmenu >> text=Relatório (.html)'); })()]); assert.match(dl.suggestedFilename(), /^relatorio_tempos_chaves_REAL_\d{8}_\d{6}\.html$/, 'nome no padrao do projeto'); s.srv.close(); });
  await t('R2 retorno que nao vem fica "sem confirmacao" e o teste continua', async () => {
    const { s, pg } = await abre({ semRetorno: 2 }); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => /^Conclu|^BC56: as chaves/.test(document.getElementById('st').textContent), null, { timeout: 120000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()), sem = d.passos.filter(p => p.sbMs == null);
    assert.ok(sem.length >= 1 && sem.every(p => p.chaves === '2'), 'so a chave 2 sem retorno'); assert.ok(d.passos.some(p => p.chaves === '5' && p.sbMs != null), 'o teste seguiu'); s.srv.close(); });
  await t('R3 Parar interrompe e abre tudo', async () => {
    const { s, pg } = await abre(); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().passos.length >= 2, null, { timeout: 60000 });
    await pg.click('#par'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim === 'interrompido', null, { timeout: 60000 });
    await pg.waitForTimeout(500); ['56', '400'].forEach(b => assert.ok(s.st[b].cb.every(x => !x), 'BC' + b + ' aberto')); s.srv.close(); });

  /* ---------- v0.9 ---------- */
  await t('R9 pre-checagem reprovada (sem ET200): nada e comandado e a lista mostra o erro', async () => {
    const { s, pg } = await abre({ semEt200: true }); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim, null, { timeout: 60000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.match(d.meta.fim, /Pré-checagem reprovada.*ET200/); assert.equal(d.passos.length, 0);
    assert.ok(await pg.evaluate(() => document.querySelectorAll('#chk li.er').length) >= 1, 'item vermelho'); assert.ok(!s.log.some(l => l[1] === 'ligar'), 'nenhum comando de chave'); s.srv.close(); });
  await t('R9b botao Verificar mostra itens ok e seletora fora de Auto reprova', async () => {
    const { s, pg } = await abre(); await pg.check('#desac'); await pg.click('#bChk'); await pg.waitForFunction(() => document.querySelectorAll('#chk li').length > 3, null, { timeout: 20000 });
    assert.ok(await pg.evaluate(() => document.querySelectorAll('#chk li.ok').length) >= 6 && await pg.evaluate(() => document.querySelectorAll('#chk li.er').length) === 0); s.srv.close();
    const o = await abre({ seletora: 'manual' }); await o.pg.check('#desac'); await o.pg.click('#bChk'); await o.pg.waitForFunction(() => document.querySelectorAll('#chk li').length > 3, null, { timeout: 20000 });
    assert.ok(await o.pg.evaluate(() => document.querySelectorAll('#chk li.er').length) >= 1); o.s.srv.close(); });
  await t('R10 avanco manual: um passo por clique em Proximo passo', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#b400'); await pg.selectOption('#avanco', 'manual'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => !document.getElementById('prox').disabled, null, { timeout: 30000 }); await pg.waitForTimeout(800); assert.equal(await pg.evaluate(() => window.REG_TEMPOS.dados().passos.length), 0, 'nada antes do clique');
    for (let i = 1; i <= 3; i++) { await pg.click('#prox'); await pg.waitForFunction(n => window.REG_TEMPOS.dados().passos.length === n && !document.getElementById('prox').disabled, i, { timeout: 30000 }); }
    assert.equal(await pg.evaluate(() => window.REG_TEMPOS.dados().passos.length), 3); await pg.click('#par'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim === 'interrompido', null, { timeout: 60000 }); s.srv.close(); });
  await t('R11 chave sem retorno NAO e repetida nem entra em quarentena: so registra', async () => {
    const { s, pg } = await abre({ semRetorno: 2 }); await pg.uncheck('#b400'); await pg.fill('#rep', '2'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 }); const d = await pg.evaluate(() => window.REG_TEMPOS.dados());
    assert.equal(d.passos.filter(p => p.chaves === '2').length, 4, '2 repeticoes x ligar/desligar, sem repeticao extra'); assert.equal(d.meta.quarentena, undefined); assert.ok(d.passos.every(p => p.repetido === undefined));
    assert.equal(await pg.evaluate(() => document.querySelectorAll('#grade .ch.qua').length), 0); assert.ok(d.passos.some(p => p.chaves === '2' && p.sbMs == null), 'segue registrado como sem retorno'); s.srv.close(); });
  await t('R16 Exportar: um botao com 6 formatos e nomes no padrao nome_REAL_AAAAMMDD_HHMMSS', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#b400'); await pg.fill('#rep', '1'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 });
    await pg.click('#bExp'); assert.equal(await pg.locator('.expmenu button').count(), 6); await pg.click('#bExp');
    for (const [rot, re] of [['Passos (.csv)', /^registro_tempos_chaves_REAL_\d{8}_\d{6}\.csv$/], ['Dados completos (.json)', /^registro_tempos_chaves_REAL_\d{8}_\d{6}\.json$/], ['Resumo (.txt)', /^resumo_tempos_chaves_REAL_\d{8}_\d{6}\.txt$/], ['Resumo (.md)', /^resumo_tempos_chaves_REAL_\d{8}_\d{6}\.md$/]]) {
      const [dl] = await Promise.all([pg.waitForEvent('download'), (async () => { await pg.click('#bExp'); await pg.click('.expmenu >> text=' + rot); })()]); assert.match(dl.suggestedFilename(), re, rot); }
    s.srv.close(); });
  await t('R17 grade mostra a chave ligada agora e a pagina nao rola; versao e historico visiveis', async () => {
    const { s, pg } = await abre(); await pg.setViewportSize({ width: 1366, height: 768 }); s.st['56'].sb[0] = true; s.st['56'].cb[0] = true;
    await pg.waitForFunction(() => document.querySelectorAll('#grade .ch.lig').length >= 1, null, { timeout: 8000 });
    assert.ok(await pg.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 2), 'a pagina nao deve rolar');
    await pg.click('#bVer'); assert.ok(await pg.evaluate(() => document.getElementById('dlgVer').open)); assert.match(await pg.textContent('#histVer'), /v0\.11/); assert.match(await pg.textContent('#histVer'), /v0\.10/); s.srv.close(); });
  await t('R12 pior caso: degrau 0 -> maior patamar de uma vez, marcado', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#mInd'); await pg.check('#mDeg'); for (const k of [75, 125, 200, 315, 400, 450, 500]) await pg.uncheck('#mod' + k); await pg.fill('#tolkw', '2'); await pg.check('#piorCaso'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim, null, { timeout: 120000 }); const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido', d.meta.fim);
    const pc = d.passos.filter(p => p.pior); assert.ok(pc.some(p => p.acao === 'subir') && pc.some(p => p.acao === 'descer') && pc.every(p => p.degrau.startsWith('0→') || p.degrau.endsWith('→0%')), 'subir e descer do pior caso'); assert.ok(await pg.textContent('#escada').then(x => x.includes('⭐'))); s.srv.close(); });
  await t('R13 leitura lenta: GET lento marca o passo e fica fora da mediana "sem lentas"', async () => {
    const { s, pg } = await abre({ lento: 800 }); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.ok(d.passos.length && d.passos.every(p => p.lenta === true), 'todos lentos'); const v = await pg.evaluate(() => window.REG_TEMPOS.veredito()); assert.equal(v.lentos, d.passos.length);
    assert.equal(await pg.evaluate(() => +document.querySelector('#tRes tbody tr').cells[12].textContent), await pg.evaluate(() => +document.querySelector('#tRes tbody tr').cells[3].textContent), 'coluna Leitura lenta (n) = passos');
    assert.equal(await pg.evaluate(() => document.querySelector('#tRes tbody tr').cells[13].textContent), '—', 'mediana sem lentas vazia quando todos sao lentos'); s.srv.close(); });
  await t('R14 mapa de calor e relatorio com veredito, sem undefined/NaN', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 });
    const g = await pg.evaluate(() => window.REG_TEMPOS.graficos()); assert.ok((g.match(/<table/g) || []).length >= 1, 'mapa de calor'); assert.ok(!/undefined|NaN|\[object/.test(g), 'mapa limpo');
    const h = await pg.evaluate(() => window.REG_TEMPOS.relatorio()); assert.match(h, /Veredito/); assert.match(h, /Mapa de calor \(navegador\)/); assert.match(h, /medido pelo navegador/); assert.ok(!/undefined|NaN|\[object|quarentena/.test(h), 'relatorio limpo');
    assert.equal(await pg.evaluate(() => document.getElementById('graficos').querySelectorAll('svg').length), 0, 'sem graficos extras'); assert.ok(await pg.evaluate(() => document.getElementById('graficos').querySelectorAll('table').length) >= 1, 'mapa na tela'); s.srv.close(); });
  await t('R18 roteiros: grupo x sequencia x pausa; ordens corretas, sobe e desce, relatorio e CSV com roteiro', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#mInd'); await pg.uncheck('#mDeg'); await pg.check('#mRot'); await pg.fill('#gruposR', '2'); await pg.fill('#pausasR', '200'); await pg.fill('#repR', '1'); await pg.fill('#semR', '7');
    await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => /^Conclu/.test(document.getElementById('st').textContent), null, { timeout: 150000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido'); assert.deepEqual(d.meta.roteiros.grupos, [2]); assert.equal(d.meta.roteiros.semente, 7);
    // BC56: 5 chaves habilitadas (1,2,4,5,6) -> 3 grupos de ate 2; BC400: 6 chaves -> 3 grupos. Sobe + desce = 6 passos por banco e sequencia; 5 sequencias x 2 bancos
    assert.equal(d.passos.length, 60, 'passos'); assert.equal(d.meta.totalPassos, 60, 'estimativa = passos'); assert.ok(d.passos.every(p => p.modo === 'grupo' && /^g2·.+·p200$/.test(p.roteiro) && p.grupo === 2 && p.pausaCfg === 200), 'campos do roteiro');
    assert.ok(!d.passos.some(p => p.erro) && !d.passos.some(p => p.banco === '56' && p.chaves.split(',').includes('3')), 'nenhum erro e a desabilitada nao e comandada');
    const ordemDe = (b, seq) => { const a = d.passos.filter(p => p.banco === b && p.seq === seq), sobe = [].concat(...a.filter(p => p.fase === 'sobe').map(p => p.chaves.split(',').map(Number))), desce = [].concat(...a.filter(p => p.fase === 'desce').map(p => p.chaves.split(',').map(Number)));
      assert.equal(a.length, 6, b + ' ' + seq); assert.deepEqual(desce, sobe.slice().reverse(), b + ' ' + seq + ': desce = ordem inversa'); assert.equal(a[0].ordem, sobe.join(','), 'ordem gravada'); assert.ok(a.filter(p => p.fase === 'sobe').every(p => p.acao === 'ligar') && a.filter(p => p.fase === 'desce').every(p => p.acao === 'desligar')); return sobe; };
    assert.deepEqual(ordemDe('56', 'crescente'), [1, 2, 4, 5, 6]); assert.deepEqual(ordemDe('400', 'decrescente'), [6, 5, 4, 3, 2, 1]); assert.deepEqual(ordemDe('400', 'alternada'), [1, 6, 2, 5, 3, 4]); assert.deepEqual(ordemDe('56', 'alternada'), [1, 6, 2, 5, 4]);
    assert.deepEqual(ordemDe('400', 'maior kW primeiro'), [1, 2, 3, 4, 5, 6]);   // kW 10,10,5,5,5,5: maiores primeiro, empate pela chave
    assert.deepEqual(ordemDe('56', 'embaralhada').slice().sort((x, y) => x - y), [1, 2, 4, 5, 6]); assert.deepEqual(ordemDe('400', 'embaralhada').slice().sort((x, y) => x - y), [1, 2, 3, 4, 5, 6]);
    const csv = await pg.evaluate(() => window.REG_TEMPOS.csv()); assert.match(csv.split('\n')[0], /roteiro;grupo;seq;pausaCfg;fase;ordem/); assert.ok(csv.includes('g2·crescente·p200'));
    const h = await pg.evaluate(() => window.REG_TEMPOS.relatorio()); assert.match(h, /2b · Roteiros/); assert.match(h, /g2·alternada·p200/); assert.ok(!/undefined|NaN|\[object/.test(h), 'relatorio limpo');
    const linhas = await pg.evaluate(() => [...document.querySelectorAll('#tRes tbody tr')].map(r => r.cells[2].textContent)); assert.ok(linhas.some(x => /roteiro g2·embaralhada·p200/.test(x)), 'resumo separa por roteiro');
    ['56', '400'].forEach(b => assert.ok(s.st[b].cb.every(x => !x) && s.st[b].sb.every(x => !x), 'BC' + b + ' termina aberto')); s.srv.close(); });
  await t('R19 roteiro embaralhado: mesma semente = mesma ordem; semente diferente = outra ordem (BC400, 6 chaves)', async () => {
    const roda = async sem => { const { s, pg } = await abre(); await pg.uncheck('#b56'); await pg.uncheck('#mInd'); await pg.uncheck('#mDeg'); await pg.check('#mRot'); await pg.fill('#gruposR', '6'); await pg.fill('#pausasR', '200'); await pg.fill('#semR', String(sem));
      for (const id of ['sqCre', 'sqDec', 'sqAlt', 'sqKw']) await pg.uncheck('#' + id);
      await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => /^Conclu/.test(document.getElementById('st').textContent), null, { timeout: 60000 }); const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); s.srv.close(); return d.passos[0].ordem; };
    const a = await roda(7), b = await roda(7); assert.equal(a, b, 'mesma semente'); const outras = []; for (const sem of [8, 9, 10]) outras.push(await roda(sem)); assert.ok(outras.some(o => o !== a), 'alguma semente diferente muda a ordem'); });
  await br.close(); console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
