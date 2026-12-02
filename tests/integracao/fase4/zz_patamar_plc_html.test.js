'use strict';
/* =====================================================================================================================
   FASE 2 / PAINEL "PATAMAR NO PLC" do medidor (1.10.240) contra o Node-RED real + PLC simulado com o modelo do fb106_patamarPlc + ET200 simulado.
   H1 botao habilitado em PLC real/Demo + PLC (so o Demo local o desabilita); painel mostra "desativado"; "PLC conduz o Patamar" so habilita depois de confirmar a carga DESACOPLADA;
   H2 Auto: escolher chaves (clique) e Enviar liga em grupos; as chaves ficam verdes e o painel mostra o kW e "ocioso";
   H3 Manual: Enviar nao liga; Aplicar liga; H4 chave desabilitada aparece riscada e e aberta na hora; H5 com o Patamar ativo, ligar chave pelo caminho antigo da 409 e o painel nao quebra;
   H6 falha de retorno: painel mostra FALHA e o botao Rearmar fecha a falha. NAO PROVA: o SCL nem o 1515 real.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { emulaPatamar } = require('../patamar_plc_emul.js');
const HTML = process.env.BT2_FASE4_HTML || require('../../versoes.js').medidorAtual();

describe('Painel Patamar no PLC (HTML + Node-RED real + PLC emulado)', () => {
  let h, e, em, b, p; const erros = [];
  after(async () => { if (em) em.para(); if (b) await b.close(); if (h) await h.para(); });
  const lig = () => { const r = []; for (let i = 1; i <= 13; i++) if (h.plc.ler(e.cb(i))) r.push(i); return r; };
  const txt = (sel) => p.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
  const cls = k => p.evaluate(k => document.querySelector('#ppChaves .ppk[data-k="' + k + '"]').className, k);
  const livre = () => esperaAte(() => p.evaluate(() => !document.getElementById('ppEnvia').disabled), 8000, 100);
  const ativaDemoPlc = async () => {
    await p.evaluate(() => document.getElementById('bDemo').click()); await p.waitForTimeout(800);
    await p.evaluate(() => { const c = document.getElementById('dmTradicional'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1500);
    assert.ok(await esperaAte(() => p.evaluate(() => plcAtivoAgora()), 20000, 300), 'plcAtivoAgora');
    await p.evaluate(() => { const c = document.getElementById('dmPlc'); c.disabled = false; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(2500);
    await p.evaluate(() => { const d = document.getElementById('dlgDemo'); if (d && d.open) d.close(); }); assert.equal(await p.evaluate(() => srvChave()), 'demoPlc');
  };

  test('H1: botao habilitado com PLC (real ou Demo + PLC); painel desativado; ativar exige confirmar a carga desacoplada', async () => {
    h = await sobe({ fluxos: ['chaves-56-api-v3.17', 'chaves-400-api-v3.16', 'patamar-plc-api-v0.1', 'simulador-dse-demo-v7', 'registro-ensaio-db2100-api-v1.10'], env: ENV_TESTE, envAbas: { BT2_BANCADA: '1' }, servirHtml: true });
    e = enderecos('56'); const e4 = enderecos('400');
    for (const [pe, db] of [[e, 3000], [e4, 3100]]) { h.plc.escrever(pe.comOk, true); h.plc.escrever(pe.seletora, true); h.plc.escrever(pe.cbBanco, true); h.plc.escrever('DB' + db + ',X470.0', true); for (let i = 1; i <= 13; i++) { h.plc.escrever(pe.hab(i), true); h.plc.escrever('DB' + db + ',X' + (464 + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8), true); } }
    em = emulaPatamar(h.plc, '56'); emulaPatamar(h.plc, '400');
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200 && (await get(h, '/api/chaves/400')).status === 200 && (await get(h, '/api/patamar/56')).status === 200 && (await get(h, '/api/patamar/400')).status === 200, 15000), 'fluxos sem leitura');
    b = await chromium.launch(); p = await b.newPage({ viewport: { width: 1536, height: 694 } }); p.on('pageerror', x => erros.push(x.message)); p.on('dialog', d => d.accept().catch(() => {}));
    await p.route('**/*', r => { const u = r.request().url(); if (/\/api\/gerador/.test(u)) return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); return u.startsWith(h.url) ? r.continue() : r.abort(); });
    await p.goto(h.url + '/html/' + HTML); await p.waitForTimeout(4000);
    await ativaDemoPlc(); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => document.getElementById('bPatPlc').disabled), false);
    await p.evaluate(() => document.getElementById('bPatPlc').click()); assert.ok(await esperaAte(async () => /desativado/.test(await txt('#ppEstado')), 8000, 200), 'estado: ' + await txt('#ppEstado'));
    assert.equal(await p.evaluate(() => document.getElementById('ppAtivo').disabled), true, 'ativar bloqueado ate confirmar');
    await p.evaluate(() => { const c = document.getElementById('ppConf'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); assert.equal(await p.evaluate(() => document.getElementById('ppAtivo').disabled), false);
  });

  test('H2: Auto: clicar chaves, Enviar e ativar liga em grupos; chaves verdes; painel "ocioso" com kW', async () => {
    await p.evaluate(() => { document.getElementById('ppEspaco').value = '300'; document.querySelector('input[name=ppModo][value=auto]').click(); }); await livre();
    await p.evaluate(() => { document.getElementById('ppParams').click(); }); await p.waitForTimeout(900);
    for (const k of [1, 2, 3, 4]) await p.evaluate(k => document.querySelector('#ppChaves .ppk[data-k="' + k + '"]').click(), k);
    assert.deepEqual(await p.evaluate(() => PATAMAR_PLC.selecaoLocal()), [1, 2, 3, 4]); assert.match(await cls(1), /sel/);
    await p.evaluate(() => { const c = document.getElementById('ppAtivo'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
    assert.ok(await esperaAte(async () => lig().length === 4, 10000, 100), 'ligou 4: ' + lig() + ' | msg: ' + await txt('#ppMsg') + ' | estado: ' + await txt('#ppEstado') + ' | sel: ' + JSON.stringify(await p.evaluate(() => [PATAMAR_PLC.estado(), PATAMAR_PLC.selecaoLocal()])));
    assert.ok(await esperaAte(async () => /ocioso/.test(await txt('#ppEstado')) && /sb/.test(await cls(4)), 8000, 200), 'estado: ' + await txt('#ppEstado') + ' / ' + await cls(4));
    assert.match(await txt('#ppKw'), /aplicado 20 kW/); assert.match(await cls(1), /plano/); assert.match(await cls(1), /sb/);
    if (process.env.BT2_FOTO_PAT) await p.screenshot({ path: process.env.BT2_FOTO_PAT });
  });

  test('H3: Manual: Enviar NAO liga; Aplicar liga', async () => {
    await p.evaluate(() => { document.querySelector('input[name=ppModo][value=manual]').click(); }); await livre();
    assert.ok(await esperaAte(async () => (await p.evaluate(() => PATAMAR_PLC.estado())).modo === 'manual', 5000, 100));
    for (const k of [5, 7]) await p.evaluate(k => document.querySelector('#ppChaves .ppk[data-k="' + k + '"]').click(), k);
    await p.evaluate(() => document.getElementById('ppEnvia').click()); await p.waitForTimeout(1500); assert.deepEqual(lig(), [1, 2, 3, 4], 'Manual nao liga sozinho');
    assert.ok(await esperaAte(async () => /aguarda Aplicar/.test(await txt('#ppEstado')), 5000, 200), await txt('#ppEstado'));
    await p.evaluate(() => document.getElementById('ppAplica').click()); assert.ok(await esperaAte(async () => lig().length === 6, 10000, 100), 'aplicou: ' + lig());
  });

  test('H4: chave desabilitada abre na hora e aparece riscada', async () => {
    h.plc.escrever(e.hab(2), false); assert.ok(await esperaAte(async () => !h.plc.ler(e.cb(2)), 2000, 20), 'abriu');
    assert.ok(await esperaAte(async () => /bloq/.test(await cls(2)), 5000, 200), await cls(2)); assert.deepEqual(lig(), [1, 3, 4, 5, 7]);
  });

  test('H5: com o Patamar ativo, ligar pelo caminho antigo da 409 (o painel continua)', async () => {
    const r = await post(h, '/api/chaves/56/ligar', { indice: 9, ligar: true }); assert.equal(r.status, 409); assert.equal(r.j.codigo, 'PATAMAR_NO_PLC'); await p.waitForTimeout(1200); assert.match(await txt('#ppEstado'), /ocioso|aguarda/);
  });

  test('H6: falha de retorno: painel mostra FALHA; Rearmar fecha a falha', async () => {
    h.plc.escrever(e.hab(2), true); await p.evaluate(() => document.querySelector('input[name=ppModo][value=auto]').click()); await livre(); em.et.semRetorno.add(9);
    for (const k of [9]) await p.evaluate(k => document.querySelector('#ppChaves .ppk[data-k="' + k + '"]').click(), k); await p.evaluate(() => document.getElementById('ppEnvia').click());
    assert.ok(await esperaAte(async () => /FALHA/.test(await txt('#ppEstado')), 15000, 200), 'FALHA: ' + await txt('#ppEstado')); assert.match(await txt('#ppMsg'), /Rearmar falha|FALHA/);
    em.et.semRetorno.clear(); await p.evaluate(() => document.getElementById('ppRearma').click()); assert.ok(await esperaAte(async () => !/FALHA/.test(await txt('#ppEstado')), 10000, 200), await txt('#ppEstado'));
    assert.deepEqual(erros, [], 'sem erro de JavaScript');
  });
});
