'use strict';
/* =====================================================================================================================
   FASE 2 / API DO PATAMAR CONDUZIDO PELO PLC (fluxo patamar-plc-api v0.1 + guarda 409 nos fluxos de chaves v3.17/v3.16) · 02/12/2026.
   Node-RED 5 real + PLC simulado com o MODELO do fb108_patamarPlc (tests/fb/patamar_plc.js) e um ET200 simulado.
   B1 GET com o Patamar desativado (padrao); B2 Auto: pedido unico liga em GRUPOS e o GET mostra plano/aplicada/confirmada; B3 Manual: so executa no Aplicar (eco respAplicarId);
   B4 guarda: com Patamar ativo /ligar e /lote-ligar dao 409 PATAMAR_NO_PLC e desligar continua 200; B5 desabilitar abre na hora e aparece em bloqueada;
   B6 validacoes (400/404/409); B7 escrita perdida no pedido: reescrita idempotente (200, reescritas=1); B8 falha de retorno: estado falha e rearma; B9 BC400 usa o DB3108.
   NAO PROVA: o SCL compilado nem o 1515 real. =================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { emulaPatamar } = require('../patamar_plc_emul.js');
const CH = 'chaves-56-api-v3.18', PAT = 'patamar-plc-api-v0.2';

const fs = require('fs'); const { caminhoFluxo } = require('../../versoes.js');
describe('Guarda 409: estatico', () => {
  for (const [antes, depois] of [['chaves-56-api-v3.16', 'chaves-56-api-v3.17'], ['chaves-400-api-v3.15', 'chaves-400-api-v3.16'], ['chaves-550-api-v1.16', 'chaves-550-api-v1.17'], ['chaves-595-api-v1.16', 'chaves-595-api-v1.17']])
    test('G1: ' + depois + ' so difere de ' + antes + ' na aba e nos nos valida ligar / valida lote', () => {
      const a = JSON.parse(fs.readFileSync(caminhoFluxo(antes), 'utf8')), d = JSON.parse(fs.readFileSync(caminhoFluxo(depois), 'utf8')), po = Object.fromEntries(a.map(n => [n.id, n]));
      assert.deepEqual(d.map(n => n.id).sort(), a.map(n => n.id).sort()); assert.deepEqual(d.filter(n => JSON.stringify(n) !== JSON.stringify(po[n.id])).map(n => n.type === 'tab' ? 'tab' : n.name).sort(), ['tab', 'valida ligar', 'valida lote']);
      assert.ok(d.find(n => n.name === 'valida ligar').func.includes('PATAMAR_NO_PLC') && d.find(n => n.name === 'valida lote').func.includes('PATAMAR_NO_PLC'));
    });
});

describe('API do Patamar (BC56 e BC400)', () => {
  let h, e, em, em4;
  const prepara = async ({ opts, envAbas } = {}) => {
    if (em) em.para(); if (em4) em4.para(); if (h) await h.para();
    h = await sobe({ fluxos: [CH, 'chaves-400-api-v3.16', PAT], env: ENV_TESTE, envAbas });
    e = enderecos('56'); const e4 = enderecos('400');
    for (const [pe, x] of [[e, 56], [e4, 400]]) { h.plc.escrever(pe.cbBanco, true); h.plc.escrever(pe.seletora, true); h.plc.escrever(pe.comOk, true); h.plc.escrever('DB' + (x === 56 ? 3000 : 3100) + ',X470.0', true);   // RespEcoOk (o PLC do banco responde)
     for (let i = 1; i <= 13; i++) { h.plc.escrever(pe.hab(i), true); h.plc.escrever('DB' + (x === 56 ? 3000 : 3100) + ',X' + (464 + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8), true); } }   // HabResp (o PLC do banco confirmou a habilitacao)
    em = emulaPatamar(h.plc, '56', opts); em4 = emulaPatamar(h.plc, '400', opts);
    assert.ok(await esperaAte(async () => (await get(h, '/api/patamar/56')).status === 200 && (await get(h, '/api/patamar/400')).status === 200 && (await get(h, '/api/chaves/56')).status === 200, 12000), 'sem leitura do Patamar/chaves');
    await new Promise(r => setTimeout(r, 600));
  };
  const ped = (b, banco = '56') => post(h, '/api/patamar/' + banco + '/pedido', b);
  const lig = banco => { const pe = enderecos(banco), r = []; for (let i = 1; i <= 13; i++) if (h.plc.ler(pe.cb(i))) r.push(i); return r; };
  after(async () => { if (em) em.para(); if (em4) em4.para(); if (h) await h.para(); });

  test('B1: GET com o Patamar desativado (padrao): ativo=false, estado desativado, nada ligado', async () => {
    await prepara(); const r = await get(h, '/api/patamar/56'); assert.equal(r.status, 200, r.t); assert.equal(r.j.ativo, false); assert.equal(r.j.estadoTxt, 'desativado'); assert.equal(r.j.modo, 'manual'); assert.deepEqual(r.j.params, { grupo: 3, espacoMs: 1000, confMs: 3000, histMs: 2000, kwPassoMax: 0, kwTotalMax: 0 }); assert.deepEqual(lig('56'), []);
  });

  test('B2: Auto: UM pedido liga em grupos de 3 e o GET mostra plano = aplicada = confirmada', async () => {
    await prepara(); const seq = []; let rodando = true; (async () => { while (rodando) { const l = lig('56').length; if (seq[seq.length - 1] !== l) seq.push(l); await new Promise(r => setTimeout(r, 15)); } })();
    const r = await ped({ modo: 'auto', selecao: [1, 2, 3, 4, 5], espacoMs: 600, ativo: true }); assert.equal(r.status, 200, r.t); assert.equal(r.j.ok, true);
    assert.ok(await esperaAte(async () => lig('56').length === 5, 8000, 20), 'nao chegou a 5 chaves'); await new Promise(r => setTimeout(r, 80)); rodando = false; assert.deepEqual(seq, [0, 3, 5], 'primeiro grupo de 3, depois as 2 restantes: ' + JSON.stringify(seq));
    assert.ok(await esperaAte(async () => { const g = await get(h, '/api/patamar/56'); return g.j.estadoTxt === 'ocioso' && g.j.confirmada.length === 5; }, 5000, 100));
    const g = await get(h, '/api/patamar/56'); assert.deepEqual(g.j.plano, [1, 2, 3, 4, 5]); assert.deepEqual(g.j.aplicada, [1, 2, 3, 4, 5]); assert.deepEqual(g.j.confirmada, [1, 2, 3, 4, 5]); assert.deepEqual(g.j.pendente, []); assert.equal(g.j.kw.aplicado, 25); assert.equal(g.j.modo, 'auto'); assert.ok(g.j.vida > 0);
  });

  test('B3: Manual: a selecao NAO executa; Aplicar executa e o PLC devolve o eco', async () => {
    await prepara(); assert.equal((await ped({ modo: 'manual', selecao: [1, 2], ativo: true })).status, 200); await new Promise(r => setTimeout(r, 500));
    let g = await get(h, '/api/patamar/56'); assert.equal(g.j.estadoTxt, 'aguarda-aplicar'); assert.deepEqual(g.j.pendente, [1, 2]); assert.deepEqual(lig('56'), []); assert.equal(g.j.kw.diferenca, 10);
    const a = await post(h, '/api/patamar/56/aplicar', {}); assert.equal(a.status, 200, a.t); assert.equal(a.j.respAplicarId, g.j.aplicarId + 1);
    assert.ok(await esperaAte(async () => lig('56').length === 2, 5000, 50)); g = await get(h, '/api/patamar/56'); assert.equal(g.j.respAplicarId, g.j.aplicarId);
  });

  test('B4: com o Patamar ATIVO, /ligar e /lote-ligar dao 409 PATAMAR_NO_PLC; desligar continua 200', async () => {
    await prepara(); assert.equal((await ped({ modo: 'manual', selecao: [], ativo: true })).status, 200); await new Promise(r => setTimeout(r, 800));
    const l1 = await post(h, '/api/chaves/56/ligar', { indice: 1, ligar: true }); assert.equal(l1.status, 409, l1.t); assert.equal(l1.j.codigo, 'PATAMAR_NO_PLC');
    const l2 = await post(h, '/api/chaves/56/lote', { ligar: [1, 2] }); assert.equal(l2.status, 409, l2.t); assert.equal(l2.j.codigo, 'PATAMAR_NO_PLC');
    const d1 = await post(h, '/api/chaves/56/ligar', { indice: 1, ligar: false }); assert.equal(d1.status, 200, d1.t); const d2 = await post(h, '/api/chaves/56/lote', { desligar: [1, 2] }); assert.equal(d2.status, 200, d2.t);
    assert.equal((await ped({ ativo: false })).status, 200); await new Promise(r => setTimeout(r, 3300)); const l3 = await post(h, '/api/chaves/56/ligar', { indice: 1, ligar: true }); assert.equal(l3.status, 200, 'sem Patamar ativo volta a ligar: ' + l3.t);
  });

  test('B5: desabilitar uma chave ligada abre na hora; aparece em "bloqueada"; em Manual nao repoe outra', async () => {
    await prepara(); await ped({ modo: 'manual', selecao: [1, 2, 3], ativo: true, espacoMs: 200 }); await post(h, '/api/patamar/56/aplicar', {}); assert.ok(await esperaAte(async () => lig('56').length === 3, 5000, 50));
    h.plc.escrever(e.hab(2), false); assert.ok(await esperaAte(async () => !h.plc.ler(e.cb(2)), 1000, 20), 'abriu'); await new Promise(r => setTimeout(r, 600));
    const g = await get(h, '/api/patamar/56'); assert.deepEqual(g.j.bloqueada, [2]); assert.deepEqual(lig('56'), [1, 3]); assert.deepEqual(g.j.plano, [1, 3]);
  });

  test('B6: validacoes e erros', async () => {
    await prepara(); assert.equal((await ped({})).status, 400); assert.equal((await ped({ selecao: [1, 1] })).status, 400); assert.equal((await ped({ selecao: [14] })).status, 400); assert.equal((await ped({ grupo: 9 })).status, 400);
    assert.equal((await ped({ modo: 'x' })).status, 400); assert.equal((await ped({ ativo: 'sim' })).status, 400); assert.equal((await ped({ kwPassoMax: -1 })).status, 400);
    assert.equal((await get(h, '/api/patamar/99')).status, 404); assert.equal((await post(h, '/api/patamar/99/pedido', { ativo: true })).status, 404);
    const a = await post(h, '/api/patamar/56/aplicar', {}); assert.equal(a.status, 409); assert.equal(a.j.codigo, 'PATAMAR_DESATIVADO');
  });

  test('B7: escrita PERDIDA do pedido: reescrita idempotente (200 com reescritas=1)', async () => {
    await prepara(); const orig = h.plc.escrever.bind(h.plc); let perde = 1; const ad = em.ad('selecao'); h.plc.escrever = (a, v) => { if (perde > 0 && a === ad) { perde--; return; } return orig(a, v); };
    const r = await ped({ modo: 'manual', selecao: [1, 2, 3], ativo: true }); assert.equal(r.status, 200, r.t); assert.equal(r.j.reescritas, 1); await new Promise(r => setTimeout(r, 400)); const g = await get(h, '/api/patamar/56'); assert.deepEqual(g.j.selecao, [1, 2, 3]);
  });

  test('B8: falha de retorno do ET200: estado falha; rearma e segue', async () => {
    await prepara(); em.et.semRetorno.add(2); await ped({ modo: 'auto', selecao: [1, 2, 3, 4, 5], ativo: true, espacoMs: 200, confMs: 800 });
    assert.ok(await esperaAte(async () => (await get(h, '/api/patamar/56')).j.estadoTxt === 'falha', 6000, 100), 'falha'); const g = await get(h, '/api/patamar/56'); assert.deepEqual(g.j.falha, [2]); assert.equal(g.j.motivoTxt, 'sem-retorno'); assert.deepEqual(lig('56'), [1, 2, 3]);
    em.et.semRetorno.clear(); const r = await post(h, '/api/patamar/56/rearma', {}); assert.equal(r.status, 200, r.t); assert.ok(await esperaAte(async () => lig('56').length === 5, 6000, 100), 'seguiu depois do rearme');
  });

  test('B9: BC400 usa a interface DB3108 (independente do BC56)', async () => {
    await prepara(); const r = await ped({ modo: 'auto', selecao: [1, 2], ativo: true, espacoMs: 200 }, '400'); assert.equal(r.status, 200, r.t); assert.ok(await esperaAte(async () => lig('400').length === 2, 5000, 50)); assert.deepEqual(lig('56'), []);
    const g = await get(h, '/api/patamar/400'); assert.equal(g.j.ativo, true); assert.equal((await get(h, '/api/patamar/56')).j.ativo, false);
  });
});
