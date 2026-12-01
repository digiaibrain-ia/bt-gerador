---
schema_version: 1
id: BUG-20261201-RH3K
display_number: 1
title: Abrir TODAS (e a parada de emergencia) nao abre as chaves com comando em voo; com o lote ficam ate 3 chaves ligadas por ate 6 s e nada as reabre
status: active
phase: awaiting-human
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
  rate: "3/3 (R1, R2 e R3 falham no codigo 1.10.234)"
  suspected_triggers: []

blocking:
  - kind: external
    reason: "Veredito de spec (decisao humana) e teste de bancada do medidor 1.10.235 com carga desacoplada"
    since: 2026-12-01
mitigation:
  kind: workaround
  applied_at: 2026-12-01
  temporary: true
  description: "Ate a 1.10.235 estar na bancada: nao acionar Abrir TODAS durante o envio de um Patamar; para parar com seguranca usar Desligar banco (POST /banco desligar zera as 16 chaves e passa pela quarentena) ou o STOP do gerador. Aplicar so com carga de potencia DESACOPLADA."
change_risk:
  classification: media
  motivos: ["caminho de seguranca (parada de emergencia) alterado", "concorrencia entre ligar em voo e desligar urgente", "altera fila de POST do navegador (prioridade e cancelamento)", "reversivel: so o .html muda, versao nova; fluxos e PLC intactos"]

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
  root_cause:
    state: confirmed
    hypothesis: "derrubaTudo() abre as chaves com UM clique por chave comandada; o clique (31:741-743) ignora chave em CH_PEND (envio) por ate 12 s, e nada refaz o pedido. Com o lote, ate 3 chaves ficam em CH_PEND pelo tempo do POST (janela de ate 6 s)."
    causal_path:
      - "Abrir TODAS / DSE sem resposta / degrau 0 % -> derrubaTudo()"
      - "derrubaTudo clica uma vez em cada tile com cmdDe(i)"
      - "handler do clique: CH_PEND.has(i) e dtp<12000 -> mensagem e return (nenhum POST)"
      - "o lote em voo termina e deixa a chave ligada no PLC; ninguem pede abrir de novo"
      - "variante: apos 504 a tela devolve CH_CMD para false, entao derrubaTudo nem considera a chave, e o PLC ainda aplica"
    evidence:
      - {ref: "evidence/gate1-vermelho.txt", observation: "R1, R2 e R3 falham: chaves LIGADAS depois do Abrir TODAS"}
      - {ref: "evidence/reproduction.md", observation: "capsula de reproducao, deterministico"}
    code_refs:
      - {file: "dashboard/src/js/principal/33_patamar_guiado.js", symbol: "derrubaTudo", commit: "bf729b8"}
      - {file: "dashboard/src/js/principal/31_chaves_e_bancos_painel.js", symbol: "handler de clique de #bancos (guarda CH_PEND)", commit: "bf729b8"}
  reproduction_tests: ["tests/integracao/fase4/zz_abrir_urgente.test.js#R1", "tests/integracao/fase4/zz_abrir_urgente.test.js#R2", "tests/integracao/fase4/zz_abrir_urgente.test.js#R3"]
  regression_tests: ["tests/integracao/fase4/zz_abrir_urgente.test.js#R4 (clique do operador em envio continua ignorado)", "tests/e2e/abrir_todas_demo_local.js (Demo local continua abrindo)", "tests/integracao/fase4/zz_patamar_lote_html.test.js", "tests/integracao/fase4/zz_patamar_grupos_html.test.js", "tests/e2e/escalonador_grupos_de_chaves.js"]

spec_verdict: null

change_set:
  - id: CHG-001
    kind: code
    artifact: dashboard/src/js/principal/12_simulacao_demo.js
    purpose: "estado global CH_INCERTAS/incertaCh (chave com comando que deu 504)"
    diff: fix/CHG-001.diff
  - id: CHG-002
    kind: code
    artifact: dashboard/src/js/principal/31_chaves_e_bancos_painel.js
    purpose: "POST urgente sem vaga na fila, cancelamento de ligar na fila, marca de estado incerto no 504 e window.CH_ABRE_URGENTE"
    diff: fix/CHG-002.diff
  - id: CHG-003
    kind: code
    artifact: dashboard/src/js/principal/33_patamar_guiado.js
    purpose: "derrubaTudo usa a abertura urgente com PLC real (comandadas + ligadas + incertas); Demo local inalterado"
    diff: fix/CHG-003.diff
  - id: CHG-004
    kind: documentation
    artifact: dashboard/src/versao.json e 19_historico_de_versoes.js
    purpose: "versao 1.10.235 e historico"
    diff: fix/CHG-004.diff
  - id: CHG-005
    kind: test
    artifact: tests/integracao/fase4/zz_abrir_urgente.test.js, tests/e2e/abrir_todas_demo_local.js (substitui zz_derruba_lote_em_voo.test.js, que era o todo)
    purpose: "reproducao (R1 a R3) e regressao (R4 e Demo local)"
    diff: fix/CHG-005.diff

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
Estado: **correcao pronta e validada em PLC simulado, ainda NAO aplicada nos arquivos do projeto** (politica de edicao do legado da skill: nao existe `.reversa/reversa-config.json`, que so o usuario pode criar) e **sem veredito de spec nem teste de bancada**. O bug segue `active/awaiting-human`.

- **Causa raiz (confirmed):** ver o bloco `root_cause` no front matter. `derrubaTudo` abre por um clique por chave comandada; o clique ignora chave em envio.
- **Estrategia (correcao direta):** com o PLC real, a parada de emergencia passa por `window.CH_ABRE_URGENTE`: UM `POST /lote {desligar}` por banco (o fluxo trata desligar como seguranca: passa pela quarentena e e reafirmado), sem esperar vaga na fila de envio do navegador, cancelando todo "ligar" que ainda esperava na fila; inclui chaves comandadas, ligadas (feedback do PLC) e de estado incerto (504). Fluxo antigo sem `/lote`: desliga chave a chave em paralelo. Falha final: alerta CHV-009. Demo local e o clique do operador nao mudam.
- **Change set:** CHG-001 a CHG-005 (diffs em `fix/`). Artefato candidato: `fix/medidor_gerador_v1.10.235.html`.
- **Prova vermelho para verde:** `evidence/gate1-vermelho.txt` (1.10.234: 3 falham) e `evidence/gate2-verde.txt` (1.10.235: 4 de 4). Regressao: unitarios/propriedades/build/catch_vazio 92 de 92; e2e Demo local 3/3, grupos 7/7, tracejado 7/7; integracao 62 de 62 (so o TODO DR-1 antigo).
- **Veredito de spec (recomendacao, decisao do Reginaldo):** `spec-correta`. A spec (`MANUAL_GUIADO_v0.5.md`, item 3) ja define o comportamento certo; o codigo divergiu. Nenhum adendo necessario. Pendente de confirmacao humana.
- **Nao provado:** PLC e ET200 reais; a corrida de milissegundos em que um "ligar" ja enviado por outra conexao chega ao fluxo depois do desligar (residual documentado); o degrau de 0 % com gerador real.
- **Fica de fora:** nova tentativa apos 504 (BK-PLC-04), rearme do FB mae em FALHA (BK-FBV-01), estimativa de duracao do plano (BUG-20261201-6427), BUG-BOGP, BUG-OYRK; a descida planejada do perfil gas/biometano (`descarregaPerfil`) continua por cliques.
- **Para fechar (closure_policy local-software):** (1) Reginaldo confirma o veredito `spec-correta`; (2) teste de bancada do 1.10.235 com carga desacoplada; (3) aplicar a mudanca no repositorio (liberar `.reversa/reversa-config.json` ou decidir pela via do projeto) e gravar `DONE.md`.

## Agent Notes
Nao corrigir sem plano e OK do Reginaldo (regra do projeto). Ideia para o fix (nao aplicada): o caminho de emergencia nao deve passar pela guarda CH_PEND; reenviar o desligar das chaves em voo assim que o envio terminar, ou mandar um lote de desligar que ignore CH_PEND. Relaciona-se com BK-PLC-04 e BK-FBV-01 (backlog). Proposta de taxonomia: nenhuma. Severidade e prioridade propostas na varredura de 01/12/2026 e confirmadas pelo Reginaldo ao aceitar o registro.
