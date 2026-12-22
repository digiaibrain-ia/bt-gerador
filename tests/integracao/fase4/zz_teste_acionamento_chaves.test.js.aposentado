'use strict';
/* =====================================================================================================================
   medidor 1.10.236 — TESTE DE ACIONAMENTO DAS CHAVES (botao "Teste de chaves" do Patamar, modo DEMO + PLC) · 01/12/2026.
   PARA QUE SERVE (leigo): o botao liga e desliga chaves reais em grupos de varios tamanhos e mede quanto o fluxo/PLC/ET200 levam. Aqui ele roda contra o Node-RED real (chaves-56 v3.14) e um PLC simulado.
   O QUE ESTE TESTE PROVA:
     T1  fora do Demo + PLC o botao fica desabilitado e a janela nao deixa iniciar;
     T2  no Demo + PLC, com tamanhos 1 e 3 e modos lote e rajada (1 repeticao): 6 passos (individual + lote 3 + rajada 3, cada um ligar e desligar), todos com tempos medidos (comando, cb, ET200),
         o lote 3 confirma, o relatorio .md/.json/.csv traz os dados, a janela termina "Concluido" e TODAS as chaves do PLC terminam ABERTAS;
     T3  "Parar teste" no meio: termina "Interrompido" e todas as chaves terminam abertas;
     T4  banco fora de Auto (seletora): o banco e PULADO, nenhum comando de chave e enviado ao PLC;
     T5  (1.10.237) Node-RED SEM a rota /lote (fluxo v3.7, o do PC): o modo Lote e PULADO com aviso, nenhum passo 404 e sem gastar 15 s por passo;
     T6  (1.10.237) presets: Rapido (1, 2, 4, 8), Completo (7 tamanhos) e Personalizado (mostra as opcoes); a estimativa de tempo aparece;
     T8  (1.10.239) preset VALIDACAO com o fluxo v3.15 e UMA escrita perdida no lote: o fluxo reescreve (200), o relatorio conta a reescrita, a leitura diz APROVADO e o painel visual existe;
     T7  (1.10.237) escrita PERDIDA (o PLC simulado ignora UMA escrita do comando): o passo vira 504 + PERDIDO, guarda o diagnostico, repete a chave sozinho (aplicou) e a "Leitura rapida" diz isso.
   NAO PROVA: PLC/ET200 reais; os tempos aqui sao do simulador.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, sobe } = require('../ajudas.js');
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();

async function abre(fluxo = 'chaves-56-api-v3.14') {
  const h = await sobe({ fluxos: [fluxo, 'simulador-dse-demo-v7', 'registro-ensaio-db2100-api-v1.10'], env: ENV_TESTE, envAbas: { BT2_BANCADA: '1' }, servirHtml: true });
  const e = enderecos('56'); assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura');
  h.plc.escrever(e.comOk, true); h.plc.escrever(e.seletora, true); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
  const db = /DB(\d+)/.exec(e.hab(1))[1], bitR = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  for (let i = 1; i <= 13; i++) h.plc.escrever(bitR(464, i), true); h.plc.escrever('DB' + db + ',X470.0', true);
  // o "ET200 simulado": o retorno (ligada) segue o comando (cbLigar) com 150 ms de atraso
  const sbAddr = i => e.sb(i), cbAddr = i => e.cb(i); const timer = setInterval(() => { for (let i = 1; i <= 13; i++) { const c = h.plc.ler(cbAddr(i)); if (h.plc.ler(sbAddr(i)) !== c) setTimeout(() => h.plc.escrever(sbAddr(i), c), 150); } }, 100);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1536, height: 694 } }), erros = []; p.on('pageerror', x => erros.push(x.message)); p.on('dialog', d => { console.log('   DIALOG:', d.message().slice(0, 160).replace(/\n/g, ' ')); d.accept(); });
  await p.route('**/*', r => { const u = r.request().url(); if (/\/api\/gerador/.test(u)) return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); return u.startsWith(h.url) ? r.continue() : r.abort(); });   // sem DSE real (como a bancada no Demo + PLC): o Demo so liga com o DSE real fora do ar
  await p.goto(h.url + '/html/' + HTML); await p.waitForTimeout(4000);
  return { h, e, b, p, erros, parar: () => clearInterval(timer) };
}
const ativaDemoPlc = async p => {   // o mesmo caminho do operador: botao Demo, marca (1) Demo tradicional e depois "Usar o PLC real"
  await p.evaluate(() => document.getElementById('bDemo').click()); await p.waitForTimeout(800);
  await p.evaluate(() => { const c = document.getElementById('dmTradicional'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1500);
  assert.ok(await esperaAte(() => p.evaluate(() => plcAtivoAgora()), 20000, 300), 'o medidor nao confirmou o PLC no Demo (plcAtivoAgora)');   // o operador espera esta confirmacao antes de marcar "Usar o PLC real"
  await p.evaluate(() => { const c = document.getElementById('dmPlc'); c.disabled = false; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(2500);
  await p.evaluate(() => { const d = document.getElementById('dlgDemo'); if (d && d.open) d.close(); });
  assert.equal(await p.evaluate(() => srvChave()), 'demoPlc', 'nao entrou em Demo + PLC'); };
const config = (p, o) => p.evaluate(o => { const set = (nome, vals) => document.querySelectorAll('#dlgTesteChv input[name=' + nome + ']').forEach(c => { c.checked = vals.includes(c.value); });
  set('tcb', o.bancos); set('tct', o.tam); set('tcm', o.modos); document.getElementById('tcRep').value = o.rep; document.getElementById('tcHold').value = o.hold; document.getElementById('tcPausa').value = o.pausa; document.getElementById('tcDesac').checked = true;
  document.getElementById('tcDesac').dispatchEvent(new Event('change', { bubbles: true })); }, o);
const abertas = (h, e, n = 13) => Array.from({ length: n }, (_, i) => i + 1).filter(i => h.plc.ler(e.cb(i)) === true);
const fimTexto = p => p.evaluate(() => document.getElementById('tcStatus').textContent);

describe('Teste de acionamento das chaves (Node-RED real + PLC simulado)', () => {
  let S = null;
  after(async () => { if (S) { S.parar(); await S.b.close(); await S.h.para(); } });

  test('T1: fora do Demo + PLC o botao fica desabilitado e a janela nao deixa iniciar', async () => {
    S = await abre(); const { p } = S;
    assert.equal(await p.evaluate(() => document.getElementById('bTesteChv').disabled), true, 'botao deveria estar desabilitado no modo real');
    await p.evaluate(() => document.getElementById('dlgTesteChv').show()); await p.waitForTimeout(1300);
    assert.equal(await p.evaluate(() => document.getElementById('tcIni').disabled), true); assert.match(await fimTexto(p), /DEMO \+ PLC/);
  });

  test('T2: Demo + PLC, tamanhos 1 e 3, lote e rajada: 6 passos medidos, relatorios e tudo aberto no fim', async () => {
    const { p, h, e } = S; await ativaDemoPlc(p); h.plc.latencia.escritaMs = 100;
    assert.equal(await p.evaluate(() => document.getElementById('bTesteChv').disabled), false, 'botao habilitado no Demo + PLC');
    await p.evaluate(() => { const d = document.getElementById('dlgTesteChv'); if (!d.open) d.show(); }); await p.waitForTimeout(300);
    await config(p, { bancos: ['56'], tam: ['1', '3'], modos: ['lote', 'rajada'], rep: 1, hold: 300, pausa: 500 }); await p.waitForTimeout(1200);
    assert.equal(await p.evaluate(() => document.getElementById('tcIni').disabled), false, 'Iniciar habilitado: ' + await fimTexto(p));
    await p.evaluate(() => document.getElementById('tcIni').click());
    assert.ok(await esperaAte(async () => /Conclu/.test(await fimTexto(p)), 120000, 500), 'nao concluiu: ' + await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()), md = await p.evaluate(() => TESTE_CHAVES.md()), csv = await p.evaluate(() => TESTE_CHAVES.csv());
    assert.equal(d.passos.length, 6, 'passos: ' + d.passos.map(x => x.modo + x.tamanho + x.acao).join(',')); assert.equal(d.resultado, 'Concluído');
    for (const x of d.passos) { assert.equal(typeof x.msCmd, 'number', 'msCmd'); assert.ok(x.msCb != null || !x.ok, 'cb medido'); }
    const lote3 = d.passos.filter(x => x.modo === 'lote' && x.tamanho === 3); assert.equal(lote3.length, 2); assert.ok(lote3.every(x => x.ok), 'lote 3 confirmou: ' + JSON.stringify(lote3.map(x => [x.msCmd, x.msCb, x.msSb, x.ok])));
    assert.ok(d.passos.filter(x => x.modo === 'individual').length === 2 && d.passos.filter(x => x.modo === 'rajada').length === 2);
    assert.match(md, /\| Banco \| Modo \|/); assert.match(md, /lote/); assert.match(md, /rajada/); assert.equal(csv.split('\n').length, 7, 'csv: cabecalho + 6 passos');
    if (process.env.BT2_FOTO) await p.screenshot({ path: process.env.BT2_FOTO }); // so para conferir o visual (1536x694)
    assert.deepEqual(abertas(h, e), [], 'todas as chaves abertas no fim'); assert.equal(await p.evaluate(() => document.querySelectorAll('#tcTab tbody tr').length), 6); assert.ok(d.resumo.length >= 4);
    console.log('   T2: ' + d.passos.map(x => x.modo + x.tamanho + x.acao[0] + ':' + x.msCmd + '/' + x.msCb + '/' + x.msSb).join('  '));
    assert.deepEqual(S.erros, [], 'erro de JavaScript');
  });

  test('T3: "Parar teste" no meio: termina Interrompido e todas as chaves abertas', async () => {
    const { p, h, e } = S; h.plc.latencia.escritaMs = 100;
    await config(p, { bancos: ['56'], tam: ['1', '2', '3', '4', '5'], modos: ['lote', 'rajada'], rep: 2, hold: 800, pausa: 1500 }); await p.waitForTimeout(1200);
    await p.evaluate(() => document.getElementById('tcIni').click()); await p.waitForTimeout(5000);
    await p.evaluate(() => document.getElementById('tcPara').click());
    assert.ok(await esperaAte(async () => /Interrompido/.test(await fimTexto(p)), 60000, 500), 'nao interrompeu: ' + await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.ok(d.passos.length >= 1 && d.passos.length < 40, 'passos ' + d.passos.length); assert.deepEqual(abertas(h, e), [], 'todas abertas depois de parar');
  });

  test('T4: banco fora de Auto e PULADO e nenhum comando de chave e enviado', async () => {
    const { p, h, e } = S; h.plc.escrever(e.seletora, false); await p.waitForTimeout(2500); const n0 = h.plc.escritas.length;
    await config(p, { bancos: ['56'], tam: ['1'], modos: ['lote'], rep: 1, hold: 200, pausa: 200 }); await p.waitForTimeout(1200);
    await p.evaluate(() => document.getElementById('tcIni').click());
    assert.ok(await esperaAte(async () => /Conclu/.test(await fimTexto(p)), 40000, 300), 'nao concluiu');
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.equal(d.passos.length, 0); assert.equal(d.meta.pulados.length, 1); assert.match(d.meta.pulados[0].motivo, /Auto/);
    assert.equal(h.plc.escritas.length, n0, 'nenhuma escrita de chave'); h.plc.escrever(e.seletora, true);
  });

  test('T5: Node-RED SEM /lote (v3.7): o modo Lote e pulado com aviso e nenhum passo da 404', async () => {
    await S.b.close(); S.parar(); await S.h.para(); S = await abre('chaves-56-api-v3.7'); const { p, h } = S; await ativaDemoPlc(p); h.plc.latencia.escritaMs = 50;
    await p.evaluate(() => { const d = document.getElementById('dlgTesteChv'); if (!d.open) d.show(); }); await p.waitForTimeout(300);
    await config(p, { bancos: ['56'], tam: ['1', '3'], modos: ['lote', 'rajada'], rep: 1, hold: 300, pausa: 500 }); await p.waitForTimeout(1200);
    const t0 = Date.now(); await p.evaluate(() => document.getElementById('tcIni').click());
    assert.ok(await esperaAte(async () => /Conclu/.test(await fimTexto(p)), 120000, 500), 'nao concluiu: ' + await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.ok(d.meta.avisos.some(x => /\/lote/.test(x)), 'aviso de lote ausente: ' + JSON.stringify(d.meta.avisos));
    assert.equal(d.passos.filter(x => x.modo === 'lote').length, 0, 'nenhum passo de lote'); assert.equal(d.passos.length, 4, 'individual + rajada 3 (ligar e desligar)'); assert.ok(d.passos.every(x => !x.http['404']), 'nenhum 404 nos passos');
    assert.ok(Date.now() - t0 < 60000, 'nao deveria gastar 15 s por passo de lote'); assert.match(await p.evaluate(() => TESTE_CHAVES.md()), /NÃO testado/);
  });

  test('T6: presets Rapido / Completo / Personalizado e estimativa de tempo', async () => {
    const { p } = S; await p.evaluate(() => { const d = document.getElementById('dlgTesteChv'); if (!d.open) d.show(); });
    await p.evaluate(() => { const r = document.querySelector('#dlgTesteChv input[name=tcp][value=completo]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => document.querySelectorAll('#dlgTesteChv input[name=tct]:checked').length), 7); assert.equal(await p.evaluate(() => document.getElementById('tcDet').hidden), true);
    await p.evaluate(() => { const r = document.querySelector('#dlgTesteChv input[name=tcp][value=rapido]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#dlgTesteChv input[name=tct]:checked')].map(c => c.value)), ['1', '2', '4', '8']); assert.match(await p.evaluate(() => TESTE_CHAVES.plano()), /≈ \d+ min/);
    await p.evaluate(() => { const r = document.querySelector('#dlgTesteChv input[name=tcp][value=pers]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => document.getElementById('tcDet').hidden), false, 'Personalizado mostra as opcoes');
  });

  test('T7: escrita PERDIDA: 504 + PERDIDO, diagnostico, repeticao da chave e Leitura rapida', async () => {
    await S.b.close(); S.parar(); await S.h.para(); S = await abre('chaves-56-api-v3.7'); const { p, h, e } = S; await ativaDemoPlc(p); h.plc.latencia.escritaMs = 50;
    const orig = h.plc.escrever.bind(h.plc); let perde = 1; h.plc.escrever = (addr, v) => { if (perde > 0 && addr === e.cb(3) && v === true) { perde--; return; } return orig(addr, v); };   // o PLC "ignora" UMA escrita do comando da chave 3
    await p.evaluate(() => { const d = document.getElementById('dlgTesteChv'); if (!d.open) d.show(); }); await p.waitForTimeout(300);
    await config(p, { bancos: ['56'], tam: ['3'], modos: ['rajada'], rep: 1, hold: 300, pausa: 500 }); await p.waitForTimeout(1200);
    await p.evaluate(() => document.getElementById('tcIni').click());
    assert.ok(await esperaAte(async () => /Conclu/.test(await fimTexto(p)), 150000, 500), 'nao concluiu: ' + await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()), pf = d.passos.find(x => x.perdido); assert.ok(pf, 'nenhum passo marcado PERDIDO: ' + JSON.stringify(d.passos.map(x => [x.acao, x.http, x.faltaCb])));
    assert.deepEqual(pf.faltaCb, [3]); assert.equal(typeof pf.diag, 'object', 'diagnostico guardado'); assert.ok(pf.retentativa && pf.retentativa[0].chave === 3 && pf.retentativa[0].aplicou === true, 'repetiu a chave 3 e aplicou: ' + JSON.stringify(pf.retentativa));
    assert.ok(d.leitura.some(x => /PERDIDOS/.test(x) && /: 1\./.test(x)), 'leitura rapida: ' + JSON.stringify(d.leitura)); assert.deepEqual(abertas(h, e), [], 'tudo aberto no fim');
  });

  test('T8: Validacao + fluxo v3.15 + uma escrita perdida no lote: reescrita contada, APROVADO, painel visual e bancos sempre visiveis', async () => {
    await S.b.close(); S.parar(); await S.h.para(); S = await abre('chaves-56-api-v3.15'); const { p, h, e } = S; await ativaDemoPlc(p); h.plc.latencia.escritaMs = 50;
    const orig = h.plc.escrever.bind(h.plc); let perde = 1; h.plc.escrever = (addr, v) => { if (perde > 0 && addr === e.cb(3) && v === true) { perde--; return; } return orig(addr, v); };
    await p.evaluate(() => { const d = document.getElementById('dlgTesteChv'); if (!d.open) d.show(); }); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => document.getElementById('tcBancos').offsetParent !== null), true, 'bancos visiveis mesmo no preset Rapido');
    await p.evaluate(() => { const r = document.querySelector('#dlgTesteChv input[name=tcp][value=validacao]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#dlgTesteChv input[name=tct]:checked')].map(c => c.value)), ['1', '3', '8']); assert.equal(await p.evaluate(() => document.getElementById('tcRep').value), '10');
    await p.evaluate(() => { document.getElementById('tcRep').value = '1'; document.getElementById('tcPausa').value = '500'; document.getElementById('tcDesac').checked = true; document.getElementById('tcDesac').dispatchEvent(new Event('change', { bubbles: true })); });
    await p.evaluate(() => { document.querySelectorAll('#dlgTesteChv input[name=tcb]').forEach(c => { c.checked = c.value === '56'; }); }); await p.waitForTimeout(1200);
    assert.equal(await p.evaluate(() => TESTE_CHAVES.preset()), 'validacao'); await p.evaluate(() => document.getElementById('tcIni').click());
    let viu = false; const t0 = Date.now(); while (Date.now() - t0 < 150000 && !/Conclu/.test(await fimTexto(p))) { if (await p.evaluate(() => document.querySelectorAll('#tcVis .tck').length >= 13 && !!document.querySelector('#tcVis .tcno'))) viu = true; await p.waitForTimeout(400); }
    assert.ok(/Conclu/.test(await fimTexto(p)), 'nao concluiu: ' + await fimTexto(p)); assert.ok(viu, 'painel visual com as chaves e as 3 etapas');
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.equal(d.meta.preset, 'validacao'); assert.ok(d.passos.every(x => x.ok), 'todos ok: ' + JSON.stringify(d.passos.filter(x => !x.ok).map(x => [x.modo, x.acao, x.http])));
    assert.ok(d.passos.some(x => x.reescritas === 1), 'uma reescrita contada: ' + JSON.stringify(d.passos.map(x => x.reescritas)));
    assert.ok(d.leitura.some(x => /VALIDAÇÃO: APROVADO/.test(x)), JSON.stringify(d.leitura)); assert.ok(d.leitura.some(x => /Reescritas do fluxo: 1 de/.test(x)), JSON.stringify(d.leitura));
    assert.ok(await p.evaluate(() => /Reesc\./.test(document.querySelector('#tcTab thead').textContent)), 'coluna Reesc.'); assert.deepEqual(abertas(h, e), [], 'tudo aberto no fim');
    await p.screenshot({ path: process.env.BT2_FOTO_TESTE || '/tmp/tc_janela.png', clip: { x: 0, y: 0, width: 1100, height: 760 } });
  });
});
