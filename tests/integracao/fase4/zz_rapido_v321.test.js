'use strict';
/* =====================================================================================================================
   FLUXO v3.21 (confirmacao mais rapida) · 12/12/2026 · Node-RED real + PLC SIMULADO (BC56; o BC400 sai do mesmo gerador).
   R1 ligar 1 chave: v3.21 confirma em bem menos tempo que a v3.19 (mediana de 5 comandos);  R2 lote idem;
   H1 habilitar com PLC lento (3 s): v3.19 da 504 aos 2000 ms e deixa a chave em quarentena (503); v3.21 espera ate 6 s e confirma (200).
   H2 habilitar que nunca confirma: v3.21 responde 504 e a chave NAO fica em quarentena (o proximo habilitar nao leva 503).
   NAO PROVA: tempo real do PLC/ET200 (so a bancada).
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const V19 = 'chaves-56-api-v3.19', V21 = 'chaves-56-api-v3.21';
describe('Fluxo v3.21 mais rapido (BC56)', () => {
  let h, e;
  const prepara = async (fluxo, { escritaMs = 0, envAbas = {} } = {}) => {
    if (h) await h.para();
    h = await sobe({ fluxos: [fluxo], env: ENV_TESTE, envAbas });
    e = enderecos('56'); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura');
    await new Promise(r => setTimeout(r, 1500)); h.plc.latencia.escritaMs = escritaMs;
  };
  after(async () => { if (h) await h.para(); });
  const mediana = async fn => { const t = []; for (let i = 0; i < 5; i++) { const t0 = Date.now(); const r = await fn(i); assert.equal(r.status, 200, r.status + ' ' + r.t); t.push(Date.now() - t0); } t.sort((a, b) => a - b); return t[2]; };
  test('R1/R2: ligar e lote confirmam mais rapido na v3.21', async () => {
    await prepara(V19); const l19 = await mediana(i => post(h, '/api/chaves/56/ligar', { indice: i + 1, ligar: true })), b19 = await mediana(i => post(h, '/api/chaves/56/lote', { ligar: [], desligar: [i + 1] }));
    await prepara(V21); const l21 = await mediana(i => post(h, '/api/chaves/56/ligar', { indice: i + 1, ligar: true })), b21 = await mediana(i => post(h, '/api/chaves/56/lote', { ligar: [], desligar: [i + 1] }));
    console.log('   ligar: v3.19 ' + l19 + ' ms -> v3.21 ' + l21 + ' ms | lote: v3.19 ' + b19 + ' ms -> v3.21 ' + b21 + ' ms');
    assert.ok(l21 < l19 - 150, 'ligar ' + l19 + ' -> ' + l21); assert.ok(b21 < b19 - 150, 'lote ' + b19 + ' -> ' + b21);
  });
  test('H1: habilitar com PLC lento (3 s): v3.19 = 504 + quarentena; v3.21 = 200', async () => {
    await prepara(V19, { escritaMs: 3000 }); const r0 = await post(h, '/api/chaves/56/habilitar', { indice: 3, habilitada: false });
    assert.equal(r0.status, 504, r0.status + ' ' + r0.t); assert.match(r0.j.erro, /em 2000 ms/);
    await prepara(V21, { escritaMs: 3000 }); const r = await post(h, '/api/chaves/56/habilitar', { indice: 3, habilitada: false });
    assert.equal(r.status, 200, r.status + ' ' + r.t); assert.equal(h.plc.ler(e.hab(3)), false);
  });
  test('H2: habilitar que nao confirma (janela 1,5 s): 504 e SEM quarentena', async () => {
    await prepara(V21, { escritaMs: 3000, envAbas: { CONF_JANELA_LOTE_MS: '1500' } });
    const r = await post(h, '/api/chaves/56/habilitar', { indice: 4, habilitada: false }); assert.equal(r.status, 504, r.status + ' ' + r.t); assert.match(r.j.erro, /em 1500 ms|apos reescrita em 1500 ms/);
    h.plc.latencia.escritaMs = 0; await new Promise(x => setTimeout(x, 3500));
    const r2 = await post(h, '/api/chaves/56/habilitar', { indice: 4, habilitada: false }); assert.equal(r2.status, 200, 'sem quarentena: ' + r2.status + ' ' + r2.t);
  });
});
