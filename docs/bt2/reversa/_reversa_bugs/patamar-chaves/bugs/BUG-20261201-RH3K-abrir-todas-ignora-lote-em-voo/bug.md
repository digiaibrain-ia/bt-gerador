---
schema_version: 1
id: BUG-20261201-RH3K
display_number: 1
title: Abrir TODAS (e a parada de emergencia) nao abre as chaves com comando em voo; com o lote ficam ate 3 chaves ligadas por ate 6 s e nada as reabre
status: open
phase: triaging
severity: high
priority: P1
created: 2026-12-01
updated: 2026-12-01

origin:
  type: inspection
  external_ref: null

area: bancada-bt2
module: medidor-html
feature: abrir-todas
labels: [seguranca-operacional, regressao-ampliada-pelo-lote]

visibility: normal
security_suspected: false

reproduction:
  classification: deterministic
  rate: "3/3 no teste automatico (PLC simulado lento)"
  suspected_triggers: []

blocking: []

relationships: []
traceability:
  specs:
    - "docs/bt2/modulos/MANUAL_GUIADO_v0.5.md#3-abrir-todas-as-chaves"
    - "docs/bt2/contratos/CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md#regras-tudo-ou-nada"
  affected_code:
    - "dashboard/src/js/principal/33_patamar_guiado.js:296 (derrubaTudo)"
    - "dashboard/src/js/principal/33_patamar_guiado.js:575 (botao Abrir TODAS)"
    - "dashboard/src/js/principal/33_patamar_guiado.js:616 (DSE sem resposta)"
    - "dashboard/src/js/principal/31_chaves_e_bancos_painel.js:741-743 (guarda CH_PEND no clique)"
    - "dashboard/src/js/principal/31_chaves_e_bancos_painel.js:786 (CH_LOTE marca ate 3 chaves em CH_PEND)"
  root_cause: null
  reproduction_tests: ["tests/integracao/fase4/zz_derruba_lote_em_voo.test.js (todo BK-LOTE-01: hoje falha)"]
  regression_tests: []

spec_verdict: null

change_set: []

closure:
  policy: local-software
  satisfied: false
resolution_kind: null
---
# Abrir TODAS (e a parada de emergencia) nao abre as chaves com comando em voo; com o lote ficam ate 3 chaves ligadas por ate 6 s e nada as reabre

## Summary
A parada de emergencia do Patamar (botao Abrir TODAS, DSE sem resposta por mais que a tolerancia, e o degrau de 0 %) abre as chaves clicando UMA vez em cada chave comandada. O clique de uma chave com comando em voo (CH_PEND, menos de 12 s) e ignorado. Com o comando em lote (medidor 1.10.233/234, janela de 6 s nos fluxos v3.14/v3.13), ate 3 chaves ficam em voo por todo o tempo do POST, e nenhuma rotina refaz o pedido de abrir depois.

## Expected Behavior
A spec (MANUAL_GUIADO_v0.5.md, item 3) diz que "Abrir TODAS as chaves" abre todas as chaves comandadas nos dois bancos, sem esperar o plano, e que e o mesmo ato da protecao "DSE cai". Depois do pedido, nenhuma chave comandada pode ficar ligada.

## Actual Behavior
Reproduzido no teste tests/integracao/fase4/zz_derruba_lote_em_voo.test.js (Node-RED real, chaves-56 v3.14, PLC simulado com 700 ms por escrita): lote de 3 chaves disparado, clique de abrir 300 ms depois, resultado: as 3 chaves terminaram LIGADAS no PLC ([1,2,3]). A mensagem "Comando anterior desta chave ainda em envio" aparece por 3 s e nada mais acontece.

## Steps to Reproduce
1. Subir o teste acima (ou, na bancada com carga desacoplada: aplicar um passo com 3 chaves e acionar Abrir TODAS durante o envio). 2. Conferir os bits CbLigar no PLC depois do envio.

## Evidence
- Relatorio da inspecao: ../../inspections/20261201-patamar-grupos-lote/report.md (achado F-ERR-01)
- Teste: tests/integracao/fase4/zz_derruba_lote_em_voo.test.js (todo BK-LOTE-01), saida: chaves [1,2,3] ligadas depois do abrir todas

## Suspected Area
Camada 31 (clique) e 33 (derrubaTudo). A guarda de 12 s existe desde o clique chave a chave; o lote aumenta o tempo e o numero de chaves expostas.

## Acceptance Criteria
- Depois de Abrir TODAS, nenhuma chave comandada, inclusive as que estavam em envio, fica ligada (o teste zz_derruba_lote_em_voo deixa de ser todo e passa).
- Desligar nunca e recusado nem ignorado por causa de comando em voo (o fluxo ja trata desligar como seguranca).
- A parada por DSE sem resposta e o degrau de 0 % seguem o mesmo caminho.

## Traceability
Specs efetivas e codigo no bloco YAML acima. Os testes de regressao serao definidos pelo fix.

## Resolution
Nao resolvido. Preenchido pelo fluxo de correcao (`/reversa-debugger-fix`) quando o Reginaldo aprovar o plano.

## Agent Notes
Nao corrigir sem plano e OK do Reginaldo (regra do projeto). Ideia para o fix (nao aplicada): o caminho de emergencia nao deve passar pela guarda CH_PEND; reenviar o desligar das chaves em voo assim que o envio terminar, ou mandar um lote de desligar que ignore CH_PEND. Relaciona-se com BK-PLC-04 e BK-FBV-01 (backlog). Proposta de taxonomia: nenhuma. Severidade e prioridade propostas na varredura de 01/12/2026 e confirmadas pelo Reginaldo ao aceitar o registro.
