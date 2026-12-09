'use strict';
/* Prova o registro_tempos_chaves_v0.6.html contra um servidor SIMULADO (nao e o PLC real).
   R1 liga/desliga individual e em lote: tempos medidos e CSV/JSON; R2 sem confirmacao de retorno nao para o teste; R3 "Parar" abre tudo; R4 Iniciar so com carga desacoplada. */
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const HTML = path.join(__dirname, '../../dashboard/ferramentas/registro_tempos_chaves_v0.6.html');
function servidor(opc = {}) {
  const N = 6, st = { 56: { cb: Array(N).fill(false), sb: Array(N).fill(false) }, 400: { cb: Array(N).fill(false), sb: Array(N).fill(false) } }, log = [];
  const aplica = (b, k, v) => { const s = st[b]; setTimeout(() => { s.cb[k - 1] = v; }, 60); if (!(opc.semRetorno && k === opc.semRetorno)) setTimeout(() => { s.sb[k - 1] = v; }, 200); };
  const srv = http.createServer((q, r) => {
    let d = ''; q.on('data', c => d += c); q.on('end', () => {
      const m = /^\/api\/chaves\/(56|400)(?:\/(ligar|lote))?$/.exec(q.url), j = o => { r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
      if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(fs.readFileSync(HTML)); }
      if (!m) { r.writeHead(404); return r.end('{}'); }
      const b = m[1]; if (q.method === 'GET') return j({ cbLigar: st[b].cb, ligada: st[b].sb, bancoLigado: true, seletora: 'auto' });
      const c = JSON.parse(d || '{}'); log.push([b, m[2], c]);
      if (m[2] === 'ligar') aplica(b, c.indice, !!c.ligar); else { (c.ligar || []).forEach(k => aplica(b, k, true)); (c.desligar || []).forEach(k => aplica(b, k, false)); }
      j({ ok: true, reescritas: 0 });
    });
  });
  return new Promise(ok => srv.listen(0, () => ok({ srv, st, log, url: 'http://127.0.0.1:' + srv.address().port + '/' })));
}
(async () => {
  const br = await chromium.launch(); let falhas = 0;
  const t = async (nome, fn) => { try { await fn(); console.log('ok   ' + nome); } catch (e) { falhas++; console.log('FALHOU ' + nome + ': ' + e.message); } };
  const abre = async o => { const s = await servidor(o), pg = await br.newPage(); await pg.goto(s.url); await pg.fill('#rep', '1'); await pg.fill('#pausa', '200'); await pg.fill('#janela', '3'); return { s, pg }; };
  await t('R0 titulo da tela mostra a versao do arquivo', async () => { const { s, pg } = await abre(); const v = /_v([\d.]+)\.html$/.exec(HTML)[1]; const h = await pg.textContent('h1'); assert.ok(h.includes('v' + v), 'titulo: ' + h + ' / arquivo v' + v); s.srv.close(); });
  await t('R4 Iniciar so habilita com carga desacoplada', async () => { const { s, pg } = await abre(); assert.ok(await pg.isDisabled('#ini')); await pg.check('#desac'); assert.ok(!(await pg.isDisabled('#ini'))); s.srv.close(); });
  await t('R1 individual + lote nos dois bancos: tempos, CSV e tudo aberto no fim', async () => {
    const { s, pg } = await abre(); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => !document.getElementById('par').disabled === false && document.getElementById('st').textContent.startsWith('Conclu'), null, { timeout: 120000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()); assert.equal(d.meta.fim, 'concluido');
    assert.equal(d.passos.length, (6 * 2 + 2 * 2) * 2, 'passos'); // por banco: 6 individuais + 2 grupos de 3, cada um ligar+desligar
    d.passos.forEach(p => { assert.ok(p.cmdMs != null && p.cbMs != null && p.sbMs != null, 'passo ' + p.n + ' sem tempo'); assert.ok(p.cbMs >= 50 && p.sbMs >= p.cbMs, 'ordem dos tempos'); assert.equal(p.fonte, 'ligada'); });
    assert.match(d.meta.aviso, /PROVISORIO/); assert.ok((await pg.evaluate(() => window.REG_TEMPOS.csv())).split('\n').length > 30);
    ['56', '400'].forEach(b => { assert.ok(s.st[b].cb.every(x => !x) && s.st[b].sb.every(x => !x), 'BC' + b + ' deve terminar aberto'); }); s.srv.close(); });
  await t('R2 retorno que nao vem fica "sem confirmacao" e o teste continua', async () => {
    const { s, pg } = await abre({ semRetorno: 2 }); await pg.uncheck('#b400'); await pg.uncheck('#mGrp'); await pg.check('#desac'); await pg.click('#ini');
    await pg.waitForFunction(() => /^Conclu|^BC56: as chaves/.test(document.getElementById('st').textContent), null, { timeout: 120000 });
    const d = await pg.evaluate(() => window.REG_TEMPOS.dados()), sem = d.passos.filter(p => p.sbMs == null);
    assert.ok(sem.length >= 1 && sem.every(p => p.chaves === '2'), 'so a chave 2 sem retorno'); assert.ok(d.passos.some(p => p.chaves === '5' && p.sbMs != null), 'o teste seguiu'); s.srv.close(); });
  await t('R3 Parar interrompe e abre tudo', async () => {
    const { s, pg } = await abre(); await pg.check('#desac'); await pg.click('#ini'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().passos.length >= 2, null, { timeout: 60000 });
    await pg.click('#par'); await pg.waitForFunction(() => window.REG_TEMPOS.dados().meta.fim === 'interrompido', null, { timeout: 60000 });
    await pg.waitForTimeout(500); ['56', '400'].forEach(b => assert.ok(s.st[b].cb.every(x => !x), 'BC' + b + ' aberto')); s.srv.close(); });
  await t('R5 cola as tabelas dos PLCs e separa o tempo de dentro do ET200', async () => {
    const { s, pg } = await abre(); const L = (inst, ch, ac, sg, n, ult, mn, mx, soma) => [['nMed', n], ['ultMs', ult], ['minMs', mn], ['maxMs', mx], ['somaMs', soma]].map(([c, v]) => '"' + inst + '".' + c + '[' + ch + ',' + ac + ',' + sg + ']\t%DB3020.DBD' + (100 + sg) + '\tDEC\t' + v + '\t').join('\n');
    await pg.fill('#p1515', L('db3020_tempoEtapas', 3, 1, 3, 4, 330, 300, 360, 1320) + '\n"db3020_tempoEtapas".CicloMaxMs\t%DB3020.DBD0\tDEC\t22\n"db3020_tempoEtapas".nSemRet[3]\t\tDEC\t1');
    await pg.fill('#pEt', L('itempoEt200".b56', 3, 1, 1, 4, 6, 4, 8, 24).replace(/"itempoEt200"\.b56"/g, '"itempoEt200".b56') + '\n' + L('itempoEt200".b56', 3, 1, 2, 4, 86, 80, 90, 340).replace(/"itempoEt200"\.b56"/g, '"itempoEt200".b56'));
    await pg.click('#bPlc'); const d = await pg.evaluate(() => window.REG_TEMPOS.dados().plc); const r = d.linhas.find(x => x.banco === '56' && x.chave === 3 && x.acao === 'ligar');
    assert.ok(r, 'linha BC56 chave 3 ligar'); assert.equal(r.retorno1515Ms, 330); assert.equal(r.retornoEt200Ms, 85); assert.equal(r.saidaEt200Ms, 6); assert.equal(r.contatoraMs, 79); assert.equal(r.foraEt200Ms, 245); assert.equal(r.semRet1515, 1); assert.equal(d.cicloMax1515Ms, 22); s.srv.close(); });
  await br.close(); console.log(falhas ? falhas + ' FALHA(S)' : 'todos passaram'); process.exit(falhas ? 1 : 0);
})();
