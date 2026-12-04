'use strict';
/* =====================================================================================================================
   DIAGNOSTICO DA PERDA DE ~7 % DO 1o ENVIO (kit de bancada) · 03/12/2026.
   PROVA (Node-RED real + PLC simulado): o instrumento de medida funciona. Ele mede o que se pede:
     D1 sem perda: 0 perdidas, 1 escrita por passo;
     D2 PLC que ignora 1 de cada 5 escritas: o resumo conta exatamente essas como "perdida" (6 de 30);
     D3 PLC que aplica a escrita com 600 ms de atraso (janela 1500): classe ok_tarde com tOk perto de 600, 0 perdidas;
     D4 escrita com erro explicito: classe erro_escrita (nao "perdida");
     D5 2a rodada enquanto roda: 409; CSV so depois do fim; CSV com o cabecalho e uma linha por escrita;
     D6 padroes mesmo_byte e bytes_diferentes escrevem nos bits certos; variante "separada" tambem mede;
     D8 PAGINA HTML (Chromium): abre em .../pagina, roda as 3 rodadas da aba scratch-unica pelo botao, mostra 3 linhas, baixa o .json com contexto e 3 rodadas;
     D7 estatico: os 4 fluxos tem ids proprios (podem coexistir), sem fio solto.
   NAO PROVA: a causa da perda no PLC real. So entrega o instrumento; o roteiro esta em docs/bt2/ensaio/diag_perda_bit_roteiro_v0.9.md.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, esperaAte, get, post, sobe } = require('../ajudas.js');
const { chromium } = require('playwright');
const { caminhoFluxo } = require('../../versoes.js');
const NOMES = ['diag-perda-bit-scratch-unica-v0.9', 'diag-perda-bit-scratch-separada-v0.9', 'diag-perda-bit-real-unica-v0.9', 'diag-perda-bit-real-separada-v0.9'];
const U = (n, s) => '/api/diag/perda-bit/' + n.replace('diag-perda-bit-', '').replace('-v0.9', '') + '/' + s;

describe('diagnostico perda de bit', () => {
  let h;
  const sobeFluxo = async nome => { if (h) await h.para(); h = await sobe({ fluxos: [nome], env: ENV_TESTE }); await new Promise(r => setTimeout(r, 800)); };
  const roda = async (nome, corpo) => { const r = await post(h, U(nome, 'iniciar'), corpo); assert.equal(r.status, 202, r.t); assert.ok(await esperaAte(async () => (await get(h, U(nome, 'status'))).j.rodando === false, 60000, 300), 'nao terminou'); return (await get(h, U(nome, 'status'))).j; };
  after(async () => { if (h) await h.para(); });
  const N = NOMES[0];
  test('D1 sem perda: 0 perdidas', async () => {
    await sobeFluxo(N); const j = await roda(N, { n: 10, intervaloMs: 400, jitterMs: 0, janelaMs: 300 });
    assert.equal(j.resumo.total.n, 10); assert.equal(j.resumo.total.perdida, 0); assert.equal(j.resumo.total.voltou, 0); assert.equal(j.resumo.taxaPerdidaPct, 0);
    assert.equal(h.plc.trace.filter(x => /X0\.0$/.test(x.addr) && x.ok).length >= 10, true);
  });
  test('D2 PLC ignora 1 de cada 5 escritas: conta 6 de 30 como perdida', async () => {
    await sobeFluxo(N); let k = 0; const orig = h.plc.escrever.bind(h.plc);
    h.plc.escrever = (a, v) => { if (/DB3999,X0\.0$/.test(a)) { const i = k++; if (i >= 1 && (i - 1) % 5 === 2) return; } return orig(a, v); };   // 1a escrita = zera (fase 0); depois i=0..29
    const j = await roda(N, { n: 30, intervaloMs: 400, jitterMs: 0, janelaMs: 300 });
    assert.equal(j.resumo.total.perdida, 6, JSON.stringify(j.resumo.total)); assert.equal(j.resumo.taxaPerdidaPct, 20);
  });
  test('D3 escrita aplicada com 600 ms de atraso: ok_tarde, nao perdida', async () => {
    await sobeFluxo(N); h.plc.latencia.escritaMs = 600;
    const j = await roda(N, { n: 6, intervaloMs: 1500, jitterMs: 0, janelaMs: 1500 });
    assert.equal(j.resumo.total.perdida, 0, JSON.stringify(j.resumo.total)); assert.equal(j.resumo.total.ok_tarde, 6);
    assert.ok(j.resumo.tOkMs.p50 >= 550 && j.resumo.tOkMs.p50 <= 1100, 'p50 ' + j.resumo.tOkMs.p50);
  });
  test('D4 erro explicito de escrita: classe erro_escrita', async () => {
    await sobeFluxo(N); const orig = h.plc.escreverDoFluxo.bind(h.plc); let k = 0;
    h.plc.escreverDoFluxo = (a, v) => (k++ === 3 ? Promise.reject(new Error('timeout simulado')) : orig(a, v));
    const j = await roda(N, { n: 6, intervaloMs: 400, jitterMs: 0, janelaMs: 300 }); assert.equal(j.resumo.total.erro_escrita, 1, JSON.stringify(j.resumo.total));
  });
  test('D5 409 com rodada ativa; CSV depois do fim', async () => {
    await sobeFluxo(N); assert.equal((await post(h, U(N, 'iniciar'), { n: 5, intervaloMs: 600, jitterMs: 0, janelaMs: 300 })).status, 202);
    assert.equal((await post(h, U(N, 'iniciar'), {})).status, 409); assert.equal((await get(h, U(N, 'csv'))).status, 409);
    assert.ok(await esperaAte(async () => (await get(h, U(N, 'status'))).j.rodando === false, 30000, 300));
    const e = await get(h, U(N, 'csv?tipo=escritas')), l = (await get(h, U(N, 'csv?tipo=leituras'))).t.trim().split('\n');
    const le = e.t.trim().split('\n'); assert.equal(le.length, 6); assert.match(le[0], /^i,nome,byte,bit,alvo,tMs,iso,classe,tOkMs/); assert.ok(l.length > 5 && l[0].split(',').length === 2 + 32);
  });
  test('D6 padroes mesmo_byte / bytes_diferentes e variante separada', async () => {
    await sobeFluxo(N); const j = await roda(N, { n: 16, padrao: 'mesmo_byte', byte: 2, intervaloMs: 300, jitterMs: 0, janelaMs: 300 });
    assert.deepEqual(Object.keys(j.resumo.porBit).sort(), ['b2_0', 'b2_1', 'b2_2', 'b2_3', 'b2_4', 'b2_5', 'b2_6', 'b2_7']); assert.equal(j.resumo.total.perdida, 0);
    const S = NOMES[1]; await sobeFluxo(S); const j2 = await roda(S, { n: 8, padrao: 'bytes_diferentes', bit: 3, intervaloMs: 300, jitterMs: 0, janelaMs: 300 });
    assert.deepEqual(Object.keys(j2.resumo.porBit).sort(), ['b0_3', 'b1_3', 'b2_3', 'b3_3']); assert.equal(j2.resumo.total.perdida, 0); assert.equal(j2.conexao, 'separada');
  });
  test('D8 pagina HTML: botao Iniciar roda as 3 rodadas e baixa o arquivo', async () => {
    await sobeFluxo(N); const b = await chromium.launch(), pg = await (await b.newContext({ acceptDownloads: true })).newPage(); const erros = []; pg.on('pageerror', e => erros.push(String(e)));
    try {
      await pg.goto(h.url + U(N, 'pagina')); assert.equal(await pg.textContent('#var'), 'scratch-unica'); assert.equal(await pg.locator('#cReal').isHidden(), true);
      await pg.click('summary'); await pg.fill('#p_n', '10'); await pg.fill('#p_int', '400'); await pg.fill('#p_jit', '0'); await pg.fill('#p_jan', '300'); await pg.fill('#x_ob1', '8 ms'); await pg.selectOption('#x_rede', 'direto');
      await pg.click('#bIni'); await pg.waitForSelector('#fim:not([hidden])', { timeout: 90000 });
      assert.match(await pg.textContent('#fim'), /Fim desta aba/); assert.equal(await pg.locator('#tab tbody tr').count(), 3, await pg.textContent('#fim'));
      const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('#bTudo')]); const j = JSON.parse(fs.readFileSync(await d.path(), 'utf8'));
      assert.equal(j.rodadas.length, 3); assert.equal(j.contexto.ob1, '8 ms'); assert.equal(j.contexto.rede, 'direto');
      assert.deepEqual(j.rodadas.map(r => r.rotulo), ['scratch_unica', 'scratch_unica_mesmobyte', 'scratch_unica_bytesdif']); assert.ok(j.rodadas.every(r => r.resumo.total.perdida === 0 && r.escritas.split('\n')[0].startsWith('i,nome') && r.leituras.length > 50));
      assert.deepEqual(erros, []);
      await sobeFluxo(NOMES[2]); await pg.goto(h.url + U(NOMES[2], 'pagina')); assert.equal(await pg.locator('#cReal').isHidden(), false);   // REAL pede as confirmacoes
      let alerta = ''; pg.once('dialog', x => { alerta = x.message(); x.dismiss(); }); await pg.click('#bIni'); assert.match(alerta, /confirma/i);
    } finally { await b.close(); }
  });
  test('D9 trace ao vivo: perdas aparecem no grafico e nos contadores; repeticao da rodada guardada', async () => {
    await sobeFluxo(N); let k = 0; const orig = h.plc.escrever.bind(h.plc);
    h.plc.escrever = (a, v) => { if (/DB3999,X0\.0$/.test(a)) { const i = k++; if (i >= 1 && (i - 1) % 4 === 1) return; } return orig(a, v); };   // perde 1 em cada 4
    const b = await chromium.launch(), pg = await (await b.newContext({ viewport: { width: 1000, height: 1100 } })).newPage(); const erros = []; pg.on('pageerror', e => erros.push(String(e)));
    try {
      await pg.goto(h.url + U(N, 'pagina')); await pg.click('summary'); await pg.fill('#p_n', '12'); await pg.fill('#p_int', '1200'); await pg.fill('#p_jit', '0'); await pg.fill('#p_jan', '900'); await pg.selectOption('#trJan', '10');
      await pg.click('#bIni'); await pg.waitForFunction(() => +document.getElementById('tFeitas').textContent.split(' ')[0] >= 6, null, { timeout: 30000 });
      if (process.env.DIAG_PRINT) await pg.screenshot({ path: process.env.DIAG_PRINT + '_vivo.png', fullPage: true });
      await pg.waitForSelector('#fim:not([hidden])', { timeout: 90000 }); await pg.waitForTimeout(1200);
      const px = await pg.evaluate(() => { const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; }); assert.ok(px > 500, 'canvas em branco');
      await pg.click('#tab tbody tr >> text=trace'); await pg.waitForSelector('#rpBox:not([hidden])');
      await pg.waitForTimeout(700); assert.equal(await pg.textContent('#tPerd'), '3', 'perdidas na repeticao da 1a rodada: ' + await pg.textContent('#tPerd'));   // 12 escritas, 1 de cada 4 perdida
      assert.match(await pg.textContent('#trMod'), /REPETI/);
      const hs = await pg.evaluate(() => [...document.querySelectorAll('#hist > div')].map(d => { const bx = d.querySelector('b').getBoundingClientRect(), i = d.querySelector('i').getBoundingClientRect(), sp = d.querySelector('span').getBoundingClientRect(); return { dentro: i.top >= bx.top - 1 && i.bottom <= bx.bottom + 1, texto_abaixo: sp.top >= bx.bottom - 1 }; }));
      assert.ok(hs.length === 8 && hs.every(x => x.dentro && x.texto_abaixo), 'histograma: barra fora da caixa ou texto sobre a barra ' + JSON.stringify(hs));
      if (process.env.DIAG_PRINT) await pg.screenshot({ path: process.env.DIAG_PRINT + '_replay.png', fullPage: true });
      assert.deepEqual(erros, []);
    } finally { await b.close(); }
  });
  test('D10 arquivo unico "todas": so a 1a aba responde; as outras estao desativadas', async () => {
    await sobeFluxo('diag-perda-bit-todas-v0.9');
    assert.equal((await get(h, '/api/diag/perda-bit/scratch-unica/pagina')).status, 200); assert.equal((await get(h, '/api/diag/perda-bit/scratch-separada/pagina')).status, 404); assert.equal((await get(h, '/api/diag/perda-bit/real-unica/status')).status, 404);
    const r = await roda('diag-perda-bit-scratch-unica-v0.9', { n: 6, intervaloMs: 400, jitterMs: 0, janelaMs: 300 }); assert.equal(r.resumo.total.perdida, 0);
  });
  test('D11 modo automatico: a pagina desativa a aba e ativa a proxima ate a ultima (6 rodadas)', async () => {
    if (h) await h.para(); h = await sobe({ fluxos: ['diag-perda-bit-todas-v0.9'], env: ENV_TESTE, admin: true }); await new Promise(r => setTimeout(r, 800));
    const b = await chromium.launch(), pg = await (await b.newContext()).newPage(); const erros = []; pg.on('pageerror', e => erros.push(String(e)));
    try {
      await pg.goto(h.url + U('diag-perda-bit-scratch-unica-v0.9', 'pagina')); await pg.click('summary'); await pg.fill('#p_n', '10'); await pg.fill('#p_int', '400'); await pg.fill('#p_jit', '0'); await pg.fill('#p_jan', '300');
      await pg.check('#auto'); assert.equal(await pg.locator('#cReal').isHidden(), false); for (const c of await pg.locator('.ck').all()) await c.check();
      await pg.click('#bIni'); await pg.waitForURL(/real-separada\/pagina/, { timeout: 150000 });
      await pg.waitForFunction(() => /Fim da última aba/.test(document.getElementById('fim').textContent), null, { timeout: 60000 });
      const est = await pg.evaluate(async () => { const o = {}; for (const id of ['dpb_su_tab', 'dpb_ss_tab', 'dpb_ru_tab', 'dpb_rs_tab']) o[id] = !!(await (await fetch('/flow/' + id)).json()).disabled; return { o, n: JSON.parse(localStorage.getItem('bt2diag_v1')).rodadas.map(r => r.rotulo) }; });
      assert.deepEqual(est.o, { dpb_su_tab: true, dpb_ss_tab: true, dpb_ru_tab: true, dpb_rs_tab: false });
      assert.deepEqual(est.n, ['scratch_unica', 'scratch_unica_mesmobyte', 'scratch_unica_bytesdif', 'scratch_separada', 'real_unica', 'real_separada']);
      assert.deepEqual(erros, []);
    } finally { await b.close(); }
  });
  test('D12 sem API de administracao: cai no passo manual com a mensagem', async () => {
    await sobeFluxo('diag-perda-bit-todas-v0.9'); const b = await chromium.launch(), pg = await (await b.newContext()).newPage();
    try {
      await pg.goto(h.url + U('diag-perda-bit-scratch-unica-v0.9', 'pagina')); await pg.click('summary'); await pg.fill('#p_n', '10'); await pg.fill('#p_int', '400'); await pg.fill('#p_jit', '0'); await pg.fill('#p_jan', '300');
      await pg.check('#auto'); for (const c of await pg.locator('.ck').all()) await c.check();
      await pg.click('#bIni'); await pg.waitForFunction(() => /Não consegui trocar sozinho/.test(document.getElementById('fim').textContent), null, { timeout: 90000 });
      assert.match(await pg.textContent('#fim'), /desative esta aba/);
    } finally { await b.close(); }
  });
  test('D13 aba REAL: confere o contator (Ligada, bytes 2-3) alem do bit; sem retorno vira falha', async () => {
    const RU = 'diag-perda-bit-real-unica-v0.9'; await sobeFluxo(RU);
    const espelha = setInterval(() => { for (let i = 0; i < 16; i++) { const [by, bi] = [Math.floor(i / 8), i % 8]; h.plc.escrever('DB3000,X' + (by + 2) + '.' + bi, h.plc.ler('DB3000,X' + by + '.' + bi)); } }, 100);
    try {
      const j = await roda(RU, { n: 8, intervaloMs: 600, jitterMs: 0, janelaMs: 900 }); assert.equal(j.resumo.contator.ok, 8, JSON.stringify(j.resumo.contator)); assert.equal(j.resumo.contator.falha, 0); assert.ok(j.resumo.contator.p50 >= 0 && j.resumo.contator.p50 < 400, 'p50 ' + j.resumo.contator.p50);
      assert.match((await get(h, U(RU, 'csv?tipo=escritas'))).t.split('\n')[0], /,sbMs$/);
    } finally { clearInterval(espelha); }
    const j2 = await roda(RU, { n: 6, intervaloMs: 600, jitterMs: 0, janelaMs: 900 });   // agora ninguem espelha: o contator nao acompanha
    assert.ok(j2.resumo.contator.falha >= 3 && j2.resumo.contator.ok <= 3, JSON.stringify(j2.resumo.contator));   // contator parado: so coincide com os comandos de mesmo valor
    assert.deepEqual(Object.keys((await get(h, U(RU, 'status'))).j.resumo.porBit).every(k => /^b[01]_/.test(k)), true);   // so escreve nos bytes 0-1 (CbLigar)
  });
  test('D7 estatico: ids proprios por fluxo e sem fio solto', () => {
    const todos = new Set();
    for (const n of NOMES) {
      const f = JSON.parse(fs.readFileSync(caminhoFluxo(n), 'utf8')), ids = new Set(f.map(x => x.id));
      for (const x of f) { assert.ok(!todos.has(x.id), 'id repetido entre fluxos: ' + x.id); todos.add(x.id); for (const ws of (x.wires || [])) for (const w of ws) assert.ok(ids.has(w), x.id + ' -> ' + w); }
      assert.ok(!JSON.stringify(f).includes('192.168'), 'IP no fluxo');
    }
  });
});
