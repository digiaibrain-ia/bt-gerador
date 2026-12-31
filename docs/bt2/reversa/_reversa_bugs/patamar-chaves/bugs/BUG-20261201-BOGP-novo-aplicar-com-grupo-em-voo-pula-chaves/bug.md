---
schema_version: 1
id: BUG-20261201-BOGP
display_number: 2
title: Novo Aplicar enquanto um grupo de chaves esta em voo deixa as chaves do novo plano sem comando, em silencio
status: open
phase: triaging
severity: medium
priority: P2
created: 2026-12-01
updated: 2026-12-01

origin:
  type: inspection
  external_ref: null

area: bancada-bt2
module: medidor-html
feature: patamar-guiado
labels: [prova-estatica]

visibility: normal
security_suspected: false

reproduction:
  classification: intermittent
  rate: "nao reproduzido em execucao; o gatilho (duplo Aplicar) apareceu 4 vezes em 1,6 s no log de 17/11"
  suspected_triggers: []

blocking: []

relationships:
  - bug: BUG-20261201-RH3K
    type: related-to
    state: proposed
    evidence: []
traceability:
  specs:
    - "docs/bt2/modulos/ESCALONADOR_GRUPOS_DE_CHAVES_v0.1.md#regras"
    - "docs/bt2/modulos/MANUAL_GUIADO_v0.5.md#2-manual-guiado-passo-2"
  affected_code:
    - "dashboard/src/js/principal/33_patamar_guiado.js (lotaGrupo, clicaGrupo, aplica)"
    - "dashboard/src/js/principal/31_chaves_e_bancos_painel.js:786 (CH_LOTE devolve false com chave em CH_PEND)"
    - "dashboard/src/js/principal/31_chaves_e_bancos_painel.js:741-743 (clique ignora chave em envio)"
  root_cause: null
  reproduction_tests: []
  regression_tests: []

spec_verdict: null

change_set: []

closure:
  policy: local-software
  satisfied: false
resolution_kind: null
---
# Novo Aplicar enquanto um grupo de chaves esta em voo deixa as chaves do novo plano sem comando, em silencio

## Summary
Um segundo Aplicar durante um grupo em voo cancela a cadeia antiga (novo escGer), mas as chaves do grupo antigo seguem em CH_PEND. No novo plano, CH_LOTE devolve false para o grupo que contem uma delas e o plano B (clique) tambem as ignora. Essas chaves nao recebem comando do novo plano e o erro so aparece como mensagem de 3 s.

## Expected Behavior
O Patamar termina na selecao sugerida (ESCALONADOR_GRUPOS_DE_CHAVES_v0.1.md, Regras). Um novo Aplicar deve substituir o plano anterior sem perder chaves.

## Actual Behavior
Caminho causal completo por leitura do codigo: lotaGrupo -> CH_LOTE retorna false (31:786) -> clicaGrupo -> clique ignorado (31:741-743). Sem reproducao automatica.

## Steps to Reproduce
1. No modo Node-RED real, aplicar um passo com 3 ou mais chaves. 2. Clicar Aplicar de novo em menos de 1 s (ja acontece na pratica: log de 17/11, 18:17:39.823 a 18:17:41.423). 3. Comparar as chaves comandadas com a selecao.

## Evidence
- Relatorio da inspecao: ../../inspections/20261201-patamar-grupos-lote/report.md (achado F-ERR-02)
- Sem arquivo de evidencia em execucao (prova estatica ou aritmetica; ver relatorio).

## Suspected Area
Interacao entre as cadeias de grupos (escGer, escFila) e a guarda de envio (CH_PEND).

## Acceptance Criteria
- Um segundo Aplicar durante o envio nao perde chaves: ou espera o envio terminar, ou refaz as chaves puladas.
- Teste de integracao com duplo Aplicar (Node-RED real) cobre o caso.

## Traceability
Specs efetivas e codigo no bloco YAML acima. Os testes de regressao serao definidos pelo fix.

## Resolution
Nao resolvido. Preenchido pelo fluxo de correcao (`/reversa-debugger-fix`) quando o Reginaldo aprovar o plano.

## Agent Notes
Confiar menos que no BUG de Abrir TODAS: falta reproduzir. Sugestao: criar primeiro o teste de reproducao com PLC lento. Severidade e prioridade propostas na varredura de 01/12/2026 e confirmadas pelo Reginaldo ao aceitar o registro.
