'use strict';
/* Prova o registro_tempos_chaves_v0.9.html contra um servidor SIMULADO (nao e o PLC real).
   R1 liga/desliga individual e em lote: tempos medidos e CSV/JSON; R2 sem confirmacao de retorno nao para o teste; R3 "Parar" abre tudo; R4 Iniciar so com carga desacoplada. */
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const HTML = path.join(__dirname, '../../dashboard/ferramentas/registro_tempos_chaves_v0.9.html');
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
  const abre = async o => { const s = await servidor(o), pg = await br.newPage(); await pg.goto(s.url); await pg.fill('#rep', '1'); await pg.fill('#pausa', '200'); await pg.fill('#janela', '3'); await pg.uncheck('#mDeg'); return { s, pg }; };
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
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 }); assert.ok(!(await pg.isDisabled('#bRel')), 'botao do relatorio habilitado');
    const h = await pg.evaluate(() => window.REG_TEMPOS.relatorio()); assert.match(h, /Tempo chave a chave/); assert.match(h, /Teste de Patamar/); assert.match(h, /Modelo 40 kVA/); assert.match(h, /BANCO TODO/); assert.match(h, /PROVISÓRIO/);
    assert.ok(!/undefined|NaN|\[object/.test(h), 'relatorio sem undefined/NaN'); assert.ok(h.length > 3000);
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#bRel')]); assert.match(dl.suggestedFilename(), /^relatorio_tempos_chaves_.*\.html$/); s.srv.close(); });
  await t('R2 retorno que nao vem fica "sem confirmacao" e o teste continua', async () => {
    const { s, pg } = await abre({ semRetorno: 2 }); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => /^Conclu|^BC56: as chaves/.test(document.getElementById('st').textContent), null, { timeout: 120000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()), sem = d.passos.filter(p => p.sbMs == null);
    assert.ok(sem.length >= 1 && sem.every(p => p.chaves === '2'), 'so a chave 2 sem retorno'); assert.ok(d.passos.some(p => p.chaves === '5' && p.sbMs != null), 'o teste seguiu'); s.srv.close(); });
  await t('R3 Parar interrompe e abre tudo', async () => {
    const { s, pg } = await abre(); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().passos.length >= 2, null, { timeout: 60000 });
    await pg.click('#par'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim === 'interrompido', null, { timeout: 60000 });
    await pg.waitForTimeout(500); ['56', '400'].forEach(b => assert.ok(s.st[b].cb.every(x => !x), 'BC' + b + ' aberto')); s.srv.close(); });
  await t('R5 cola as tabelas dos PLCs e separa o tempo de dentro do ET200', async () => {
    const { s, pg } = await abre(); await pg.evaluate(() => { document.querySelector('details').open = true; }); const L = (inst, ch, ac, sg, n, ult, mn, mx, soma) => [['nMed', n], ['ultMs', ult], ['minMs', mn], ['maxMs', mx], ['somaMs', soma]].map(([c, v]) => '"' + inst + '".' + c + '[' + ch + ',' + ac + ',' + sg + ']\t%DB3020.DBD' + (100 + sg) + '\tDEC\t' + v + '\t').join('\n');
    await pg.fill('#p1515', L('db3020_tempoEtapas', 3, 1, 3, 4, 330, 300, 360, 1320) + '\n"db3020_tempoEtapas".CicloMaxMs\t%DB3020.DBD0\tDEC\t22\n"db3020_tempoEtapas".nSemRet[3]\t\tDEC\t1');
    await pg.fill('#pEt', L('itempoEt200".b56', 3, 1, 1, 4, 6, 4, 8, 24).replace(/"itempoEt200"\.b56"/g, '"itempoEt200".b56') + '\n' + L('itempoEt200".b56', 3, 1, 2, 4, 86, 80, 90, 340).replace(/"itempoEt200"\.b56"/g, '"itempoEt200".b56'));
    await pg.click('#bPlc'); const d = await pg.evaluate(() => window.REG_TEMPOS.dados().plc); const r = d.linhas.find(x => x.banco === '56' && x.chave === 3 && x.acao === 'ligar');
    assert.ok(r, 'linha BC56 chave 3 ligar'); assert.equal(r.retorno1515Ms, 330); assert.equal(r.retornoEt200Ms, 85); assert.equal(r.saidaEt200Ms, 6); assert.equal(r.contatoraMs, 79); assert.equal(r.foraEt200Ms, 245); assert.equal(r.semRet1515, 1); assert.equal(d.cicloMax1515Ms, 22); s.srv.close(); });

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
  await t('R11 chave que perde o retorno: repete 1x e entra em quarentena (some do resto do teste)', async () => {
    const { s, pg } = await abre({ semRetorno: 2 }); await pg.uncheck('#b400'); await pg.fill('#rep', '2'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 }); const d = await pg.evaluate(() => window.REG_TEMPOS.dados());
    const c2 = d.passos.filter(p => p.chaves === '2'); assert.equal(c2.length, 2, 'ligar + repeticao, depois quarentena'); assert.ok(c2[0].repetido && c2[1].tentativa === 2); assert.deepEqual(d.meta.quarentena, ['56:2']);
    assert.equal(d.passos.filter(p => p.chaves === '5' && p.acao === 'ligar').length, 2, 'as outras chaves seguem nas 2 repeticoes'); assert.ok(await pg.evaluate(() => document.querySelectorAll('#grade .ch.qua').length) >= 1, 'grade mostra a quarentena');
    assert.ok(/em quarentena|sem confirm|recusado/.test(await pg.textContent('#ver')), 'veredito'); s.srv.close(); });
  await t('R12 pior caso: degrau 0 -> maior patamar de uma vez, marcado', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#mInd'); await pg.check('#mDeg'); for (const k of [75, 125, 200, 315, 400, 450, 500]) await pg.uncheck('#mod' + k); await pg.fill('#tolkw', '2'); await pg.check('#piorCaso'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim, null, { timeout: 120000 }); const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido', d.meta.fim);
    const pc = d.passos.filter(p => p.pior); assert.ok(pc.some(p => p.acao === 'subir') && pc.some(p => p.acao === 'descer') && pc.every(p => p.degrau.startsWith('0→') || p.degrau.endsWith('→0%')), 'subir e descer do pior caso'); assert.ok(await pg.textContent('#escada').then(x => x.includes('⭐'))); s.srv.close(); });
  await t('R13 leitura lenta: GET lento marca o passo e fica fora da mediana "sem lentas"', async () => {
    const { s, pg } = await abre({ lento: 800 }); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.ok(d.passos.length && d.passos.every(p => p.lenta === true), 'todos lentos'); const v = await pg.evaluate(() => window.REG_TEMPOS.veredito()); assert.equal(v.lentos, d.passos.length);
    assert.equal(await pg.evaluate(() => +document.querySelector('#tRes tbody tr').cells[12].textContent), await pg.evaluate(() => +document.querySelector('#tRes tbody tr').cells[3].textContent), 'coluna Leitura lenta (n) = passos');
    assert.equal(await pg.evaluate(() => document.querySelector('#tRes tbody tr').cells[13].textContent), '—', 'mediana sem lentas vazia quando todos sao lentos'); s.srv.close(); });
  await t('R14 graficos e relatorio com veredito, sem undefined/NaN', async () => {
    const { s, pg } = await abre(); await pg.uncheck('#b400'); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.termino, null, { timeout: 150000 });
    const g = await pg.evaluate(() => window.REG_TEMPOS.graficos()); assert.ok((g.match(/<svg/g) || []).length >= 3, 'svgs'); assert.ok(!/undefined|NaN|\[object/.test(g), 'grafico limpo'); assert.match(g, /Mapa de calor/);
    const h = await pg.evaluate(() => window.REG_TEMPOS.relatorio()); assert.match(h, /Veredito/); assert.match(h, /Gráficos \(navegador\)/); assert.match(h, /medido pelo navegador/); assert.match(h, /próprios PLCs/); assert.ok(!/undefined|NaN|\[object/.test(h), 'relatorio limpo');
    assert.ok(await pg.evaluate(() => document.getElementById('graficos').querySelectorAll('svg').length) >= 3, 'graficos na tela');
    const ant = JSON.stringify({ passos: (await pg.evaluate(() => window.REG_TEMPOS.dados().passos)).map(p => Object.assign({}, p, { sbMs: p.sbMs + 100 })) }); await pg.setInputFiles('#arqAnt', { name: 'ant.json', mimeType: 'application/json', buffer: Buffer.from(ant) });
    await pg.waitForFunction(() => /Comparação/.test(document.getElementById('graficos').textContent), null, { timeout: 10000 }); s.srv.close(); });
  await t('R15 importar DBs: .csv e .xlsx do TIA entram na secao 4; arquivo identico e avisado', async () => {
    const { s, pg } = await abre(); const zlib = require('zlib');
    const csv = ['NAME;Data type ; Start value;Snapshot', 'Output;;;', 'CicloMaxMs;DInt;0;22', 'InOut;;;', 'nMed[3,1,3];UDInt;0;4', 'ultMs[3,1,3];UDInt;0;330', 'minMs[3,1,3];UDInt;0;300', 'maxMs[3,1,3];UDInt;0;360', 'somaMs[3,1,3];UDInt;0;1320', 'nSemRet[3];UDInt;0;1'].join('\r\n');
    await pg.setInputFiles('#arqDb', { name: 'db3020_20261209_0100.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + csv) }); await pg.waitForFunction(() => /linhas \(1515\)/.test(document.getElementById('impLog').textContent), null, { timeout: 10000 });
    await pg.setInputFiles('#arqDb', { name: 'db3020_20261209_0105.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + csv) }); await pg.waitForFunction(() => /IDÊNTICO/.test(document.getElementById('impLog').textContent), null, { timeout: 10000 });
    /* .xlsx minimo (zip "stored"): linhas b56 + nMed/somaMs do trecho 2 e o ciclo; ET200 */
    const cel = (c, r, v) => typeof v === 'number' ? '<c r="' + c + r + '"><v>' + v + '</v></c>' : '<c r="' + c + r + '" t="inlineStr"><is><t>' + v + '</t></is></c>';
    const lin = [['NAME', 'Data type', 'Offset', 'Start value', 'Snapshot'], ['CicloMaxMs', 'DInt', '4.0', 0, 13], ['b56', 'fb5_tempoEt200Banco', '66.0'], ['nMed[3,1,1]', 'DInt', '1', 0, 4], ['somaMs[3,1,1]', 'DInt', '1', 0, 24], ['nMed[3,1,2]', 'DInt', '1', 0, 4], ['somaMs[3,1,2]', 'DInt', '1', 0, 340]];
    const sheet = '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + lin.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((v, j) => cel('ABCDE'[j], i + 1, v)).join('') + '</row>').join('') + '</sheetData></worksheet>';
    const crc = zlib.crc32 || (b => { let c, t = [], r = 0xffffffff; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; });
    const arqs = [['xl/worksheets/sheet1.xml', Buffer.from(sheet)]], pts = [], cds = []; let off = 0;
    arqs.forEach(([nm, dat]) => { const n = Buffer.from(nm), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc(dat), 14); h.writeUInt32LE(dat.length, 18); h.writeUInt32LE(dat.length, 22); h.writeUInt16LE(n.length, 26);
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc(dat), 16); c.writeUInt32LE(dat.length, 20); c.writeUInt32LE(dat.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
      pts.push(h, n, dat); cds.push(Buffer.concat([c, n])); off += 30 + n.length + dat.length; });
    const cd = Buffer.concat(cds), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(arqs.length, 8); e.writeUInt16LE(arqs.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
    await pg.setInputFiles('#arqDb', { name: 'db42i_tempoEt200_20261209.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.concat(pts.concat([cd, e])) }); await pg.waitForFunction(() => /\(ET200\)/.test(document.getElementById('impLog').textContent), null, { timeout: 10000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados().plc), r = d.linhas.find(x => x.banco === '56' && x.chave === 3 && x.acao === 'ligar'); assert.ok(r, 'linha BC56 ch3 ligar'); assert.equal(r.retorno1515Ms, 330); assert.equal(r.saidaEt200Ms, 6); assert.equal(r.retornoEt200Ms, 85); assert.equal(r.semRet1515, 1);
    assert.equal(d.cicloMax1515Ms, 22); assert.equal(d.cicloMaxEt200Ms, 13); assert.equal(d.importados.length, 2, 'registra o que foi importado (o identico nao entra)'); s.srv.close(); });
  await br.close(); console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
