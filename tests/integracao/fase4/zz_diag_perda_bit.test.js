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
     D7 estatico: os 4 fluxos tem ids proprios (podem coexistir), sem fio solto.
   NAO PROVA: a causa da perda no PLC real. So entrega o instrumento; o roteiro esta em docs/bt2/ensaio/diag_perda_bit_roteiro_v0.2.md.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { ENV_TESTE, esperaAte, get, post, sobe } = require('../ajudas.js');
const { caminhoFluxo } = require('../../versoes.js');
const NOMES = ['diag-perda-bit-scratch-unica-v0.2', 'diag-perda-bit-scratch-separada-v0.2', 'diag-perda-bit-real-unica-v0.2', 'diag-perda-bit-real-separada-v0.2'];
const U = (n, s) => '/api/diag/perda-bit/' + n.replace('diag-perda-bit-', '').replace('-v0.2', '') + '/' + s;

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
  test('D7 estatico: ids proprios por fluxo e sem fio solto', () => {
    const todos = new Set();
    for (const n of NOMES) {
      const f = JSON.parse(fs.readFileSync(caminhoFluxo(n), 'utf8')), ids = new Set(f.map(x => x.id));
      for (const x of f) { assert.ok(!todos.has(x.id), 'id repetido entre fluxos: ' + x.id); todos.add(x.id); for (const ws of (x.wires || [])) for (const w of ws) assert.ok(ids.has(w), x.id + ' -> ' + w); }
      assert.ok(!JSON.stringify(f).includes('192.168'), 'IP no fluxo');
    }
  });
});
