'use strict';
/* =====================================================================================================================
   MEDIDOR 1.10.246 — O "Teste de chaves" FOI RETIRADO e o Patamar continua inteiro · 09/12/2026.
   PARA QUE SERVE (leigo): o medidor que vai para o PC BT2 nao deve ter botao que liga e desliga chaves reais so para teste de bancada. Esse teste agora e o
   registro_tempos_chaves (ferramenta do notebook). Este teste garante que o botao, a janela e o gancho sairam E que o que o Patamar usa continua la.
   O QUE PROVA (so leitura do HTML montado, sem navegador): TC1 nenhum rastro do teste (botao, janela, gancho, objeto global); TC2 o Patamar Guiado, o Patamar no PLC,
   CH_LOTE, CH_PLC_ATIVO, CH_EM_VOO e a Tabela de potencia continuam; TC3 a versao e o historico dizem 1.10.246.
   NAO PROVA: o comportamento do Patamar no navegador (cobrem zz_lote, zz_patamar_*, zz_abrir_urgente) nem a bancada.
   ===================================================================================================================== */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const nome = require('../../versoes.js').medidorAtual();
const html = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'dashboard', 'ferramentas', nome), 'utf8');

test('TC1: nenhum rastro do Teste de chaves no medidor', () => {
  for (const t of ['dlgTesteChv', 'bTesteChv', 'window.CH_TESTE_REQ=', 'window.TESTE_CHAVES', 'tcIni', 'id="tcBancos"'])
    assert.ok(!html.includes(t), 'ainda existe "' + t + '"');
});
test('TC2: o que o Patamar usa continua no medidor', () => {
  for (const t of ['window.CH_LOTE=', 'window.CH_PLC_ATIVO=', 'window.CH_EM_VOO=', 'window.CH_LOTE_USAVEL=', 'id="bGuiado"', 'id="bPatPlc"', 'window.TABPOT=TABPOT'])
    assert.ok(html.includes(t), 'faltou "' + t + '"');
});
test('TC3: versao 1.10.246 no historico', () => {
  assert.match(nome, /^medidor_gerador_v1\.10\.(\d+)\.html$/);
  assert.ok(+/v1\.10\.(\d+)/.exec(nome)[1] >= 246, 'versao menor que 246');
  assert.ok(html.includes('{v:"1.10.246"'), 'historico sem a 1.10.246');
});
