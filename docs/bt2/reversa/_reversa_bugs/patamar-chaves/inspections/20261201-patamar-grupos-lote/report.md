# Inspeção em profundidade: Patamar, grupos de chaves e comando em lote (medidor 1.10.234)

Skill: `reversa-depth-inspection` (Sandeco, Reversa 1.3.6), seguida à mão neste espaço isolado. Data: 01/12/2026. Commit inspecionado: `0e87606`. Só diagnóstico: nada foi corrigido e os 4 candidatos foram aceitos pelo Reginaldo e registrados em `../../bugs/` (ver `generated/index.md`).
Execução das lentes: em sequência pelo mesmo agente (a skill permite quando não há subagentes paralelos). Lente condicional de segurança/autorização: **não ativada** (sem sinal no mapa; a guarda D3 do fluxo não mudou). Lentes de desempenho, configuração e observabilidade foram cobertas dentro das seis obrigatórias.

## 1. Mapa da feature

| Camada | Itens |
|---|---|
| Specs (efetivas) | `docs/bt2/modulos/MANUAL_GUIADO_v0.5.md` (Abrir TODAS, Patamar Guiado), `docs/bt2/contratos/CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md`, `docs/bt2/modulos/ESCALONADOR_SUBDEGRAUS_v0.1.md`, `ESCALONADOR_GRUPOS_DE_CHAVES_v0.1.md`, `ESCALONADOR_COMANDO_EM_LOTE_v0.1.md`, `docs/bt2/ensaio/ANALISE_TESTE_BANCADA_2026-11-30.md` |
| Código (medidor) | `dashboard/src/js/principal/33_patamar_guiado.js` (`aplica`/`passoFn`, `planoDe`, `derrubaTudo`, `loteOn`, `tamGrupo`), `31_chaves_e_bancos_painel.js` (`CH_LOTE`, clique da chave, `CH_PEND`), `dashboard/modulos-fonte/fbs_virtuais_v0.13.js` (FB mãe: ESCALONANDO, CONFIRMANDO, FALHA) |
| Código (fluxos) | `nodered/flows/bt2/chaves-56-api-v3.14.json`, `chaves-400-api-v3.13.json` (`valida lote`, fila, `monta escritas`, `confere leitura x escrita`, `reserva de capacidade`); geradores `nodered/gerador/gerar_lote_v0.2.py` e `gerar_lote_janela_v0.1.py` |
| Código (PLC, só leitura) | `plc/bt2/entrega_et200_v0.7`, `entrega_1200_v0.17` (`fb101_*`, `fb100_setupChaves`, supervisão do retorno) |
| Testes | `tests/e2e/escalonador_grupos_de_chaves.js`, `patamar_sugerir_e_tracejado_10s.js`; `tests/integracao/fase4/zz_lote.test.js`, `zz_lote_janela.test.js`, `zz_patamar_lote_html.test.js`, `zz_patamar_grupos_html.test.js`; `tests/fb/fbs_virtuais.test.js` |
| Dados | `localStorage` do medidor (`G.esc`), caches do fluxo (`chv56_live`, `chv56_quar`, fila), DB3000/DB3100 no 1515 |
| Bugs já conhecidos | Registro do projeto (backlog): BK-PLC-03, BK-PLC-04, BK-FBV-01, BK-VERS-01 (`BACKLOG_FORA_DE_ESCOPO.md`). Registro Reversa: nenhum. |
| Fonte auxiliar (histórico git) | A área concentra as últimas versões do medidor (1.10.232 a 1.10.234 no mesmo dia) e dos fluxos de chaves (v3.7 a v3.14): sinal de área instável |

## 2. Achados por lente

### Estados de erro e edge cases

- **F-ERR-01** · severidade **alta** · confiança **alta** · **CONFIRMADO por reprodução** · `promoted_to: BUG-20261201-RH3K`
  **"Abrir TODAS" (e a parada por DSE sem resposta e o degrau de 0 %) não abrem as chaves que têm comando em voo; com o lote isso dura até 6 s e atinge até 3 chaves.**
  - Esperado (spec): `MANUAL_GUIADO_v0.5.md` item 3: o botão "abre todas as chaves comandadas nos dois bancos, sem esperar o plano; é o mesmo ato da proteção 'DSE cai...'".
  - Real: `derrubaTudo()` (`33_patamar_guiado.js:296`) clica UMA vez em cada chave comandada; o clique (`31_chaves_e_bancos_painel.js:741-743`) retorna com "Comando anterior desta chave ainda em envio" se a chave está em `CH_PEND` e o envio tem menos de 12 s. Um lote mantém até 3 chaves em `CH_PEND` pelo tempo do POST (até a janela de 6 s do lote). Nada reabre essas chaves depois.
  - Evidência: `tests/integracao/fase4/zz_derruba_lote_em_voo.test.js` (marcado `todo: BK-LOTE-01`): lote de 3 chaves com PLC lento, clique de "abrir" 300 ms depois: **as 3 chaves terminaram LIGADAS no PLC** (`[1,2,3]`).
  - Observações: a causa existe desde o clique chave a chave (guarda de 12 s); o lote e as janelas maiores (233/234 e fluxos v3.14/v3.13) aumentam o tempo e o número de chaves expostas. As proteções do PLC por perda de comunicação (FB101 zera `CbLigar`, vigia do HTML) não cobrem falha do DSE nem o degrau de 0 %.
  - Sinais: `operational-risk`. Carga de potência desacoplada nos testes de bancada reduz o risco; com gerador acoplado seria carga ligada depois de um pedido de parada.

- **F-ERR-02** · severidade **média** · confiança **média** (prova estática, caminho causal completo; não reproduzido em execução) · `promoted_to: BUG-20261201-BOGP`
  **Um novo "Aplicar" enquanto um grupo está em voo deixa chaves do novo plano sem comando.**
  - Caminho: `lotaGrupo` chama `CH_LOTE`, que devolve `false` se qualquer chave do grupo está em `CH_PEND` (`31:786`); o plano B (`clicaGrupo`) clica, e o clique ignora a chave em envio (mesma guarda `31:741-743`). A chave é pulada em silêncio (só uma mensagem de 3 s) e o plano segue.
  - Evidência de que ocorre na prática: no log de 17/11 houve 4 cliques em "Aplicar" em 1,6 s (18:17:39.823, 18:17:39.975, 18:17:41.225, 18:17:41.423; `bt2_logs_20261130_212742.md`, linhas 1171 a 1174).
  - Esperado: o Patamar termina na seleção sugerida (`ESCALONADOR_GRUPOS_DE_CHAVES_v0.1.md`, Regras).

- **F-ERR-03** · severidade **média** · confiança **alta** · **já registrado no backlog (BK-PLC-04)** · `promoted_to: null`
  Um grupo que falha (504, 409, 503) reverte as chaves na tela, mas o Patamar segue para o grupo seguinte sem repetir: a seleção final fica incompleta. É a mesma família do achado de 30/11.

- **F-ERR-04** · severidade **alta** · confiança **alta** · **já registrado no backlog (BK-FBV-01)** · `promoted_to: null`
  Depois de FALHA do FB mãe, nada é recalculado até `rearma()` (`fbs_virtuais_v0.13.js`, `falhaExec`), nem o degrau de 0 %. A 1.10.234 reduz a chance de chegar lá, não muda esse comportamento.

### Concorrência e consistência

- **F-CONC-01** · severidade **média** · confiança **média** (aritmética sobre o código; depende de PLC lento) · `promoted_to: BUG-20261201-6427`
  **A duração estimada do plano não acompanha a duração real, e o FB mãe julga a etapa com base na estimativa.**
  - A estimativa usa 0,7 s por grupo no lote (`33_patamar_guiado.js:200`, `tCmdS`). A janela real de cada grupo pode chegar a 6 s (fluxos v3.14/v3.13).
  - O FB mãe passa a CONFIRMANDO quando `dt >= planoS` (`fbs_virtuais_v0.13.js:169`) e declara FALHA 20 s depois (`:55`, `:175`). Exemplo: 6 grupos, 6 s cada = 36 s reais; estimativa de 8,5 s mais 20 s = 28,5 s: FALHA com comandos ainda em andamento, e o Auto para (cascata de 30/11).
  - O cronômetro da etapa só espera o plano se há sub-degraus (`:231`, `escAte=pl.nSub>1?...:0`), e também pela estimativa.
  - Esperado: o FB mãe só julgar depois que os grupos terminarem.

- **F-CONC-02** · severidade **baixa** · confiança **alta** · `promoted_to: BUG-20261201-OYRK`
  `CH_LOTE_USAVEL()` (`31:780`) é global: um 404 de UM banco (fluxo antigo só nele) desliga o lote nos dois bancos, inclusive no que tem a rota; o Patamar cai no plano B com no máximo 2 por grupo. É seguro, mas faz perder o ganho sem aviso claro.

### Contratos e integrações

- Contrato do lote (`CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md`) conferido contra `CH_LOTE`: índices 1 a N, listas, tudo ou nada, 404 tratado, 409/503/504 revertem. **Sem divergência.** A janela de 6 s respeita o watchdog (8 s) e o tempo limite do POST da tela (10 s); o gerador trava isso.
- Resposta 409 `ESTADO_MUDOU` e `CANCELADO_POR_DESLIGAR`: caem no `catch` e revertem. Ok.
- Dependência de versão: o PC tem fluxos v3.7/v3.6 (sem `/lote`); o medidor trata, mas o ganho depende de importar v3.14/v3.13 (BK-VERS-01). Não é defeito do código.

### Conformidade com a spec

- O corte em grupos (`rodaBanco`) mantém a ordem "desliga primeiro, depois liga" e a regra "liga antes, desliga depois" entre passos (`ESCALONADOR_SUBDEGRAUS_v0.1.md`). **Conforme.**
- A janela "ligar→desligar" de 1 s deixa de ser garantida quando os grupos do passo anterior demoram mais: os passos do mesmo banco andam em fila. Comportamento novo, não é divergência observada.

### Fluxo de dados

- `G.esc` no `localStorage`: quem rodou a 232/233 mantém `espacoMs = 500` (agora é pausa entre grupos, antes era entre chaves) e ganha `grupo = 3` por padrão (`escNorm`). Benigno.
- A estimativa conta chaves que o plano vai pular por já estarem no estado certo; superestima o tempo. Benigno.

### Cobertura de testes (não vira bug; fica no relatório)

- **T-01** Não há teste automático do Patamar **com ensaio em andamento e sub-degraus em modo Node-RED real** (só Demo local e um passo só no real).
- **T-02** Não havia teste de "Abrir TODAS" com lote em voo (criado agora como `todo`).
- **T-03** Não há teste de FALHA do FB mãe com comando em voo (F-CONC-01).
- **T-04** O e2e `patamar_sugerir_e_tracejado_10s.js` falhou 1 vez em 9 execuções, sem identificar qual verificação; não reproduziu em 8 seguidas. Possível flakiness de temporização.
- O teste `zz_patamar_grupos_html.test.js` prova grupos e pausa mas usa PLC simulado sem os efeitos do ET200 real.

## 3. Resumo para decisão

| ID | Lente | Severidade | Confiança | Confirmado | Já no backlog | Candidato a bug |
|---|---|---|---|---|---|---|
| F-ERR-01 | erros | alta | alta | **sim (reproduzido)** | não (novo: BK-LOTE-01) | **sim** |
| F-ERR-02 | erros | média | média | prova estática | não | sim |
| F-CONC-01 | concorrência | média | média | prova aritmética | não | sim |
| F-CONC-02 | concorrência | baixa | alta | sim (leitura do código) | não | opcional |
| F-ERR-03 | erros | média | alta | sim | BK-PLC-04 | não (já registrado) |
| F-ERR-04 | erros | alta | alta | sim | BK-FBV-01 | não (já registrado) |
| T-01 a T-04 | testes | n/a | n/a | n/a | n/a | não (relatório) |

Critério da skill: vira bug só o achado com desvio observável, ou com prova estática de caminho causal completo e fonte clara do esperado. F-ERR-01 cumpre o primeiro; F-ERR-02, F-CONC-01 e F-CONC-02 cumprem o segundo (confiança menor).
