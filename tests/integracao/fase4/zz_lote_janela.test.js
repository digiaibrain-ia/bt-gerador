'use strict';
/* =====================================================================================================================
   FASE 4 / janela de confirmacao do LOTE (fluxos chaves-56 v3.14, chaves-400 v3.13, chaves-550 v1.14, chaves-595 v1.14) · 01/12/2026.
   PARA QUE SERVE (leigo): o lote liga/desliga varias chaves e depois confere se o PLC aplicou. Antes esperava 2 s no maximo; com um PLC/ET200 mais lento a resposta virava 504 (erro) mesmo com o PLC
   aplicando a seguir. Agora o lote espera ate 6 s (variavel CONF_JANELA_LOTE_MS). As outras rotas (ligar uma chave, banco, setup) continuam esperando 2 s.
   O QUE ESTE TESTE PROVA (Node-RED 5 real + PLC simulado LENTO: 500 ms por escrita, escritas em serie):
     J1  lote de 8 chaves (4 s de escrita): fluxo ANTIGO (v3.13) => 504 "em 2000 ms"; fluxo NOVO (v3.14) => 200 com todas as chaves ligadas;
     J2  PLC mais lento que a janela nova (1,5 s por escrita x 8 = 12 s): 504 "em 6000 ms" (NAO 503 do watchdog de 8 s) e as variaveis entram em quarentena;
     J3  a rota de UMA chave nao mudou: com 3 s de atraso na escrita ainda da 504 "em 2000 ms" (so o lote ganhou tempo);
     J4  a janela do lote vem da variavel CONF_JANELA_LOTE_MS (1500 => 504 "em 1500 ms");
     J5  estatico: dos 4 fluxos novos, so mudam a aba (variavel/rotulo) e o no 'confere leitura x escrita'; a janela do lote fica abaixo do watchdog e do tempo limite do POST da tela (10 s).
   NAO PROVA: PLC/ET200 reais nem o tempo real da bancada.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');

const ANTIGO = 'chaves-56-api-v3.13', NOVO = 'chaves-56-api-v3.14';
const PARES = [['chaves-56-api-v3.13', 'chaves-56-api-v3.14'], ['chaves-400-api-v3.12', 'chaves-400-api-v3.13'], ['chaves-550-api-v1.13', 'chaves-550-api-v1.14'], ['chaves-595-api-v1.13', 'chaves-595-api-v1.14']];

describe('Janela do lote: estatico', () => {
  for (const [antes, depois] of PARES) {
    test('J5: ' + depois + ' so difere de ' + antes + ' na aba e no no "confere"; janela do lote < watchdog e < 10 s', () => {
      const a = JSON.parse(fs.readFileSync(caminhoFluxo(antes), 'utf8')), d = JSON.parse(fs.readFileSync(caminhoFluxo(depois), 'utf8')), poA = Object.fromEntries(a.map(n => [n.id, n]));
      assert.deepEqual(d.map(n => n.id).sort(), a.map(n => n.id).sort(), 'mesmos nos');
      const mud = d.filter(n => JSON.stringify(n) !== JSON.stringify(poA[n.id])).map(n => n.type === 'tab' ? 'tab' : n.name).sort(); assert.deepEqual(mud, ['confere leitura x escrita', 'tab']);
      const tab = d.find(n => n.type === 'tab'), v = tab.env.find(e => e.name === 'CONF_JANELA_LOTE_MS'); assert.ok(v && v.type === 'num', 'variavel nova na aba');
      const wd = d.find(n => n.type === 'trigger' && /watchdog/.test(n.name)); assert.ok(+v.value < +wd.duration, 'janela do lote tem que ser menor que o watchdog'); assert.ok(+v.value < 10000, 'e menor que o tempo limite do POST da tela');
      assert.equal(tab.env.find(e => e.name === 'CONF_JANELA_MS').value, '2000', 'a janela das outras rotas nao muda');
      const f = d.find(n => n.name === 'confere leitura x escrita').func; assert.match(f, /ctx\.rota === 'LOTE'\) \? \(Number\(env\.get\('CONF_JANELA_LOTE_MS'\)\) \|\| 6000\)/);
    });
  }
});

describe('Janela do lote: Node-RED real + PLC simulado lento (BC56)', () => {
  let h, e;
  const prepara = async (fluxo, { escritaMs = 500, envAbas = {} } = {}) => {
    if (h) await h.para();
    h = await sobe({ fluxos: [fluxo], env: ENV_TESTE, envAbas });
    e = enderecos('56'); h.plc.escrever(e.cbBanco, true); for (let i = 1; i <= 13; i++) h.plc.escrever(e.hab(i), true);
    assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/56')).status === 200, 10000), 'BC56 sem leitura');
    await new Promise(r => setTimeout(r, 1500)); h.plc.latencia.escritaMs = escritaMs;
  };
  const lote = ligar => post(h, '/api/chaves/56/lote', { ligar });
  after(async () => { if (h) await h.para(); });

  test('J1: lote de 8 chaves com PLC lento (4 s): fluxo ANTIGO da 504 em 2000 ms; fluxo NOVO confirma (200) e liga todas', async () => {
    await prepara(ANTIGO); const r0 = await lote([1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(r0.status, 504, 'antigo: ' + r0.status + ' ' + r0.t); assert.match(r0.j.erro, /em 2000 ms/); assert.equal(r0.j.incerto, true);
    await prepara(NOVO); const t0 = Date.now(), r = await lote([1, 2, 3, 4, 5, 6, 7, 8]), dt = Date.now() - t0;
    assert.equal(r.status, 200, 'novo: ' + r.status + ' ' + r.t); assert.deepEqual(r.j.ligadas, [1, 2, 3, 4, 5, 6, 7, 8]);
    for (let i = 1; i <= 8; i++) assert.equal(h.plc.ler(e.cb(i)), true, 'chave ' + i);
    console.log('   J1: lote lento confirmado em ' + dt + ' ms (antigo: 504 aos 2000 ms)'); assert.ok(dt > 2500 && dt < 6000, 'demorou ' + dt);
  });

  test('J2: PLC mais lento que a janela nova (12 s de escrita): 504 "em 6000 ms", nao 503 do watchdog, e quarentena', async () => {
    await prepara(NOVO, { escritaMs: 1500 }); const t0 = Date.now(), r = await lote([1, 2, 3, 4, 5, 6, 7, 8]), dt = Date.now() - t0;
    assert.equal(r.status, 504, r.status + ' ' + r.t); assert.match(r.j.erro, /em 6000 ms/); assert.equal(r.j.incerto, true); assert.ok(dt >= 5900 && dt < 8000, 'respondeu em ' + dt + ' ms');
    h.plc.latencia.escritaMs = 0; const r2 = await lote([1]); assert.equal(r2.status, 503, 'quarentena: ' + r2.status + ' ' + r2.t); assert.match(r2.j.erro, /ficou sem confirmacao do PLC/);
  });

  test('J3: a rota de UMA chave nao mudou: 3 s de atraso ainda da 504 "em 2000 ms" no fluxo novo', async () => {
    await prepara(NOVO, { escritaMs: 3000 }); const r = await post(h, '/api/chaves/56/ligar', { indice: 1, ligar: true });
    assert.equal(r.status, 504, r.status + ' ' + r.t); assert.match(r.j.erro, /em 2000 ms/);
  });

  test('J4: a janela do lote vem de CONF_JANELA_LOTE_MS (1500 => 504 em 1500 ms)', async () => {
    await prepara(NOVO, { escritaMs: 500, envAbas: { CONF_JANELA_LOTE_MS: '1500' } }); const r = await lote([1, 2, 3, 4]);
    assert.equal(r.status, 504, r.status + ' ' + r.t); assert.match(r.j.erro, /em 1500 ms/);
  });
});
