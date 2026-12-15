/* Teste da tela do totem (Etapa 3) no tamanho do monitor touch 1024x768, servida pelo servidor real do totem. PLC/PC BT2 simulados (sem alvo).
   Rodar: node --test tests/integracao/totem/totem_tela.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert');
const { chromium } = require('playwright');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');

test('tela 1024x768: cronometro, etapas, dados do ensaio e tensao (so animacao)', async () => {
  const srv = criaServidor({ alvo: '', porta: 0, timeoutMs: 500, log: () => { } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const porta = srv.address().port;
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
    const erros = []; p.on('pageerror', e => erros.push(e.message));
    const posts = []; p.on('request', r => { if (r.method() === 'POST') posts.push(r.url()); });
    await p.clock.install();
    await p.goto('http://127.0.0.1:' + porta + '/');
    await p.waitForSelector('#st5');
    assert.strictEqual(await p.locator('.st').count(), 6);
    assert.strictEqual(await p.textContent('#etLbl'), 'Etapa 1 de 6 · aquecimento sem carga');
    assert.strictEqual(await p.textContent('#clkTot'), '/ 12:00');
    // sem rolagem: cabe em 1024x768
    const dim = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    assert.deepStrictEqual(dim, [1024, 768]);
    // cronometro: INICIAR corre, PAUSAR para, ZERAR volta
    await p.click('#bZer'); await p.click('#bIni'); await p.clock.runFor(1600);
    const t1 = await p.textContent('#clk'); assert.notStrictEqual(t1, '00:00');
    assert.strictEqual(await p.getAttribute('#lamp', 'class'), 'cont');
    await p.click('#bPau'); const t2 = await p.textContent('#clk'); await p.clock.runFor(1200);
    assert.strictEqual(await p.textContent('#clk'), t2);
    await p.click('#bZer'); assert.strictEqual(await p.textContent('#clk'), '00:00');
    // avanco de etapa SO por toque: relogio para no fim da etapa 1 (02:00) e espera
    await p.clock.runFor(130000);
    assert.strictEqual(await p.textContent('#clk'), '00:00');   // ainda zerado: nao iniciou
    await p.click('#bIni'); await p.clock.runFor(150000);
    assert.strictEqual(await p.textContent('#clk'), '02:00');
    assert.strictEqual(await p.textContent('#bIni'), 'PRÓXIMA ETAPA');
    assert.match(await p.textContent('#etLbl'), /Etapa 1 cumprida/);
    await p.clock.runFor(60000);
    assert.strictEqual(await p.textContent('#clk'), '02:00');   // nao avanca sozinho
    assert.strictEqual(await p.locator('#st0.cur').count(), 1);
    await p.click('#bIni');
    assert.match(await p.textContent('#etLbl'), /Etapa 2 de 6/);
    await p.clock.runFor(70000);
    assert.strictEqual(await p.textContent('#clk'), '03:00'); assert.strictEqual(await p.textContent('#bIni'), 'PRÓXIMA ETAPA');
    // tensao: um OU outro, lembrada, e NUNCA envia nada
    await p.click('#tens button[data-v="380"]'); await p.click('#tens button[data-v="220"]');
    assert.strictEqual(await p.locator('#tens button.on').count(), 1);
    assert.strictEqual(await p.textContent('#tens button.on'), '220 V');
    // dados do ensaio
    await p.click('#bDados'); await p.fill('input[name=ns]', 'ABC123'); await p.click('#frmDados button.pri');
    assert.match(await p.textContent('#resumoDados'), /NS ABC123/);
    await p.reload(); await p.waitForSelector('#st5');
    assert.match(await p.textContent('#resumoDados'), /NS ABC123/);
    assert.strictEqual(await p.textContent('#tens button.on'), '220 V');
    assert.deepStrictEqual(posts, [], 'a tela nao deve enviar POST');
    assert.deepStrictEqual(erros, []);
    await p.screenshot({ path: process.env.TOTEM_PNG || '/tmp/totem_tela.png' });
  } finally { await b.close(); srv.closeAllConnections(); srv.close(); }
});
