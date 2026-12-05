'use strict';
/* =====================================================================================================================
   medidor 1.10.242 - ENSAIO REDUZIDO do Teste de chaves (preset "Ensaio reduzido") · 03/12/2026. Node-RED real (chaves-56 v3.19) + PLC simulado; so BC56 (56 kW).
   PARA QUE SERVE (leigo): escolhe um modelo de gerador, liga as chaves nos patamares 30/50/100/107 % com poucos segundos cada e confere comutacao, degrau e kW.
   O QUE ESTE TESTE PROVA:
     E1  contas puras (planoReduzido): para modelos de 40 kW e 52 kW a 100 % o kW ligado fica dentro de +-2 kW do alvo em todos os patamares, nenhum sub-degrau passa do degrau (30 %) e 107 % nunca passa de 110 %;
     E2  a lista de modelos e a da Tabela de potencia filtrada pelos bancos marcados (107 % cabe em 56 kW) e ha um modelo marcado como pior caso;
     E3  Automatico: roda 4 patamares, 'REDUZIDO: APROVADO', retorno = plano em todos, tudo aberto no fim, sem erro de JavaScript;
     E4  Manual: o teste espera o botao "Aplicar patamar" (4 patamares + desligar tudo = 5 cliques) e so entao comanda;
     E5  Manual + Parar enquanto espera: termina Interrompido e tudo aberto;
     E6  banco fora de Auto: pulado, nenhuma escrita de chave.
   NAO PROVA: PLC/ET200 reais (tempos e perdas de escrita da bancada); o cálculo do degrau e PROVISORIO (30 %, BK-AUD-10).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, sobe } = require('../ajudas.js');
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();

async function abre(fluxo = 'chaves-56-api-v3.19') {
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


const abreDlg = async (p, o) => { await p.evaluate(() => { const d = document.getElementById('dlgTesteChv'); if (!d.open) d.show(); }); await p.waitForTimeout(300);
  await p.evaluate(o => { const r = document.querySelector('#dlgTesteChv input[name=tcp][value=red]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelectorAll('#dlgTesteChv input[name=tcb]').forEach(c => { c.checked = c.value === '56'; }); document.querySelector('#dlgTesteChv input[name=tcb][value="56"]').dispatchEvent(new Event('change', { bubbles: true }));
    const s = document.getElementById('tcModelo'); s.value = String(o.kw100); s.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#dlgTesteChv input[name=tcav][value=' + o.av + ']').checked = true; document.getElementById('tcRedSeg').value = o.seg; document.getElementById('tcDesac').checked = true;
    document.getElementById('tcDesac').dispatchEvent(new Event('change', { bubbles: true })); }, o); await p.waitForTimeout(1300); };

describe('Ensaio reduzido (Node-RED real + PLC simulado)', () => {
  let S = null;
  after(async () => { if (S) { S.parar(); await S.b.close(); await S.h.para(); } });

  test('E1: contas puras: erro <= 2 kW, degrau <= 30 % e teto 110 %', async () => {
    S = await abre(); const { p } = S;
    const r = await p.evaluate(() => { const it = BANCOS[0].chaves.map((kw, i) => ({ bid: '56', k: i + 1, kw })); return [40, 52].map(k => TESTE_CHAVES.planoReduzido({ kw100: k, pcts: [30, 50, 100, 107], itens: it, degPct: 30 }).map(p => ({ k, pct: p.pct, alvo: p.alvoKw, fin: p.kwFinal, err: p.erroKw, n: p.nChaves, subs: p.subs.map(s => s.kwAdd), exc: p.excede.length, deg: p.degKw }))); }).then(x => x.flat());
    for (const q of r) { assert.ok(Math.abs(q.err) <= 2, JSON.stringify(q)); assert.ok(q.fin <= q.k * 1.10 + 1e-9, 'teto ' + JSON.stringify(q)); for (const s of q.subs) assert.ok(s <= q.deg + 1e-9, 'degrau ' + JSON.stringify(q)); assert.equal(q.exc, 0); }
    const b = await p.evaluate(() => { const it = []; [BANCOS[0], BANCOS[1]].forEach(bc => bc.chaves.forEach((kw, i) => { if (!(bc.id === '56' && i === 5)) it.push({ bid: bc.id, k: i + 1, kw }); })); return TESTE_CHAVES.planoReduzido({ kw100: 378, pcts: [30, 50, 100, 107], itens: it, degPct: 30 }).map(q => ({ pct: q.pct, err: q.erroKw, n: q.nChaves })); });   // caso da bancada de 03/12: BC56 (sem a chave 6) + BC400, 378 kW: antes a 100 % dava +11 kW
    for (const q of b) assert.ok(Math.abs(q.err) <= 3, 'BC56+BC400 378 kW: ' + JSON.stringify(q));
    const pq = await p.evaluate(() => { const it = []; [BANCOS[0], BANCOS[1]].forEach(bc => bc.chaves.forEach((kw, i) => { if (!(bc.id === '56' && i === 5)) it.push({ bid: bc.id, k: i + 1, kw }); })); return TESTE_CHAVES.planoReduzido({ kw100: 9, pcts: [30, 50, 100, 107], itens: it, degPct: 30, tolKw: 3 }).map(q => ({ pct: q.pct, err: q.erroKw, igual: q.igual, desliga: q.desliga.length, n: q.nChaves })); });   // 1.10.245: modelo de 9 kW (teste de 03/12 pulou o patamar de 50 %)
    for (const q of pq) { assert.equal(q.igual, false, 'patamar igual ao anterior: ' + JSON.stringify(q)); assert.ok(Math.abs(q.err) <= 3, JSON.stringify(q)); } assert.ok(pq.some(q => q.desliga > 0), 'esperava troca de chaves');
    const sub = await p.evaluate(() => TESTE_CHAVES.melhorSubconjunto([{ kw: 5 }, { kw: 5 }, { kw: 4 }, { kw: 3 }], 9, 10).map(x => x.kw).sort()); assert.equal(sub.reduce((a, b) => a + b, 0), 9);
    console.log('   E1: ' + r.map(q => q.k + 'kW/' + q.pct + '%:' + q.n + 'ch ' + q.fin + 'kW').join('  '));
  });

  test('E2: lista de modelos filtrada pelos bancos e pior caso marcado', async () => {
    const { p } = S; await ativaDemoPlc(p); await abreDlg(p, { kw100: 40, av: 'A', seg: 1 });
    const o = await p.evaluate(() => [...document.querySelectorAll('#tcModelo option')].map(x => [x.value, x.textContent]));
    assert.ok(o.length >= 8, 'modelos ' + o.length); assert.ok(o.every(([v]) => +v * 1.07 <= 56.01), 'so os que cabem em 56 kW'); assert.ok(o.some(([, t]) => t.startsWith('⭐')), 'pior caso marcado');
    assert.ok(o.some(([v]) => v === '40'), '40 kW na lista'); await p.evaluate(() => document.getElementById('tcPior').click()); const v = await p.evaluate(() => document.getElementById('tcModelo').value); assert.ok(+v > 0);
    assert.match(await p.evaluate(() => document.getElementById('tcPrev').textContent), /pior caso/); await p.evaluate(() => { document.getElementById('tcModelo').value = '40'; document.getElementById('tcModelo').dispatchEvent(new Event('change', { bubbles: true })); });
  });

  test('E3: automatico: 4 patamares, APROVADO, tudo aberto no fim', async () => {
    const { p, h, e } = S; h.plc.latencia.escritaMs = 60; await abreDlg(p, { kw100: 40, av: 'A', seg: 1 });
    assert.equal(await p.evaluate(() => document.getElementById('tcIni').disabled), false, await fimTexto(p)); await p.evaluate(() => document.getElementById('tcIni').click());
    assert.ok(await esperaAte(async () => /Conclu|Interrompido|Erro/.test(await fimTexto(p)), 120000, 500), 'nao terminou: ' + await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.equal(d.resultado, 'Concluído', JSON.stringify(d.leitura)); assert.equal(d.meta.patamares.length, 4);
    for (const q of d.meta.patamares) { assert.equal(q.comutou, true, JSON.stringify(q)); assert.equal(q.ok, true, JSON.stringify(q)); }
    assert.ok(d.leitura.some(x => /REDUZIDO: APROVADO/.test(x)), JSON.stringify(d.leitura)); assert.ok(d.passos.some(x => x.patamar === 0 && x.acao === 'desligar'));
    assert.match(await p.evaluate(() => (document.querySelector('#tcVis .tcfimb.ok') || {}).textContent || ''), /TESTE CONCLUÍDO.*0 com falha.*REDUZIDO: APROVADO/, 'aviso grande de fim');   // 1.10.244
    assert.match(await p.evaluate(() => TESTE_CHAVES.md()), /ENSAIO REDUZIDO/); assert.deepEqual(abertas(h, e), [], 'tudo aberto'); assert.deepEqual(S.erros, [], 'erro de JavaScript');
    console.log('   E3: ' + d.meta.patamares.map(q => q.pct + '%:' + q.kwSb + '/' + q.alvoKw.toFixed(1)).join('  '));
  });

  test('E4: manual espera Aplicar patamar (4 patamares + desligar tudo)', async () => {
    const { p, h, e } = S; await abreDlg(p, { kw100: 40, av: 'M', seg: 1 }); const n0 = h.plc.escritas.length; await p.evaluate(() => document.getElementById('tcIni').click()); let cliques = 0;
    for (let i = 0; i < 5; i++) {
      assert.ok(await esperaAte(() => p.evaluate(() => !document.getElementById('tcAplica').hidden), 30000, 200), 'botao Aplicar nao apareceu (clique ' + (i + 1) + '): ' + await fimTexto(p));
      if (i === 0) { await p.waitForTimeout(1500); assert.equal(h.plc.escritas.slice(n0).filter(w => /cb|ligar/i.test(JSON.stringify(w)) && /true/.test(JSON.stringify(w))).length, 0, 'nada comandado antes do 1o Aplicar'); }
      await p.evaluate(() => document.getElementById('tcAplica').click()); cliques++; await p.waitForTimeout(300);
    }
    assert.ok(await esperaAte(async () => /Conclu|Interrompido|Erro/.test(await fimTexto(p)), 120000, 500), 'nao terminou: ' + await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.equal(d.resultado, 'Concluído', JSON.stringify(d.leitura)); assert.equal(cliques, 5); assert.deepEqual(abertas(h, e), []);
  });

  test('E5: manual + Parar enquanto espera: Interrompido e tudo aberto', async () => {
    const { p, h, e } = S; await abreDlg(p, { kw100: 40, av: 'M', seg: 1 }); await p.evaluate(() => document.getElementById('tcIni').click());
    assert.ok(await esperaAte(() => p.evaluate(() => !document.getElementById('tcAplica').hidden), 30000, 200), 'botao nao apareceu');
    await p.evaluate(() => document.getElementById('tcPara').click());
    assert.ok(await esperaAte(async () => /Interrompido/.test(await fimTexto(p)), 60000, 500), 'nao interrompeu: ' + await fimTexto(p)); assert.deepEqual(abertas(h, e), []); assert.equal(await p.evaluate(() => document.getElementById('tcAplica').hidden), true);
  });

  test('E7: modelo pequeno (9 kW): nenhum patamar pulado, com TROCA de chaves, APROVADO e tudo aberto', async () => {
    const { p, h, e } = S; h.plc.latencia.escritaMs = 60; await abreDlg(p, { kw100: 9, av: 'A', seg: 1 }); await p.evaluate(() => { document.getElementById('tcTolKw').value = '3'; document.getElementById('tcTolKw').dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('tcIni').click()); assert.ok(await esperaAte(() => p.evaluate(() => !!TESTE_CHAVES.dados().meta.fim), 120000, 300), await fimTexto(p));
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.equal(d.resultado, 'Concluído', JSON.stringify(d.leitura)); assert.equal(d.meta.patamares.length, 4);
    for (const q of d.meta.patamares) assert.equal(q.ok, true, JSON.stringify(q)); const pl = d.meta.reduzido.plano; assert.ok(pl.every(q => q.subDegraus.length > 0 || q.desliga.length > 0), 'patamar sem nenhuma comutacao: ' + JSON.stringify(pl.map(q => [q.pct, q.subDegraus.length, q.desliga.length])));
    assert.ok(d.passos.some(x => /troca/.test(x.modo) && x.acao === 'desligar'), 'passo de troca (desligar) nao apareceu'); assert.deepEqual(abertas(h, e), [], 'tudo aberto');
  });

  test('E6: banco fora de Auto: pulado e nenhuma escrita de chave', async () => {
    const { p, h, e } = S; h.plc.escrever(e.seletora, false); await p.waitForTimeout(2500); await abreDlg(p, { kw100: 40, av: 'A', seg: 1 }); const n0 = h.plc.escritas.length;
    await p.evaluate(() => document.getElementById('tcIni').click()); assert.ok(await esperaAte(() => p.evaluate(() => !!TESTE_CHAVES.dados().meta.fim), 60000, 300), await fimTexto(p));   // meta.fim so existe quando ESTE teste termina (o texto do status ainda e o do teste anterior)
    const d = await p.evaluate(() => TESTE_CHAVES.dados()); assert.equal(d.passos.length, 0); assert.ok(d.meta.pulados.length >= 1, 'banco pulado: ' + JSON.stringify(d.meta).slice(0, 400) + ' status=' + await fimTexto(p)); assert.equal(h.plc.escritas.slice(n0).filter(w => /true/.test(JSON.stringify(w))).length, 0);
  });
});
