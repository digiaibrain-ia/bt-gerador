/* Tela do totem (1024x768): chaves com CB / SB / habilitar. Rota LOCAL (animacao) e rota PLC contra um Node-RED FALSO (fake_1500.js), pelo servidor real do totem.
   PLC simulado: prova a logica da tela e do proxy. Rodar: node --test tests/integracao/totem/totem_chaves.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');
const { criaFake1500 } = require('./fake_1500.js');
const PUB = path.join(__dirname, '../../../totem/public');

function pubRota(modo) {   // copia da pasta publica com a rota inicial escolhida
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'totem-pub-')); fs.cpSync(PUB, d, { recursive: true });
  const c = JSON.parse(fs.readFileSync(path.join(d, 'totem.config.json'), 'utf8')); c.chaves.modo = modo; c.parametros.confirmaMs = 1500; c.parametros.timeoutGetMs = 1500; c.parametros.semLeituraMs = 2000; fs.writeFileSync(path.join(d, 'totem.config.json'), JSON.stringify(c));
  return d;
}
const tile = (b, i) => '.tile[data-b="' + b + '"][data-i="' + (i - 1) + '"]';
const cls = async (p, b, i) => (await p.getAttribute(tile(b, i), 'class')).split(/\s+/);
const espera = (p, b, i, k, ms) => p.waitForFunction(([s, kk]) => document.querySelector(s).classList.contains(kk), [tile(b, i), k], { timeout: ms || 6000 });
async function monta(modo, opts) {
  const plc = criaFake1500(opts), pp = await plc.escuta();
  const srv = criaServidor({ alvo: '', alvoTeste: 'http://127.0.0.1:' + pp, porta: 0, timeoutMs: 3000, log: () => { }, publico: pubRota(modo) });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const erros = [], api = []; p.on('pageerror', e => erros.push(e.message)); p.on('request', r => { if (r.url().includes('/api')) api.push(r.method() + ' ' + r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
  return { plc, p, erros, api, fecha: async () => { await browser.close(); srv.closeAllConnections(); srv.close(); plc.fecha(); } };
}

test('rota PLC: CB/SB/hab do PLC aparecem; verde so com o SB; laranja enquanto CB != SB; toque liga e desliga; toque duplo = 1 comando', async () => {
  const e = await monta('plc');
  try {
    assert.match(await e.p.textContent('#selo'), /^PLC 1500$/);
    await e.p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'));
    assert.ok((await cls(e.p, '56', 11)).includes('dis') && (await cls(e.p, '56', 12)).includes('dis'));      // hab do PLC = false -> amarela
    assert.strictEqual(await e.p.locator('.bk .sel').first().isVisible(), false);                              // sem bit de seletora/banco: ocultos
    e.plc.estado.bc56.cb[4] = true; await espera(e.p, '56', 5, 'pend'); assert.ok(!(await cls(e.p, '56', 5)).includes('on'));   // CB sem SB: laranja, NAO verde
    e.plc.estado.bc56.sb[4] = true; await espera(e.p, '56', 5, 'on'); assert.ok(!(await cls(e.p, '56', 5)).includes('pend'));   // SB confirma: verde
    e.plc.estado.bc56.cb[4] = false; e.plc.estado.bc56.sb[4] = false; await espera(e.p, '56', 5, 'off');
    await e.p.dblclick(tile('400', 3)); await espera(e.p, '400', 3, 'pend'); await espera(e.p, '400', 3, 'on');
    assert.strictEqual(e.plc.estado.posts.filter(x => x.rota === 'chave').length, 1, 'toque duplo nao pode duplicar');
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: 'bc400', rota: 'chave', corpo: { indice: 3, ligar: true } });
    assert.strictEqual(e.plc.estado.bc400.cb[2], true); assert.strictEqual(e.plc.estado.bc400.sb[2], true);
    assert.match(await e.p.textContent('.bk:nth-child(2) .kw'), /^10/);
    await e.p.click(tile('400', 3)); await espera(e.p, '400', 3, 'off');
    assert.deepStrictEqual(e.plc.estado.posts[1].corpo, { indice: 3, ligar: false });
    const dim = await e.p.evaluate(() => [document.documentElement.scrollHeight, document.getElementById('msg').getBoundingClientRect().bottom]); assert.ok(dim[0] === 768 && dim[1] <= 768);
    await e.p.screenshot({ path: process.env.TOTEM_PNG2 || '/tmp/totem_plc.png' });
    assert.deepStrictEqual(e.erros, []);
  } finally { await e.fecha(); }
});

test('rota PLC: FB parado (SB nao vem) nao fica verde e avisa; sem leitura bloqueia o toque; desabilitada nao liga', async () => {
  const e = await monta('plc');
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.off'));
    e.plc.estado.semFb = true; await e.p.click(tile('56', 1));
    await e.p.waitForFunction(() => /aguardando o retorno/.test(document.getElementById('msg').textContent), null, { timeout: 5000 });     // 202 pendente: nao e erro
    await espera(e.p, '56', 1, 'nc', 8000);                                                                                              // passou confirmaMs sem SB: NAO CONFIRMADO
    assert.match(await e.p.textContent('#msg'), /NÃO CONFIRMADA/); assert.ok(!(await cls(e.p, '56', 1)).includes('on'));
    assert.match(await e.p.textContent(tile('56', 1)), /NÃO CONF\./);
    const antesNc = e.plc.estado.posts.length; await e.p.click(tile('56', 1));                                                          // novo toque: relê; se cb != sb, REENVIA DESLIGAR (nao trava a chave para sempre)
    await new Promise(r => setTimeout(r, 700));
    const novos = e.plc.estado.posts.slice(antesNc).filter(x => x.rota === 'chave'); assert.ok(novos.length >= 1 && novos[0].corpo.ligar === false && novos[0].corpo.indice === 1, 'deve reenviar DESLIGAR: ' + JSON.stringify(novos));
    e.plc.estado.semFb = false;
    e.plc.estado.bc56.cb[0] = false; await e.p.waitForFunction(s => { const c = document.querySelector(s).classList; return c.contains('off') && !c.contains('nc'); }, tile('56', 1), { timeout: 5000 });   // cb==sb limpa o nao-confirmado
    const antes = e.plc.estado.posts.length;
    await e.p.click(tile('56', 11)); assert.match(await e.p.textContent('#msg'), /desabilitada/); assert.strictEqual(e.plc.estado.posts.length, antes);
    e.plc.estado.semLeitura = true; await espera(e.p, '400', 1, 'unk', 9000);
    await e.p.click(tile('400', 1)); assert.match(await e.p.textContent('#msg'), /Sem leitura/); assert.strictEqual(e.plc.estado.posts.length, antes);
    e.plc.estado.semLeitura = false; await e.p.waitForFunction(() => !document.querySelector('.tile.unk'), null, { timeout: 6000 });
  } finally { await e.fecha(); }
}, { timeout: 40000 });

test('rota PLC: janela Chaves habilita/desabilita NO PLC (hab) e a linha so muda pela releitura; desabilitar chave ligada derruba CB e SB', async () => {
  const e = await monta('plc');
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.dis'));
    e.plc.estado.bc56.cb[1] = true; e.plc.estado.bc56.sb[1] = true; await espera(e.p, '56', 2, 'on');
    await e.p.click('#bChaves'); assert.strictEqual(await e.p.locator('#listaChaves .rw.dis').count(), 2);
    await e.p.click('#listaChaves .rw[data-i="1"]'); await espera(e.p, '56', 2, 'dis');
    assert.deepStrictEqual(e.plc.estado.posts[0], { banco: 'bc56', rota: 'habilitar', corpo: { indice: 2, habilitada: false } });
    assert.strictEqual(e.plc.estado.bc56.hab[1], false); assert.strictEqual(e.plc.estado.bc56.cb[1], false); assert.strictEqual(e.plc.estado.bc56.sb[1], false);
    await e.p.click('#listaChaves .rw[data-i="1"]'); await e.p.waitForFunction(() => !document.querySelector('.tile[data-b="56"][data-i="1"]').classList.contains('dis'), null, { timeout: 6000 });
    assert.strictEqual(e.plc.estado.bc56.hab[1], true);
    await e.p.click('#dlgChaves [data-fecha]');
  } finally { await e.fecha(); }
});

test('rota LOCAL (padrao): so animacao na tela, selo SIMULACAO, nenhuma chamada de rede; Liga Comando e janela Chaves funcionam na tela', async () => {
  const e = await monta('local');
  try {
    assert.match(await e.p.textContent('#selo'), /DEMO · SEM PLC/); assert.strictEqual(await e.p.locator('.tile.on').count(), 0);
    await e.p.click(tile('56', 1)); await espera(e.p, '56', 1, 'pend'); assert.ok(!(await cls(e.p, '56', 1)).includes('on'));
    await espera(e.p, '56', 1, 'on'); assert.ok(!(await cls(e.p, '56', 1)).includes('pend'));
    await e.p.dblclick(tile('400', 7)); await espera(e.p, '400', 7, 'on');
    await e.p.click(tile('56', 1)); await espera(e.p, '56', 1, 'off');
    assert.strictEqual(await e.p.locator('.bk .lc').first().isVisible(), true);
    await e.p.click('.bk:nth-child(2) .lc'); await espera(e.p, '400', 7, 'off'); await espera(e.p, '400', 7, 'blk');
    await e.p.click(tile('400', 7)); assert.match(await e.p.textContent('#msg'), /desligado/);
    await e.p.click('.bk:nth-child(2) .lc'); await e.p.click(tile('400', 7)); await espera(e.p, '400', 7, 'on');
    await e.p.click('#bChaves'); await e.p.click('#listaChaves .rw[data-i="2"]'); await e.p.click('#dlgChaves [data-fecha]');
    await espera(e.p, '56', 3, 'dis'); await e.p.reload(); await e.p.waitForSelector('.tile'); await espera(e.p, '56', 3, 'dis');
    await e.p.waitForTimeout(1500);
    assert.deepStrictEqual(e.api, [], 'a simulacao nao pode chamar a rede'); assert.deepStrictEqual(e.plc.estado.posts, []); assert.strictEqual(e.plc.estado.gets, 0);
    assert.deepStrictEqual(e.erros, []);
  } finally { await e.fecha(); }
});

test('rota dos sinais: botao unico: nasce em Demo, menu Demo / PLC 1500 / PLC 1200 (em breve, desabilitado); F5 volta para Demo', async () => {
  const e = await monta('local');
  try {
    assert.match(await e.p.textContent('#rotaBtn'), /^Demo/); await e.p.click('#rotaBtn'); assert.strictEqual(await e.p.locator('#rotaMenu button').count(), 3); assert.strictEqual(await e.p.locator('#rotaMenu button.soon').isDisabled(), true); assert.match(await e.p.textContent('#rotaMenu .soon'), /PLC 1200[\s\S]*em breve/); await e.p.keyboard.press('Escape');
    await e.p.click('#rotaBtn'); await e.p.click('#rotaTog [data-r="plc"]'); assert.match(await e.p.textContent('#selo'), /PLC 1500/);
    await e.p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'));
    assert.ok(e.api.some(x => x.startsWith('GET /api-teste/totem/bc56')));
    await e.p.click(tile('56', 2)); await espera(e.p, '56', 2, 'on'); assert.strictEqual(e.plc.estado.bc56.cb[1], true);
    await e.p.reload(); await e.p.waitForSelector('.tile'); assert.match(await e.p.textContent('#selo'), /DEMO · SEM PLC/); assert.match(await e.p.textContent('#rotaBtn'), /^Demo/);   // nao lembra: sempre nasce em Demo
    assert.ok(!/DB ?39/.test(await e.p.textContent('body')), 'sem texto de DB na tela');
    assert.strictEqual(await e.p.locator('.tile.on').count(), 0);
    assert.strictEqual(e.plc.estado.bc56.cb[1], true);                                  // a simulacao nao mexe no PLC
  } finally { await e.fecha(); }
});

test('arquivo aberto direto (file://): simulacao funciona; rota PLC vira pre-visualizacao com toque bloqueado', async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1024, height: 768 } }), erros = [], reqs = [];
    p.on('pageerror', e => erros.push(e.message)); p.on('request', r => { if (/^https?:/.test(r.url())) reqs.push(r.url()); });
    await p.goto('file://' + path.join(PUB, 'index.html')); await p.waitForSelector('.tile');
    assert.match(await p.textContent('#selo'), /DEMO · SEM PLC/);
    await p.click(tile('56', 1)); await espera(p, '56', 1, 'on');
    await p.click('#rotaBtn'); await p.click('#rotaTog [data-r="plc"]');
    assert.match(await p.textContent('#selo'), /PRÉ-VISUALIZAÇÃO/); assert.match(await p.textContent('#msg'), /8088/);   // avisa que e preciso abrir pelo servidor
    assert.ok((await p.locator('.tile.on').count()) >= 5 && (await p.locator('.tile.pend').count()) === 1 && (await p.locator('.tile.dis').count()) === 2);
    await p.click(tile('56', 8)); assert.match(await p.textContent('#msg'), /bloqueado/); assert.ok(!(await cls(p, '56', 8)).includes('on'));
    assert.deepStrictEqual(reqs, []); assert.deepStrictEqual(erros, []);
    await p.screenshot({ path: process.env.TOTEM_PNG3 || '/tmp/totem_preview.png' });
  } finally { await b.close(); }
});

test('MULTITOQUE: 3 e 4 dedos ao mesmo tempo acionam varias chaves (inclusive nos dois bancos); 1 dedo desliga', async () => {
  const plc = criaFake1500(), pp = await plc.escuta();
  const srv = criaServidor({ alvo: '', alvoTeste: 'http://127.0.0.1:' + pp, porta: 0, timeoutMs: 3000, log: () => { }, publico: pubRota('local') });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true }), p = await ctx.newPage();
  try {
    await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('.tile');
    const c = await ctx.newCDPSession(p);
    const centro = async (bk, i) => { const r = await p.locator(tile(bk, i + 1)).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const toca = async lista => {
      const pts = []; for (const [k, [bk, i]] of lista.entries()) pts.push(Object.assign(await centro(bk, i), { id: k }));
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts }); await new Promise(r => setTimeout(r, 80));
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const ligadas = bk => p.evaluate(b => [...document.querySelectorAll('.tile[data-b="' + b + '"]')].map((t, i) => (t.classList.contains('on') ? i + 1 : 0)).filter(Boolean), bk);
    await toca([['56', 0], ['56', 1], ['56', 2]]);
    await p.waitForFunction(() => document.querySelectorAll('.tile[data-b="56"].on').length === 3, null, { timeout: 4000 });
    assert.deepStrictEqual(await ligadas('56'), [1, 2, 3]);
    await toca([['56', 3], ['56', 5], ['400', 0], ['400', 1]]);
    await p.waitForFunction(() => document.querySelectorAll('.tile.on').length === 7, null, { timeout: 4000 });
    assert.deepStrictEqual(await ligadas('56'), [1, 2, 3, 4, 6]); assert.deepStrictEqual(await ligadas('400'), [1, 2]);
    await toca([['56', 0]]); await p.waitForFunction(() => document.querySelectorAll('.tile[data-b="56"].on').length === 4, null, { timeout: 4000 });
    assert.deepStrictEqual(await ligadas('56'), [2, 3, 4, 6]);
  } finally { await browser.close(); srv.closeAllConnections(); srv.close(); plc.fecha(); }
});

test('mouse: so o botao esquerdo aciona a chave; o direito nao faz nada nem abre menu; toque longo nao abre menu', async () => {
  const e = await monta('local');
  try {
    await e.p.click(tile('56', 1), { button: 'right' }); await e.p.waitForTimeout(900);
    assert.ok(!(await cls(e.p, '56', 1)).includes('on') && !(await cls(e.p, '56', 1)).includes('pend'), 'botao direito nao pode acionar');
    await e.p.click(tile('56', 1)); await espera(e.p, '56', 1, 'on');                                   // esquerdo aciona
    const prevenido = await e.p.evaluate(() => { const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.querySelector('.tile').dispatchEvent(ev); return ev.defaultPrevented; });
    assert.strictEqual(prevenido, true, 'o menu de contexto do navegador tem que ser bloqueado');
  } finally { await e.fecha(); }
});

test('leitura PARADA (resposta que nunca chega): a tela nao fica com a ultima imagem; vira "sem leitura" em poucos segundos, registra no log e se corrige sozinha quando a leitura volta', async () => {
  const e = await monta('plc');
  try {
    await e.p.waitForFunction(() => document.querySelector('.tile.off') && !document.querySelector('.tile.unk'));
    e.plc.estado.bc56.cb[4] = true; e.plc.estado.bc56.sb[4] = true; await espera(e.p, '56', 5, 'on');                         // chave 5 ligada e vista na tela
    await e.p.route('**/api-teste/totem/bc56', () => { /* nunca responde: leitura presa */ });
    e.plc.estado.bc56.cb[4] = false; e.plc.estado.bc56.sb[4] = false;                                                          // no PLC ela desligou (Desligar Banco)
    await espera(e.p, '56', 5, 'unk', 9000);                                                                                   // sem leitura nova, a tela NAO pode continuar dizendo "ligada"
    assert.match(await e.p.textContent(tile('56', 5)), /\?/);
    await e.p.waitForFunction(() => window.TOTEM.log.eventos().some(x => /SEM LEITURA do PLC/.test(x.acao)), null, { timeout: 4000 });
    await e.p.unroute('**/api-teste/totem/bc56');                                                                              // a leitura volta
    await e.p.waitForFunction(s => { const c = document.querySelector(s).classList; return c.contains('off') && !c.contains('unk'); }, tile('56', 5), { timeout: 12000 });
    await e.p.waitForFunction(() => window.TOTEM.log.eventos().some(x => /leitura do PLC voltou/.test(x.acao)), null, { timeout: 3000 });
  } finally { await e.fecha(); }
}, { timeout: 60000 });
