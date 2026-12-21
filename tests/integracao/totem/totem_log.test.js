/* Log do totem (js/03_log.js) + gerenciador (logs.html): registra toque/POST, detecta travada e sessao anterior que nao fechou, e o gerenciador recebe e exporta.
   Rota PLC contra Node-RED FALSO (fake_1500.js). Nao prova o Edge do Tanca. Rodar: node --test tests/integracao/totem/totem_log.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const { criaFake1500 } = require('./fake_1500.js');
const PUB = path.join(__dirname, '../../../totem/public');
const esp = ms => new Promise(r => setTimeout(r, ms));

async function monta() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'totem-pub-')); fs.cpSync(PUB, d, { recursive: true });
  const c = JSON.parse(fs.readFileSync(path.join(d, 'totem.config.json'), 'utf8')); c.chaves.modo = 'plc'; fs.writeFileSync(path.join(d, 'totem.config.json'), JSON.stringify(c));
  const plc = criaFake1500(), pp = await plc.escuta();
  const srv = criaServidor({ alvo: '', alvoTeste: 'http://127.0.0.1:' + pp, porta: 0, timeoutMs: 3000, log: () => { }, publico: d });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, acceptDownloads: true });
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  return { ctx, url, plc, fecha: async () => { await browser.close(); srv.closeAllConnections(); srv.close(); plc.fecha(); } };
}
const eventos = p => p.evaluate(() => window.TOTEM.log.eventos());

test('log: toque -> reacao medida, comando confirmado, POST com ms; travada simulada e erro de JS sao registrados; gerenciador recebe e exporta', async () => {
  const e = await monta();
  try {
    const p = await e.ctx.newPage(), erros = []; p.on('pageerror', x => erros.push(x.message));
    await p.goto(e.url); await p.waitForSelector('.tile'); await p.waitForFunction(() => document.querySelector('.tile.off'));
    const g = await e.ctx.newPage(); await g.goto(e.url + 'logs.html');                                  // gerenciador no mesmo navegador
    await p.click('.tile[data-b="56"][data-i="2"]');
    await p.waitForFunction(() => window.TOTEM.log.eventos().some(x => x.tipo === 'comando' && x.res === 'ok'), null, { timeout: 8000 });
    const ev = await eventos(p), q = x => ev.filter(y => y.tipo === x);
    assert.ok(q('toque').some(x => /BC56 chave 3/.test(x.acao) && typeof x.det.reacaoMs === 'number'), 'toque com tempo de reacao');
    assert.ok(q('comando').some(x => /LIGAR CONFIRMADO/.test(x.acao)));
    assert.ok(q('http').some(x => /^POST bc56\/chave → 200 \(\d+ ms\)/.test(x.acao)), 'POST com ms');
    assert.ok(q('sessao').some(x => /Totem aberto · UI v1\.12/.test(x.acao)));
    assert.ok(ev.every(x => x.app === 'totem' && x.sessao && x.n), 'formato do evento');
    // travada: JavaScript ocupado por ~1,2 s
    await p.evaluate(() => { const t = Date.now(); while (Date.now() - t < 1200); });
    await p.waitForFunction(() => window.TOTEM.log.eventos().some(x => x.tipo === 'travada'), null, { timeout: 5000 });
    const tr = (await eventos(p)).find(x => x.tipo === 'travada'); assert.ok(tr.det.atrasoMs >= 900 && tr.res === 'aviso' || tr.res === 'falha');
    await p.evaluate(() => setTimeout(() => { throw new Error('erro de teste'); }, 0));
    await p.waitForFunction(() => window.TOTEM.log.eventos().some(x => x.tipo === 'erro-js'), null, { timeout: 3000 });
    // gerenciador: recebeu pelo canal, mostra travada e exporta
    await g.waitForFunction(() => document.querySelectorAll('#cont tbody tr').length > 5, null, { timeout: 8000 });
    await g.waitForFunction(() => /^[1-9]/.test(document.getElementById('cTrav').textContent), null, { timeout: 8000 });
    assert.match(await g.textContent('#cont'), /BC56 chave 3/);
    await g.click('[data-a="trav"]'); await g.waitForSelector('details');
    assert.match(await g.textContent('.trav'), /Tela parada por \d+ ms/);
    const [dl] = await Promise.all([g.waitForEvent('download'), g.click('#bJson')]);
    const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); assert.ok(j.eventos.length > 5 && j.eventos.every(x => x.app === 'totem'));
    const [dm] = await Promise.all([g.waitForEvent('download'), g.click('#bMd')]); assert.match(fs.readFileSync(await dm.path(), 'utf8'), /# Log do totem[\s\S]*Travadas e falhas/);
  } finally { await e.fecha(); }
}, { timeout: 60000 });

test('log: aba escondida NAO gera travada; gerenciador agrupa repetidos (×N) e o botao Marcar instante grava marcador', async () => {
  const e = await monta();
  try {
    const p = await e.ctx.newPage(); await p.goto(e.url); await p.waitForSelector('.tile'); await p.waitForFunction(() => document.querySelector('.tile.off'));
    const g = await e.ctx.newPage(); await g.goto(e.url + 'logs.html');
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.evaluate(() => { const t = Date.now(); while (Date.now() - t < 900); }); await esp(800);                     // relogio atrasado com a aba "escondida"
    assert.ok(!(await eventos(p)).some(x => x.tipo === 'travada'), 'aba escondida nao e travada');
    await p.evaluate(() => { for (let i = 0; i < 6; i++) window.TOTEM.log.reg('nav', 'travada', 'Tela parada por ' + (700 + i) + ' ms (relógio atrasou)', 'aviso', { atrasoMs: 700 + i }); });
    await g.waitForFunction(() => /×6/.test(document.getElementById('cont').textContent), null, { timeout: 8000 });
    g.on('dialog', d => d.accept('congelou na chave 3')); await g.click('#bMarca');
    await g.waitForFunction(() => /MARCADOR: congelou na chave 3/.test(document.getElementById('cont').textContent), null, { timeout: 4000 });
    await g.reload(); await g.waitForFunction(() => /MARCADOR/.test(document.getElementById('cont').textContent), null, { timeout: 4000 });   // marcador sobrevive ao F5
  } finally { await e.fecha(); }
}, { timeout: 60000 });

test('logs_v1.2 (igual ao do medidor): recebe os eventos do totem pelo canal, tem Marcar instante e Exportar ▾', async () => {
  const e = await monta();
  try {
    const p = await e.ctx.newPage(), erros = []; p.on('pageerror', x => erros.push(x.message)); await p.goto(e.url); await p.waitForSelector('.tile');
    const g = await e.ctx.newPage(); g.on('pageerror', x => erros.push(x.message)); await g.goto(e.url + 'logs_v1.2.html');
    await p.click('.tile[data-b="56"][data-i="1"]'); await p.waitForFunction(() => window.TOTEM.log.eventos().some(x => x.tipo === 'comando' && x.res === 'ok'), null, { timeout: 8000 });
    await g.waitForFunction(() => /BC56 chave 2/.test(document.getElementById('cont').textContent), null, { timeout: 8000 });
    assert.ok(await g.locator('#bMarca').isVisible() && await g.locator('#bExp').isVisible());
    await g.click('#bExp'); await g.waitForSelector('.expmenu', { state: 'visible' }); assert.match(await g.textContent('.expmenu'), /JSON[\s\S]*Markdown[\s\S]*PDF/);
    assert.deepStrictEqual(erros, []);
  } finally { await e.fecha(); }
}, { timeout: 60000 });

test('log: sessao anterior que nao fechou (travou/desligou) e avisada na proxima abertura; fechar normal (F5) nao avisa', async () => {
  const e = await monta();
  try {
    const p = await e.ctx.newPage(); await p.goto(e.url); await p.waitForSelector('.tile'); await esp(1300);
    await p.reload(); await p.waitForSelector('.tile'); await esp(300);
    assert.ok(!(await eventos(p)).some(x => /NÃO fechou/.test(x.acao)), 'F5 fecha limpo');
    await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('totem.log.vivo')); v.limpo = false; v.ts = Date.now() - 20000; localStorage.setItem('totem.log.vivo', JSON.stringify(v)) });
    const q = await e.ctx.newPage(); await q.addInitScript(() => { window.addEventListener('pagehide', ev => ev.stopImmediatePropagation(), true); });
    await p.close();                                                                                      // fecha; o pagehide da p marca limpo=true, entao regrava como "nao limpo"
    await q.goto(e.url); await q.evaluate(() => { const v = JSON.parse(localStorage.getItem('totem.log.vivo')); v.limpo = false; v.ts = Date.now() - 20000; localStorage.setItem('totem.log.vivo', JSON.stringify(v)); });
    await q.reload(); await q.waitForSelector('.tile'); await esp(200);
    const a = (await eventos(q)).find(x => /NÃO fechou/.test(x.acao)); assert.ok(a && a.res === 'falha' && /há (1\d|2\d) s/.test(a.acao), a && a.acao);
  } finally { await e.fecha(); }
}, { timeout: 60000 });
