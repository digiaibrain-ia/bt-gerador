---
schema_version: 1
id: BUG-20261201-6427
display_number: 3
title: A duracao estimada do plano ignora a janela real dos grupos; com PLC lento o FB mae declara FALHA com grupos ainda em andamento e o Auto para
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
module: fb-mae-virtual
feature: confirmacao-fisica
labels: [prova-aritmetica]

visibility: normal
security_suspected: false

reproduction:
  classification: environment-dependent
  rate: "depende de PLC/ET200 mais lento que o medido; nao reproduzido"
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
    - "docs/bt2/ensaio/ANALISE_TESTE_BANCADA_2026-11-30.md#causa-2-o-auto-parou-no-107--e-no-0"
  affected_code:
    - "dashboard/src/js/principal/33_patamar_guiado.js:200 (tCmdS = 0,7 s por grupo)"
    - "dashboard/src/js/principal/33_patamar_guiado.js:231 (escAte so com nSub > 1)"
    - "dashboard/modulos-fonte/fbs_virtuais_v0.13.js:55 (FOLGA_CONF_S = 20)"
    - "dashboard/modulos-fonte/fbs_virtuais_v0.13.js:169 e 175 (ESCALONANDO -> CONFIRMANDO -> FALHA)"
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
# A duracao estimada do plano ignora a janela real dos grupos; com PLC lento o FB mae declara FALHA com grupos ainda em andamento e o Auto para

## Summary
planoDe estima 0,7 s por grupo (lote), mas a janela real de cada grupo pode chegar a 6 s. O FB mae passa a CONFIRMANDO quando o tempo estimado acaba e declara FALHA 20 s depois, sem saber que os grupos ainda estao saindo. O cronometro da etapa tambem usa a estimativa (e so a usa quando ha sub-degraus).

## Expected Behavior
O FB mae so julga a confirmacao fisica depois que o ultimo grupo terminou (ou falhou de fato). Uma etapa lenta nao deve virar FALHA do Auto.

## Actual Behavior
Exemplo aritmetico: 6 grupos de 6 s = 36 s reais; estimativa 8,5 s mais 20 s = 28,5 s, entao FALHA com 7,5 s de comandos ainda por vir. A FALHA para o Auto (rearme so pelo operador), como em 30/11.

## Steps to Reproduce
1. Com PLC lento (escritaMs alto no simulador) aplicar um passo grande no Auto. 2. Observar o estado do FB mae e o fim dos grupos.

## Evidence
- Relatorio da inspecao: ../../inspections/20261201-patamar-grupos-lote/report.md (achado F-CONC-01)
- Sem arquivo de evidencia em execucao (prova estatica ou aritmetica; ver relatorio).

## Suspected Area
Acoplamento entre a estimativa do Escalonador e o relogio do FB mae.

## Acceptance Criteria
- O FB mae espera o fim real dos grupos (sinal do Escalonador) antes de contar a folga de 20 s.
- Teste com PLC lento prova que nao ha FALHA enquanto ha grupo em andamento.

## Traceability
Specs efetivas e codigo no bloco YAML acima. Os testes de regressao serao definidos pelo fix.

## Resolution
Nao resolvido. Preenchido pelo fluxo de correcao (`/reversa-debugger-fix`) quando o Reginaldo aprovar o plano.

## Agent Notes
Relaciona-se com BK-FBV-01 (rearme) do backlog. Nao corrigir sem plano e OK. Severidade e prioridade propostas na varredura de 01/12/2026 e confirmadas pelo Reginaldo ao aceitar o registro.
