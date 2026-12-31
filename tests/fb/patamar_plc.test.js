'use strict';
/* Testes do MODELO do fb108_patamarPlc v0.1 (regras decididas com o Reginaldo em 02/12/2026): um dono por chave; Manual so executa no Aplicar; desabilitar abre na hora e em Manual nao repoe;
   reentrada gradual (grupo/espaco/limite de kW); Auto adota o estado atual ao voltar de Manual; falha de retorno para a sequencia; ativo=FALSE nao escreve nada. */
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { novoFb, novaIf, novoEt200, novoBanco, bit, tem, mascara, EST, MOT } = require(process.env.PATAMAR_MODELO ? require('path').resolve(process.env.PATAMAR_MODELO) : './patamar_plc_v0.4.js');   // padrao: modelo do fb108 v0.4; PATAMAR_MODELO=tests/fb/patamar_plc.js roda os mesmos cenarios no v0.3
const sel = (...ks) => ks.reduce((m, k) => m | bit(k), 0);
function roda(fb, et, E, If, ms, dt = 10, log) { for (let t = 0; t < ms; t += dt) { fb.passo(dt, E, If); et.passo(dt, E); if (log) log(t, E, If); } }
const cena = (n = 13, kw = 5) => { const fb = novoFb(), et = novoEt200(200), E = novoBanco(n, kw), If = novaIf(); If.ativo = true; return { fb, et, E, If }; };
const ligadas = E => { const r = []; for (let i = 1; i <= E.n; i++) if (E.cb[i]) r.push(i); return r; };

test('A1 Auto: entra em GRUPOS de 3 com 1 s entre eles e termina no alvo', () => {
  const { fb, et, E, If } = cena(); If.modo = 1; If.selecao = sel(1, 2, 3, 4, 5, 7); const marcas = [];
  roda(fb, et, E, If, 4000, 10, (t, E) => { const l = ligadas(E).length; if (!marcas.length || marcas[marcas.length - 1][1] !== l) marcas.push([t, l]); });
  assert.deepEqual(ligadas(E), [1, 2, 3, 4, 5, 7]); assert.deepEqual(marcas.map(m => m[1]), [3, 6]); assert.ok(marcas[1][0] - marcas[0][0] >= 1000, 'espaco entre grupos: ' + (marcas[1][0] - marcas[0][0]));
  assert.equal(If.estado, EST.OCIOSO); assert.equal(If.kwDiferenca, 0);
});
test('A2 Manual: a selecao NAO executa sozinha; fica AGUARDA_APLICAR com a diferenca; Aplicar executa', () => {
  const { fb, et, E, If } = cena(); If.modo = 0; If.selecao = sel(1, 2); roda(fb, et, E, If, 500);
  assert.deepEqual(ligadas(E), []); assert.equal(If.estado, EST.AGUARDA_APLICAR); assert.equal(If.pendenteMask, sel(1, 2)); assert.equal(If.kwDiferenca, 10);
  If.aplicarId = 1; roda(fb, et, E, If, 1500); assert.deepEqual(ligadas(E), [1, 2]); assert.equal(If.respAplicarId, 1); assert.equal(If.estado, EST.OCIOSO);
});
test('A3 desabilitar chave LIGADA abre na hora (qualquer modo) e em Manual NAO repoe outra', () => {
  const { fb, et, E, If } = cena(); If.modo = 0; If.selecao = sel(1, 2, 3); If.aplicarId = 1; roda(fb, et, E, If, 2000); assert.deepEqual(ligadas(E), [1, 2, 3]);
  E.hab[2] = false; fb.passo(10, E, If); assert.equal(E.cb[2], false, 'abriu no mesmo ciclo'); roda(fb, et, E, If, 3000);
  assert.deepEqual(ligadas(E), [1, 3], 'nao repos com outra chave'); assert.equal(If.bloqueadaMask, bit(2)); assert.equal(If.kwDiferenca, 0, 'plano exclui a desabilitada');
});
test('A4 reabilitar em Manual: NAO liga ate o Aplicar; em Auto entra gradual (apos a histerese)', () => {
  let c = cena(); c.If.modo = 0; c.If.selecao = sel(1, 2); c.If.aplicarId = 1; roda(c.fb, c.et, c.E, c.If, 2000); c.E.hab[2] = false; roda(c.fb, c.et, c.E, c.If, 500); assert.deepEqual(ligadas(c.E), [1]);
  c.E.hab[2] = true; roda(c.fb, c.et, c.E, c.If, 4000); assert.deepEqual(ligadas(c.E), [1], 'manual: espera o Aplicar'); assert.equal(c.If.estado, EST.AGUARDA_APLICAR);
  c.If.aplicarId = 2; roda(c.fb, c.et, c.E, c.If, 3000); assert.deepEqual(ligadas(c.E), [1, 2]);
  c = cena(); c.If.modo = 1; c.If.selecao = sel(1, 2); roda(c.fb, c.et, c.E, c.If, 2000); c.E.hab[2] = false; roda(c.fb, c.et, c.E, c.If, 500); c.E.hab[2] = true; let t0 = null;
  roda(c.fb, c.et, c.E, c.If, 4000, 10, (t, E) => { if (E.cb[2] && t0 == null) t0 = t; }); assert.deepEqual(ligadas(c.E), [1, 2]); assert.ok(t0 >= 1400, 'respeita a histerese de 2 s desde que abriu: ' + t0);
});
test('A5 desabilitar DURANTE o grupo em curso: a chave sai do grupo e a sequencia segue sem travar', () => {
  const { fb, et, E, If } = cena(); If.modo = 1; If.selecao = sel(1, 2, 3, 4, 5, 7); roda(fb, et, E, If, 30); E.hab[2] = false; roda(fb, et, E, If, 4000);
  assert.deepEqual(ligadas(E), [1, 3, 4, 5, 7]); assert.notEqual(If.estado, EST.FALHA);
});
test('A6 limite de kW por passo (BC400: chaves de 50 kW, passo 100 kW): no maximo 2 por grupo; e passo menor que uma chave bloqueia com motivo', () => {
  let c = cena(8, 50); c.If.modo = 1; c.If.selecao = sel(1, 2, 3, 4, 5); c.If.kwPassoMax = 100; const grupos = []; let ant = 0;
  roda(c.fb, c.et, c.E, c.If, 6000, 10, (t, E) => { const l = ligadas(E).length; if (l !== ant) { grupos.push(l - ant); ant = l; } }); assert.deepEqual(grupos, [2, 2, 1]);
  c = cena(8, 50); c.If.modo = 1; c.If.selecao = sel(1); c.If.kwPassoMax = 40; roda(c.fb, c.et, c.E, c.If, 1000); assert.deepEqual(ligadas(c.E), []); assert.equal(c.If.motivo, MOT.PASSO_EXCEDE);
  c = cena(8, 50); c.If.modo = 1; c.If.selecao = sel(1, 2, 3); c.If.kwTotalMax = 100; roda(c.fb, c.et, c.E, c.If, 5000); assert.deepEqual(ligadas(c.E), [1, 2]); assert.equal(c.If.motivo, MOT.TOTAL_EXCEDE);
});
test('A7 falha de retorno: o grupo nao confirma em 3 s => FALHA, nenhum grupo novo; rearma e segue', () => {
  const { fb, et, E, If } = cena(); et.semRetorno.add(2); If.modo = 1; If.selecao = sel(1, 2, 3, 4, 5, 7); roda(fb, et, E, If, 6000);
  assert.equal(If.estado, EST.FALHA); assert.equal(If.falhaMask, bit(2)); assert.deepEqual(ligadas(E), [1, 2, 3], 'nao entrou o 2o grupo'); assert.equal(If.motivo, MOT.SEM_RETORNO);
  et.semRetorno.clear(); If.rearmaId = 1; roda(fb, et, E, If, 5000); assert.deepEqual(ligadas(E), [1, 2, 3, 4, 5, 7]); assert.equal(If.estado, EST.OCIOSO);
});
test('A8 intertravamento (banco desligado / seletora fora de Auto / sem comunicacao): nao entra carga; BLOQUEADO com motivo', () => {
  for (const campo of ['lig', 'sel', 'com']) { const { fb, et, E, If } = cena(); E[campo] = false; If.modo = 1; If.selecao = sel(1, 2); roda(fb, et, E, If, 1500); assert.deepEqual(ligadas(E), [], campo); assert.equal(If.estado, EST.BLOQUEADO, campo); assert.equal(If.motivo, MOT.INTERTRAVAMENTO, campo); }
});
test('A9 Manual -> Auto: adota o que esta ligado agora; so muda quando o HTML manda nova selecao (selId)', () => {
  const { fb, et, E, If } = cena(); If.modo = 0; If.selecao = sel(1, 2, 3); If.aplicarId = 1; roda(fb, et, E, If, 2500); assert.deepEqual(ligadas(E), [1, 2, 3]);
  If.selecao = sel(1, 2, 3, 4, 5, 7); roda(fb, et, E, If, 500); If.modo = 1; roda(fb, et, E, If, 4000); assert.deepEqual(ligadas(E), [1, 2, 3], 'sem salto de carga na troca de modo');
  If.selId = 1; roda(fb, et, E, If, 4000); assert.deepEqual(ligadas(E), [1, 2, 3, 4, 5, 7]);
});
test('A10 ativo = FALSE: o bloco NAO escreve em nenhuma chave (compatibilidade)', () => {
  const { fb, et, E, If } = cena(); If.ativo = false; If.modo = 1; If.selecao = sel(1, 2, 3); E.cb[5] = true; E.sb[5] = true; roda(fb, et, E, If, 3000); assert.deepEqual(ligadas(E), [5]); assert.equal(If.estado, EST.DESATIVADO);
});
test('A11 Aplicar em Manual retira o que saiu da selecao e coloca o novo (desligar primeiro, depois ligar em grupos)', () => {
  const { fb, et, E, If } = cena(); If.modo = 0; If.selecao = sel(1, 2, 3); If.aplicarId = 1; roda(fb, et, E, If, 2500);
  If.selecao = sel(4, 5); roda(fb, et, E, If, 500); assert.deepEqual(ligadas(E), [1, 2, 3], 'nada muda sem Aplicar'); If.aplicarId = 2; fb.passo(10, E, If); assert.deepEqual(ligadas(E).filter(k => k <= 3), [], 'abriu na hora'); roda(fb, et, E, If, 3500); assert.deepEqual(ligadas(E), [4, 5]);
});
