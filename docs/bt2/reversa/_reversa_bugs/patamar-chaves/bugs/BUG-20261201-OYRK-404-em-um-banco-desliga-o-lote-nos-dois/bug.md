---
schema_version: 1
id: BUG-20261201-OYRK
display_number: 4
title: Um 404 do lote em um banco desliga o lote nos dois bancos, inclusive no que tem a rota
status: open
phase: triaging
severity: low
priority: P3
created: 2026-12-01
updated: 2026-12-01

origin:
  type: inspection
  external_ref: null

area: bancada-bt2
module: medidor-html
feature: comando-em-lote
labels: [baixo-risco]

visibility: normal
security_suspected: false

reproduction:
  classification: deterministic
  rate: "por leitura do codigo"
  suspected_triggers: []

blocking: []

relationships: []
traceability:
  specs:
    - "docs/bt2/contratos/CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md#como-o-medidor-vai-usar"
  affected_code:
    - "dashboard/src/js/principal/31_chaves_e_bancos_painel.js:780 (CH_LOTE_USAVEL e global)"
    - "dashboard/src/js/principal/33_patamar_guiado.js:219 (loteOn)"
  root_cause: null
  reproduction_tests: ["tests/integracao/fase4/zz_patamar_lote_html.test.js#H4 (cobre 404 em um banco so, nao a mistura)"]
  regression_tests: []

spec_verdict: null

change_set: []

closure:
  policy: local-software
  satisfied: false
resolution_kind: null
---
# Um 404 do lote em um banco desliga o lote nos dois bancos, inclusive no que tem a rota

## Summary
CH_LOTE_INDISP e por banco, mas CH_LOTE_USAVEL() devolve false se QUALQUER banco respondeu 404. loteOn() usa essa funcao global; um fluxo antigo em um banco faz o Patamar usar o plano B (cliques, no maximo 2 por grupo) nos dois.

## Expected Behavior
O lote deveria valer por banco: quem tem a rota usa lote, quem nao tem usa o plano B.

## Actual Behavior
Seguro, mas perde o ganho do lote no banco que o suporta, sem aviso claro. Na bancada pode ocorrer se so um dos fluxos (BC56 v3.14 ou BC400 v3.13) for atualizado.

## Steps to Reproduce
1. Importar chaves-56 v3.14 e deixar chaves-400 v3.6. 2. Aplicar um passo com chaves nos dois bancos.

## Evidence
- Relatorio da inspecao: ../../inspections/20261201-patamar-grupos-lote/report.md (achado F-CONC-02)
- Sem arquivo de evidencia em execucao (prova estatica ou aritmetica; ver relatorio).

## Suspected Area
Decisao de uso do lote no Escalonador (global x por banco).

## Acceptance Criteria
- loteOn decide por banco (CH_LOTE_USAVEL(bid)).
- Teste de integracao com um banco novo e um antigo.

## Traceability
Specs efetivas e codigo no bloco YAML acima. Os testes de regressao serao definidos pelo fix.

## Resolution
Nao resolvido. Preenchido pelo fluxo de correcao (`/reversa-debugger-fix`) quando o Reginaldo aprovar o plano.

## Agent Notes
Baixo risco; pode esperar a bancada. Proposta de taxonomia: nenhuma. Severidade e prioridade propostas na varredura de 01/12/2026 e confirmadas pelo Reginaldo ao aceitar o registro.
