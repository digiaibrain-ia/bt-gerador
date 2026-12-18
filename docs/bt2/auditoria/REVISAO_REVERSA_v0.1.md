# Revisão do Reversa (`_reversa_sdd/`) — v0.1 — 14/12/2026

> **Escopo desta revisão.** Só leitura. Nenhum arquivo de produção, PLC, ET200, DSE ou Node-RED foi tocado; este relatório é o único arquivo novo.
> **Fonte do que foi revisado:** branch `claude/quirky-faraday-psgazr`, pasta `_reversa_sdd/` (82 arquivos), lida de `ERRATA.md`, `ACHADOS_PARA_SESSAO_PRINCIPAL.md`, `confidence-report.md`, `gaps.md`, `domain.md`, `state-machines.md`, `architecture.md` e `code-analysis.md` (partes). Conferido contra o repositório **atual** (`ccr-68cbfbdf-kpqokp`, já com a limpeza de 12/12).
> **Fatos aceitos sem discussão (Reginaldo, 14/12/2026):** (1) todos os blocos SCL/DB foram compilados e testados no PLC; (2) a numeração dos DBs já está atualizada no PLC (mapa: `docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx`, a mais nova).
> **Legenda de prova:** **[SIM]** = teste automático com PLC simulado, rodado nesta sessão ou registrado no repositório · **[REG]** = registro no repositório (data/arquivo) de teste de bancada ou TIA · **[REGINALDO]** = só a palavra do Reginaldo, sem registro versionado · **[SEM PROVA]** = nada prova.

## 0. Resumo em 10 linhas

1. O Reversa acertou a maior parte da **lógica**, mas errou o **estado**: tratou comentários antigos como estado atual. A ERRATA dele já reconhece isso para compilação e numeração.
2. Dos 15 achados: **0 ERRO de lógica no PLC/Node-RED**, 2 PENDENTES CONHECIDOS, 5 DOCUMENTAÇÃO DESATUALIZADA, 5 DECISÕES a documentar, 3 FALSOS ALARMES (tabela na seção 1).
3. **Descoberta mais importante (A1):** ligar um "ensaio ativo" real no `EnsaioAtivo` do FB100 **derrubaria toda a carga do ensaio** (a trava zera todos os `CbLigar`). A "correção" que o Reversa sugere (ligar a tag) seria um **erro novo**. O bit certo ainda precisa de decisão.
4. **Descoberta 2 (R-11/A9):** o Reversa descreve a guarda de capacidade (110 %, `registrar`/`recusar`) como ativa no Node-RED. Desde **03/12/2026 (BK-CAP-FB-01)** os fluxos BC56 v3.19+ e BC400 v3.18+ **não têm mais C1/C2**; a guarda de capacidade no PLC (FB) **ainda não existe**. Hoje, para BC56/BC400, a guarda está só no medidor.
5. **Descoberta 3 (A13):** o PRM-001 está **certo hoje**: no ET200 o retorno da contatora é a própria saída (`fc5_bancosEt200` v0.7). As regras R-03/R-04 do Reversa (SB some → CB cai; contator colado) existem no código, mas **não detectam nada no ET200 atual**.
6. **Conflito a resolver com o Reginaldo:** "todos os blocos compilados e testados" **não bate** com outros registros do próprio repositório e com o print do TIA de 11/12 (FB108/Patamar, FB105/106 lote, DB2100 v0.5, BC550/BC595 no PLC, FB102/103, todo o 1200, `fb109` v0.7 × v0.5 no TIA). Não afirmo nem nego: pergunto (seção 6).
7. O Reversa **não leu** `catalogo/`, `plc/bt2/entrega_*`, `variaveis/`, quase todo `docs/` e a maior parte do medidor; e citou como "vigentes" versões antigas (BC56 v3.13, BC400 v3.12, BC550/595 v1.13, registro DB53 v1.4, entrega 1200 v0.17, pacote v1.10–1.21). Hoje: BC56/400 **v3.21**, BC550/595 **v1.19**, registro **DB2100 v1.10**, pacote **v1.82**.
8. **Três erros meus** que achei durante a revisão (seção 7): o LEIA-ME do pacote v1.82 não tem o aviso "simulador NUNCA no PC de produção"; os documentos dentro do pacote citam as pastas antigas (`02_somente_bancada`…) que eu renomeei; a memória da sessão cita um gerador que eu apaguei.
9. Há textos que mandam concluir coisa falsa em **mais de 100 arquivos** (cabeçalhos SCL/DB, LEIA-MEs, roteiros, manifesto, até o `CLAUDE.md`). A correção proposta **não é editar um por um**: um registro único de estado + aviso padrão (seção 3.3).
10. Nada aqui foi executado. Todo ERRO/DOCUMENTAÇÃO exige versão nova por script e OK do Reginaldo (seção 11).

---

## 1. Tabela final dos achados A1–A15

| # | Achado (Reversa) | Classificação | Gravidade real | Prova principal |
|---|---|---|---|---|
| A1 | `EnsaioAtivo := FALSE` fixo | **PENDENTE CONHECIDO** (com a premissa do Reversa corrigida) | Média/Alta (proteção só no HTML) | BACKLOG l.99; `ANALISE_CONCLUSAO` item 5; FB100 v0.4 l.149; HTML bloqueia Setup com ensaio (`31_chaves_e_bancos_painel.js:631`); Node-RED **não** bloqueia (v3.21 `valida selecionar/salvar`) |
| A2 | Cabeçalhos "não compilado / rascunho / offsets a conferir" | **DOCUMENTAÇÃO DESATUALIZADA** (com ressalva: ver seção 6) | Média (engana leitor futuro) | Fato 1; contagem seção 3.1 |
| A3 | `fc_chamadasBancos_BT2` título v0.2 / `VERSION : 0.1` | **FALSO ALARME** para o vigente (arquivo fora do pacote) + defeito real no gerador | Baixa | `gerar_banco_v0.3.py:356-359`; o vigente é `chamadas_BC56/400_ET200_v0.1` (db2000/db3005i) |
| A4 | FB100 cita DB154/DB162, db150/db158 | **DOCUMENTAÇÃO DESATUALIZADA** | Baixa | `fb100_setupChaves_v0.4.scl` l.11,13,14,20,21,35–40; `fb101_ComEt200_v0.8.scl` l.15,23,24 |
| A5 | FC4 do ET200 fora do repositório; `Permite[i]` | **PENDENTE CONHECIDO** + doc desatualizada | Média | `fb_bancoEt200_16_v0.4` usa `Permite` (l.125); `fc5_bancosEt200_v0.7` + `fb_bancosEt200_v0.2` são "escritor único"; `ESTADO_ET200_2026-11-16.md`: remoção das networks do FC4 estava **pendente** |
| A6 | `MANIFESTO_PLC_1515_BT2.md` desatualizado | **DOCUMENTAÇÃO DESATUALIZADA** | Baixa | manifesto de 03/11 (git) diz FB100 v0.3/FB101 v0.7, DB150/DB52, "FALTA exportar" |
| A7 | Intertravamento "banco ligado" duplicado | **DECISÃO (documentar)** | Baixa/Média | texto do FB101 ("HTML só conveniência"); `f3_banco_ligar_desligar.test.js` cobre o 409 no Node-RED; **não existe teste de paridade PLC×Node-RED** (só modelo JS `plc_et200.test.js`) |
| A8 | `rTeoricoOhm` na API (sempre 0,0) | **DECISÃO (documentar)** | Baixa | contrato HTTP l.66 ainda lista o campo; FB100 v0.4 não calcula mais |
| A9 | Capacidade em modo `registrar` | **DOCUMENTAÇÃO DESATUALIZADA** (DEC-008/009 e PRM-004 superados por BK-CAP-FB-01 para BC56/BC400) | **Média** (ver 4.2) | BACKLOG l.264–266; v3.21 só carrega o JSON no cache, sem C1/C2 |
| A10 | Equivalência dos 4 fluxos | **FALSO ALARME / resolvido** — mas foi feita sobre v3.13/3.12/1.13, não sobre v3.21/1.19 | — | ver 4.1 |
| A11 | Várias versões lado a lado | **DECISÃO (documentar)** | Baixa | vigente = o que o gerador do pacote lista; `MAPA_VERSOES_FUNCOES_v0.1` só cobre o **medidor até 1.10.103** (28/10): não serve para PLC/fluxos |
| A12 | `db52_...` no SCL; manifesto/roteiros; pendências 12–14 | **DOCUMENTAÇÃO DESATUALIZADA** | Baixa | seção 5.3 e 3.2 |
| A13 | PRM-001 × `fb_supervisaoChaves16` | **FALSO ALARME** (PRM-001 correto hoje) — mas **regras do Reversa R-03/R-04 ficam inertes** | Média (leitura errada do que está protegido) | `fc5_bancosEt200_v0.7` l.8–12 e `auxBC56[i] := "Resistencia n"` |
| A14 | Robô/modo dev no HTML de produção | **DECISÃO (documentar)** | Baixa | `40_robo_operador_secreto.js` l.8 e l.489: só com Demo ligado, nunca em modo real; `39_dev_observacao.js` só publica depois da senha do Demo |
| A15 | Simulador × pacote | **DECISÃO (documentar)** + **ERRO MEU** na v1.82 (aviso sumiu) | Média | simulador **vai** no pacote, na pasta "somente bancada", com trava em tempo de execução `BT2_BANCADA=0` (padrão); ver 5.4 |

Nenhum achado é "ERRO de lógica". Os erros reais que encontrei estão na seção 7 (meus) e na 4 (do Reversa).

---

## 2. Detalhe por achado (só o que muda a conclusão)

### A1 — `EnsaioAtivo`
- **Existe hoje um bit de "ensaio ativo"?** **Não.** O estado do ensaio (iniciado/pausado/fim) vive **só no navegador** (`T.started`/`T.fim` no medidor). Nada no PLC o espelha.
  - `preenchValido` (DB2100) significa "snapshot gravado" — **não** "ensaio em curso".
  - `etapaNSalva` = degrau salvo.
  - `ledManual` (DB2000) é o `GeradorOperando` do FB100 (gerador operando) — outra coisa.
  - `pat.ativo` (DB3008/3108, FB108) é "Patamar conduzido pelo PLC" — **rascunho, não instalado** (BK-PAT-03/04), e também não é "ensaio".
- **O Node-RED bloqueia selecionar/salvar durante o ensaio?** **Não.** `valida selecionar` (v3.21) exige: índice 0–13, `LigarBanco = TRUE`, chave habilitada. `valida salvar` exige: `confirmado:true`, chave selecionada, DB3002 lido há < 5 s, tensão 1–3. Nenhuma olha ensaio. O bloqueio existe **só no HTML** (`btSetup`: "Setup bloqueado: há um ensaio em andamento"). Um POST direto, outra aba ou outro cliente passa. É o BK-AUD-04 de sempre.
- **Qual DB/campo ligar no lugar do `FALSE`?** **Nenhum dos existentes — e a pergunta está mal posta.** Em `fb100_setupChaves_v0.4.scl` l.149: `IF #EnsaioAtivo THEN` → `CbLigar[i] := FALSE` para **todas** as chaves. Se alguém ligar um "ensaio ativo" verdadeiro ali, **o PLC corta a carga no meio do ensaio** (o Patamar/Lote usam essas mesmas chaves). O comentário original (21/10) falava em "ensaio em andamento" como se Setup e ensaio fossem exclusivos; hoje o ensaio **é** o uso das chaves.
- **Correção proposta (nada executado):** decisão do Reginaldo entre (a) manter o PLC como está e fechar a lacuna no Node-RED (rejeitar `selecionar/salvar` com ensaio ativo — exige o Node-RED saber o estado do ensaio, que hoje só o HTML sabe); (b) criar no FB100 uma trava **só do Setup** (ex.: ignorar `ChaveSelecionada`/`ComandoSalvar` quando um bit "ensaio em curso" estiver TRUE), em **versão nova** (FB100 v0.5 + `chamadas_*`), com o bit gravado pelo medidor/Node-RED num campo novo (mudança de PLC → backup + OK); (c) aceitar o risco com carga desacoplada e registrar como decisão. **Não** ligar a tag no `EnsaioAtivo` atual.
- **Registrar:** `BK-ENS-01` (seção 8).

### A5 — FC4 / `Permite[i]`
- `fb_bancoEt200_16_v0.4` **usa** `Permite[i]` (`_sup.Permite[#i]`, l.125) e a saída só liga com `ComOk AND LigarBanco AND SeletoraEntrada AND NOT _bloq AND Permite`.
- Mas o **cabeçalho do próprio v0.4** (l.10 e l.16) ainda diz "BC56 e BC400 seguem no FC4 atual" — **desatualizado**: desde `fc5_bancosEt200` v0.6/v0.7 + `fb3_bancosEt200` v0.2, o `fb3` é o "escritor único" das saídas `Resistencia n` e `Ligar Banco`, e o roteiro manda **apagar** do FC4 as networks que escreviam essas saídas.
- **Não há export do FC4** no repositório. `ESTADO_ET200_2026-11-16.md` deixa "Remover do FC4/1500 o que escrevia as saídas… (escritor único)" como **pendente**. **Não existe registro de que foi feito.** Pergunta ao Reginaldo: o FC4 foi esvaziado ou apagado? Se não foi, dois escritores disputam a mesma saída.

### A13 — PRM-001 × `fb_supervisaoChaves16`
- Código ativo (`fc5_bancosEt200_v0.7.scl` l.8–12 e bloco "1 de 3"): `"ibancosEt200".auxBC56[i] := "Resistencia 16+i-1"` — o "contato auxiliar" lido é a **própria saída**. O texto diz: *"Ainda NÃO existe o sinal real do contato auxiliar… a proteção 'sem retorno por 2 s' e 'contator colado' fica SEM SENTIDO nesta fase."*
- Logo o **PRM-001 está certo hoje** (ET200: retorno = própria saída; só a 1200 teria contato auxiliar real). `fb1_supervisaoChaves16` está "em uso" (planilha v7.8, confirmado 09/12) **mas alimentado com a saída**, então `FalhaRetorno`/`ContatorColado` **não disparam** por contatora presa.
- O que **continua verdadeiro** para o ET200: queda de vida do 1515 derruba tudo (R-01, PRM-001: bancada 16/11 **[REG]**), e `Permite` bloqueia chave desabilitada.
- **Mudar:** `domain.md` R-03/R-04 ✔ no código, ✘ efeito hoje; escrever "inerte no ET200 até existir o contato auxiliar real".
- **A bancada de 06/11 ("a chave ligou sozinha ao voltar o SB")** do achado foi no ET200 real **[REG: `ESTADO_BANCADA_2026-11-14.md`]** — mas é anterior ao `fb1`; o comportamento atual com retorno = saída **não** foi registrado.

### A15 — simulador × pacote
- **O pacote de implantação NÃO exclui o simulador.** Os geradores que conferi (v1.76, v1.81, v1.82) e o `LEIA-ME_ENTREGA_v0.2` o colocam em `02_somente_bancada/simulador-dse-demo-v7.json` (a pasta se chama assim desde as entregas antigas) (e `amostras_simulador_v0.7.html` em desenvolvimento). A proteção é **dupla**: (1) aviso em texto ("NUNCA no PC de produção" em `HANDOFF_IMPLANTACAO_v0.6`, `IMPLANTACAO_ROTEIRO_v0.10` e `LEIA-ME_ENTREGA_v0.2`; não reconferi os demais); (2) **trava em tempo de execução**: a aba do simulador nasce com `BT2_BANCADA = 0`; sem `=1` ele "NÃO liga nem comanda o PLC" (`simulador-dse-demo-v7.json`; teste `f9_simulador_bancada` sobe a aba com `BT2_BANCADA:'1'`; `t0_trava_producao.test.js`).
- Pela regra do CLAUDE.md ("nunca vai para o PC de produção") o mais seguro seria **tirá-lo do zip padrão** e gerar um zip "bancada" separado. Isso é decisão do Reginaldo. **Não há verificação automática no gerador do pacote** — o Reversa estava certo nesse ponto.
- **Erro meu:** o `leia-me_primeiro.txt` do v1.82 diz só "somente_bancada = só para o banco de teste" (seção 7).

---

## 3. Causa raiz — texto do repositório que contradiz os fatos

### 3.1 Cabeçalhos de SCL/DB (contagem feita nesta revisão, `grep`)
Arquivos `.scl/.db` com "rascunho / não compilado / a conferir / conferir":

| Pasta | Com aviso / total | Observação |
|---|---|---|
| `plc/bt2/entrega_et200_v0.7` | 11 / 13 | inclui `fb100 v0.4`, `fb101 v0.8`, `db3000/3100 v0.3`, `fc5`, `fb1/2/3`, `db38/39` |
| `plc/bt2/tempo_etapas_v0.7` | 3 / 5 | LEIA-ME: "RASCUNHO. Não compilado" — mas `fb109_tempoEtapas_v0.5` **está** no print do TIA de 11/12 e a planilha v7.8 diz "em uso" |
| `plc/bt2/diagnostico_cb_v0.1` | 7 / 7 | LEIA-ME: "RASCUNHO… não testado no 1515" — `fb107_diagCb_v0.4` **está** no print do TIA e a planilha diz "já instalada" |
| `plc/bt2/patamar_plc_v0.4` | 3 / 3 | **não** aparece no TIA (ver seção 6) |
| `plc/bt2/entrega_lote_v0.1` | 2 / 2 | rascunho 21/11, **não** aparece no TIA |
| `plc/bt2/bancos_cargas` (DBs/FBs/chamadas históricas) | 30+ | metade é histórico (v0.2/v0.3 antigos) |
| `plc/bt2/comunicacao_et200` | 25 | histórico do ET200/1200 |

**Nomes antigos dentro de SCL/DB** (`db52_`, `db150_`, `DB154`, `DB162`, `DB155`, `DB163`, `db158_`): 41 arquivos. Os que importam (estão no pacote 03_plc/1515): `fb100_setupChaves_v0.4.scl` (l.11,13,14,20,21,35–40), `fb101_ComEt200_v0.8.scl` (l.15,23,24), `db3000_BC56_Chaves_v0.3.db` e `db3100_BC400_Chaves_v0.3.db` (l.9: "mesmo papel do db150…"), `chamadas_BC56/400_ET200_v0.1.scl` (l.4: "CONFERIR o nome do DB… no TIA" — esse "conferir" provavelmente já foi feito; ver planilha). O **fc_chamadasBancos_BT2 v0.1/v0.2** e `chamadas_BC*_v0.2/v0.3` (pasta `bancos_cargas`) usam `db52_BancoTeste2_DSE` — e **não são mais os vigentes** (o 1515 usa `chamadas_*_ET200`, com `db2000`).

### 3.2 Documentos
| Texto | Onde | O que diz de errado/desatualizado | Correção proposta (versão nova, por script) |
|---|---|---|---|
| **`CLAUDE.md`** | "Ordem da atualização" item 2 ("Etapa 1 do PLC: renumerar DBs") e item 5 (`CHECKLIST_BANCADA_v0.1.md`) | descreve a renumeração como futura; o checklist atual é v0.8 | **Precisa do OK do Reginaldo** (é regra do projeto). Sugestão: marcar item 2 como "feito (14/12/2026, Reginaldo)" e apontar `CHECKLIST_BANCADA_v0.8.md` |
| `plc/bt2/MANIFESTO_PLC_1515_BT2.md` (03/11) | FB100 v0.3/FB101 v0.7/DB150/DB52 "OK / FALTA exportar" | estado do PLC de 03/11 apresentado como atual | `MANIFESTO_PLC_1515_BT2_v0.2.md` gerado do **registro de prova** (3.3) + aviso "v0.1 = histórico 03/11" |
| `docs/bt2/ANALISE_CONCLUSAO_2026-11-10.md` §2, §3, §4 | "não compilado no TIA", "não provado: compilação" | só vale para 10/11 | Não editar: criar `ANALISE_CONCLUSAO_2026-12-14_v0.2.md` e pôr aviso de topo no antigo ("histórico, superado por…") |
| `docs/bt2/migracao/IMPLANTACAO_ROTEIRO_v0.10/v0.11` | "Etapa 1: renumerar", "rascunhos, não compilados", "entrega 1200" | descrevem a renumeração como a fazer e citam o 1200 (removido em 12/12) | `IMPLANTACAO_ROTEIRO_v0.12` |
| `HANDOFF_IMPLANTACAO_v0.6–0.8`, `HANDOFF_TI_v0.2–0.5`, `LEIA-ME_ENTREGA_IMPLANTACAO_v1.5–v1.81` (≈70 arquivos) | idem + pastas antigas | histórico | **não editar**: um `docs/bt2/migracao/LEIA-ME_HISTORICO.md` dizendo "tudo aqui é histórico; o vigente é o pacote atual" |
| `docs/bt2/promessas/PRM-001` | "1200 não verificada (nunca compilou)"; "Não provado: a 1200 v0.17" | a 1200 foi **removida** do repositório em 12/12 a pedido do Reginaldo; "nunca compilou" contradiz fato 1 **se** o fato incluir a 1200 (pergunta 1) | `PRM-001` v2: tirar a parte da 1200 (ou marcar "assunto reiniciado do zero") e manter o resto (ET200 ✔, retorno provisório ✔) |
| `PRM-004`, `DEC-008`, `DEC-009` | citam C2/C2b em `chaves-56 v3.10/chaves-400 v3.9` | superados por **BK-CAP-FB-01 (03/12)** para BC56/BC400 | acrescentar "SUPERADA em BC56 v3.19+/BC400 v3.18+ (BK-CAP-FB-01); vale em BC550/595 v1.19" |
| `BACKLOG_FORA_DE_ESCOPO.md` | l.84 ("FB101: confirmar `CbLigar` zerado…"), l.98 ("Tipo `Remote`… a confirmar no TIA"), l.249 (BK-PAT-03 PLCSIM sobre o SCL "compilado") | vários itens "a confirmar no TIA" que o fato 1 pode ter fechado; BK-PAT-03/04 contradizem se o FB108 foi compilado | **perguntar item a item** (seção 12); depois um bloco "FECHADO em 14/12" por script |
| `docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx` | `Mapa_BT2` col. "Hoje no PLC" = números antigos; aba `Bancos`: "no PLC (DB150)", BC595/BC550 "A CRIAR"; aba `ET200`: BC595/550 "A CRIAR"; `PLC_Carga_1200`: "PRÉVIA ESPECULATIVA" | a coluna "Hoje" ficou como plano | v7.9: coluna "Hoje" = novos números, coluna "Confirmado em" + "Quem" |
| `docs/bt2/plc/REGRA_NUMERACAO_DB_BT2.md`, `PLANO_NUMERACAO_BLOCOS_PLC.md`, `REGISTRO_FLOW_CHAVES_BC56_DB150.md` | falam de DB150/DB52 como atuais | não conferi linha a linha | marcar "histórico" |
| `plc/bt2/gerador/LEIA-ME.md` l.22 | "Nada foi compilado no TIA… offsets calculados" | desatualizado | `LEIA-ME` novo |
| `memória da sessão` (fora do repositório) | cita `gerar_dev_sem_banco_v0.1.py` | apaguei esse gerador em 12/12 | corrigir na memória (seção 7) |

### 3.3 Pendências 12, 13 e 14 da aba `Pendencias` (v7.8, iguais às da v7.3)
| # | Texto | Situação na planilha | Situação real |
|---|---|---|---|
| 12 | PEEK/POKE com DB dinâmico na 1214FC | "ABERTA — conferir ao compilar" | **Sem registro.** Se o fato 1 inclui a 1200, está resolvida **[REGINALDO]**; senão segue aberta. Em qualquer caso é assunto do PLC de carga (1200), que o Reginaldo mandou reiniciar do zero. |
| 13 | ID da conexão S7, conexões livres, proteção de acesso da 1214FC | "ABERTA — o Reginaldo chama o assunto depois" | **Sem registro.** Para o **ET200/1515**: `ID_Conexao := W#16#0 /* A PREENCHER */` ainda aparece em `chamadas_BC56_ET200_v0.1.scl` l.6 (placeholder). O bloco foi compilado e testado; o ID real não está versionado. |
| 14 | Números de FB/FC do 1200 | "ABERTA" | **Sem registro**; assunto 1200 reiniciado. |

Resposta: **as três estão "abertas" no papel e nenhuma tem registro de fechamento**. Se o Reginaldo confirmar que fecharam, a v7.9 grava a data. Se o 1200 voltar como assunto, nascem de novo no plano novo.

### 3.4 Registro versionado da prova no PLC (proposta)
Um **único** arquivo novo, por script (`scripts/docs/gerar_registro_prova_plc_v0.1.py` → `docs/bt2/plc/REGISTRO_PROVA_PLC_v0.1.md`), com uma tabela editável só pelo Reginaldo/TI:

| Campo | Exemplo |
|---|---|
| Data | 14/12/2026 |
| CPU / projeto | 1515F (qual MLFB? pendência do `ANALISE_CONCLUSAO` §5) · ET200 IM151-8 (`Gerador_BC015`) |
| Versão do TIA | (preencher) |
| Bloco / DB | `fb100_setupChaves` · `db3000_BC56_Chaves` … |
| Versão do arquivo | v0.4 · v0.3 … |
| Compilou? (0 erros, n avisos) | sim/não |
| Teste executado | nome + resultado (ex.: "ET200: vida do 1515 cai → saídas caem") |
| Quem / como confirmou | Reginaldo, print do TIA, bancada com carga desacoplada |
| Evidência | caminho do print/export (sem IP/senha) |

E um **aviso padrão** em cada `.scl/.db` do pacote, gerado pelo script do pacote, **sem editar os arquivos-fonte**: `// Estado: ver docs/bt2/plc/REGISTRO_PROVA_PLC_v0.1.md. Comentários "RASCUNHO/não compilado" abaixo são históricos.` Assim ninguém conclui "não testado" lendo só o arquivo.

---

## 4. O que o Reversa afirmou errado ou sem prova

### 4.1 Versões "vigentes" erradas
| Reversa | Real hoje | Evidência |
|---|---|---|
| chaves-56 **v3.13**, chaves-400 **v3.12** (leu e comparou) | **v3.21** (v3.19 de rollback) | `nodered/flows/bt2/`; mudanças 3.14–3.21 incluem reescrita, janela do lote, sem C1/C2, sem quarentena em habilitar |
| chaves-550/595 **v1.13** | **v3.19** (a pasta do pacote usa `chaves-550/595-api-v3.19`; as v1.19 ainda existem no repositório, mas não vão no pacote) | pacote v1.82 `01_nodered/importar` |
| registro DB53 **v1.4** ("qual está ativo?", G7) | **DB2100 v1.10** (DB53 foi renumerado para DB2100; v1.4 apagado em 12/12) | planilha Mapa_BT2; BK-NS-02 (v1.13 aguardando OK) |
| `entrega_1200_v0.5…0.17`, `fb104_Com1200Espelho` | **removidos em 12/12** (pedido do Reginaldo) | commit `3d2b13b` |
| pacote `gerar_pacote_implantacao_v1.10..1.21` | **v1.82** (único gerador que sobrou) | `scripts/pacote/` |
| `fc_chamadasBancos_BT2` como chamada do 1515 | `chamadas_BC56/400_ET200_v0.1` (db2000/db3005i/db3004i) | `plc/bt2/entrega_et200_v0.7/PLC_1515/` |
| "50 módulos JS do medidor" | **41** arquivos em `dashboard/src/js/principal` (contagem desta revisão; não sei como o Reversa chegou a 50) | `ls` |
| medidor | **1.10.263** | `dashboard/src/versao.json` |
| `docs/padroes/MAPA_VERSOES_FUNCOES_v0.1.md` como mapa de versões | só medidor ≤ 1.10.103 (28/10); **não lista PLC/fluxos** | leitura do arquivo |

### 4.2 Regras R-01…R-22 de `domain.md`
| Regra | Veredito | Por quê |
|---|---|---|
| R-01 vida do 1515 (2 s) | ✔ **[REG]** bancada 16/11 | PRM-001 |
| R-02 vida do ET200 (3 s) | ✔ no código (`tVida`, FB101 l.244–258); valor `TempoVida` depende da chamada — **não conferi o número** | |
| R-03 SB some → CB cai | ✔ código, ✘ **efeito no ET200 hoje** (retorno = saída) | A13 |
| R-04 contator colado | idem | A13 |
| R-05, R-06, R-07 | ✔ código FB100 v0.4 (`R = V²/(kW·1000)` l.182) | |
| R-08, R-09 (vigia 30 s) | ✔ (`WD_HTML_S = 30`) | |
| **R-10** 504 + quarentena 10 s | ⚠ **parcialmente desatualizada**: v3.19+ reescrevem (até 2×) antes do 504; **habilitar** não entra mais em quarentena (v3.21, janela 6 s); a quarentena por variável ainda existe para o que fica "incerto" (`monta escritas`/`confere leitura`). Não mapeei rota a rota. | `chaves-56-api-v3.21.json`; `zz_rapido_v321` [SIM] |
| **R-11** capacidade 110 % no Node-RED (C2) | ✘ **FALSA para BC56 v3.19+/BC400 v3.18+** | BK-CAP-FB-01 (03/12): "Fluxos… já saem sem C1/C2"; FB de capacidade no 1515 **pendente**. Hoje a guarda é o medidor (BK-AUD-04). Vale ainda em BC550/595 v1.19 |
| R-12 DSE cai → derruba chaves (DEC-010) | ✔ DEC; **mora no medidor (FB mãe virtual)**, não no PLC | |
| R-13 sugerir só com cronômetro parado (DEC-005) | ✔ | |
| R-14 tolerância 3 pontos (DEC-003) | ✔ no medidor; a ferramenta `registro_tempos_chaves_v0.13` usa 2,5 pts (é ferramenta de medição, não regra de ensaio) | |
| R-15…R-20 | não contraditas; **não reconferi** uma a uma | |
| R-21, R-22 | ✔ CLAUDE.md | |
Também: o domínio diz "BC56 e BC400: 13 chaves; BC550: 12; BC595: 18" — ✔; mas **BC550/BC595 ainda não têm DB/ET200 confirmados no PLC** (planilha "A CRIAR"), então "regras do BC595" são **só do código/simulado**.

### 4.3 Itens 🟢 que são inferência
- `state-machines.md` §1 RNC, §2 FB101, §3 supervisão: 🟢 no código, mas §3 depende de A13 (inerte no ET200).
- `architecture.md` "HTML ⇄ Node-RED `/api/dev/*`": o modo DEV "sem Ligar banco" foi **cancelado e removido** (12/12); `/api/dev/*` do medidor não existe mais nas versões atuais (v3.21). Outras rotas `/api/dev/log-evento` (dev-logs) continuam.
- `confidence-report`: "nodered-chaves-api 🟢 equivalência nos 4" — vale para as versões lidas (v3.13/3.12/1.13), **não** para v3.21/v1.19.
- `code-analysis.md`/R-11: capacidade (acima).
- ADRs: o arquivo `adrs/005-fail-safe:-005.md` tem `:` no nome: **não faz checkout no Windows** (notebooks). Renomear na origem.
- "Registro de prova ausente" (ERRATA): **parcialmente falso**. Existem registros de bancada versionados: `ESTADO_BANCADA_2026-11-14.md` ("o que foi provado em bancada"), `ESTADO_ET200_2026-11-16.md` ("Compila (FB2 v0.4, FB3, FC5 v0.6)… provado online"), PRM-001 (bancada 16/11). O que **falta** é um registro que cubra o 1515 e as versões atuais.

### 4.4 O que ele não leu (e eu também só li em parte)
Não lidos pelo Reversa (confirmado no `confidence-report`): `catalogo/`, `plc/bt2/entrega_*`, `plc/bt2/variaveis/`, quase todo `docs/`, 50 módulos JS, testes não executados.
**Esta revisão cobriu só o necessário para classificar A1–A15** (FB100, FB101, `fb_bancoEt200_16`, `fc5`, planilha v7.8, fluxo BC56 v3.21, simulador, medidor nos pontos citados, BACKLOG, DEC-008/009, PRM-001/004, ESTADO_ET200). **Não** li: `catalogo/*`, `variaveis/*` além de um `grep`, os módulos JS inteiros, nem rodei o Reversa de novo.

---

## 5. Atenção especial (respostas diretas)

### 5.1 A1 — resumo: ver seção 2. Resposta curta: **não há bit; o Node-RED não bloqueia; não ligar `EnsaioAtivo` (derruba a carga).**
### 5.2 A13 — resumo: **ativo hoje: retorno = própria saída** (PRM-001 certo).
### 5.3 A12 — `db52_BancoTeste2_DSE` no SCL
- **Não foi mantido de propósito.** Vem de arquivos gerados **antes** da renumeração (`fc_chamadasBancos_BT2` de 03/11, `gerar_banco_v0.3.py`), e dos **comentários de parâmetro** do FB100 v0.4 (`// CONFIRMADO: db52_…ledManual = TRUE`, l.35–40).
- Os arquivos **vigentes** do 1515 (`chamadas_BC56/400_ET200_v0.1`) já usam `"db2000_BancoTeste2_DSE"`, `db3005i_…`, `db3004i_…`, `db3002_…`.
- O nome do DB no SCL é **simbólico**: no TIA, o que vale é o nome que o PLC tem (planilha Mapa_BT2 → `db2000_…`). Ou seja: **documentação desatualizada**, sem risco de lógica.
- O FC100 e o OB1 do 1515 **não estão no repositório** (G3 continua válido).
### 5.4 A15 — resumo: ver seção 2.
### 5.5 A5 — resumo: ver seção 2.

---

## 6. Conflito entre o fato 1 ("TODOS compilados e testados") e o resto do repositório

Não discuto o fato. Registro **o que contradiz** para o Reginaldo decidir se "todos" quer dizer "todos os que estão no PLC hoje":

| Bloco | O que o repositório / sessão diz | Contradiz "todos"? |
|---|---|---|
| FB108 Patamar no PLC + db3008/db3108 (`patamar_plc_v0.4`) | BACKLOG BK-PAT-03 ("rodar A1–A11 contra o SCL **compilado**"), BK-PAT-04 (bancada), BK-PAT-06 ("depende de compilar e validar o FB108"); **não está** no print do TIA de 11/12 | sim |
| FB105/FB106 lote por máscara (`entrega_lote_v0.1`, "rascunho 21/11") | planilha: "(rascunho 21/11)"; não está no print | sim |
| DB2100 v0.5 + registro v1.13 | BK-NS-02: "aplicar… **nada aplicado**"; o TIA mostra `db2100_…SnapManual_v0.2.db` | sim |
| `fb109_tempoEtapas` | repositório v0.7; TIA (print 11/12) **v0.5** | sim (versão) |
| BC550/BC595 no PLC (DB3200/3300, FB102/FB103, remoto DB40/41) | planilha: "A CRIAR"; sem print; os fluxos v3.19 estão no pacote | sim |
| FB104 `putDseCarga` | rascunho; sem registro | não sei |
| Todo o PLC de carga 1200 | PRM-001 "nunca compilou"; pendências 12–14 abertas; **removido do repositório em 12/12** | sim, se "todos" incluir a 1200 |
| ET200: `fb1…fb5`, `fc5`, `db38/39`, `db41i`, `db42i` | planilha v7.8 "em uso (confirmado 09/12)" + print 11/12 | **não** — consistente |
| 1515: `db2000`, `db3000/3100 v0.3`, `db3002/3102 v0.2`, `db3999`, `fb100 v0.4`, `fb101 v0.8`, `fb107 v0.4`, `udt_diagCbEvento` | print do TIA 11/12 | **não** — consistente |

> Se o Reginaldo quis dizer "tudo que está **no PLC hoje**", fica certo, e o registro de prova (3.4) deve **listar o que está no PLC** e o que ainda é rascunho **de propósito** (FB108, FB105/106, DB2100 v0.5, BC550/595, 1200). Isso resolve o problema de "um futuro analista concluir que tudo foi testado".

---

## 7. Erros meus encontrados nesta revisão (ainda não corrigidos)

| ID | Erro | Gravidade | Correção proposta (versão nova, por script) |
|---|---|---|---|
| E-1 | `leia-me_primeiro.txt` do **pacote v1.82** diz "somente_bancada = só para o banco de teste" e **omite** "simulador NUNCA no PC de produção". | **Média** (regra do CLAUDE.md) | pacote **v1.83**: aviso explícito + (se o Reginaldo quiser) simulador num zip separado fora do pacote padrão |
| E-2 | Os documentos dentro do zip v1.82 (roteiro v0.11, handoff v0.8…) citam `01_fluxos_importar`, `02_somente_bancada`, `03_front_operacao`, `04_config`, `06_front_desenvolvimento`…, que **não existem** mais (reorganizei em 5 pastas). | Média (TI procura pasta que não há) | v1.83: tabela "pasta antiga → pasta nova" no LEIA-ME |
| E-3 | `memória da sessão` (`blocos_et200_numeros.md`) cita `gerar_dev_sem_banco_v0.1.py`, que apaguei. | Baixa | corrigir a memória (não é arquivo do repositório) |
| E-4 | `verifica_metodo_v0.1.py` acusa 124 violações (eram 101 antes da limpeza de 12/12; subiu depois dos `git rm`, ex.: cita `dashboard/pacotes/…`, que apaguei). Eu disse que "já acusava 101"; é verdade, mas **não registrei isso no backlog** e não conferi a causa das 23 novas. | Baixa | item no backlog (BK-MET-01) |
| E-5 | A limpeza apagou `docs/arquivo`, `plc/bt2/arquivo`, `dashboard/arquivo` etc. O manifesto/`MANIFESTO_PLC_1515_BT2.md` ainda lista `plc/bt2/arquivo/*` como "guardadas". | Baixa | atualizar no manifesto novo |

---

## 8. Itens para `BACKLOG_FORA_DE_ESCOPO.md` (propostos, ainda não gravados)

| ID | Item | Gravidade |
|---|---|---|
| **BK-ENS-01** | `EnsaioAtivo` fixo FALSE: **não ligar a tag real**; decidir proteção do Setup durante o ensaio (HTML só / Node-RED / bit novo no PLC). Ver seção 2 (A1) | Alta |
| **BK-DOC-01** | Registro versionado da prova no PLC + aviso padrão nos cabeçalhos (3.4); inventário dos que são rascunho de propósito | Alta (documentação) |
| **BK-DOC-02** | Atualizar `CLAUDE.md` (item 2 da ordem, checklist v0.8), `MANIFESTO_PLC_1515_BT2`, `ANALISE_CONCLUSAO`, roteiro v0.12, PRM-001, PRM-004/DEC-008/009 (superados por BK-CAP-FB-01), planilha v7.9 | Média |
| **BK-CAP-FB-02** | Guarda de capacidade BC56/BC400 hoje **só no medidor** (BK-AUD-04 + BK-CAP-FB-01): registrar o risco explicitamente até existir o FB | Média |
| **BK-ET-01** | FC4 antigo do ET200: confirmar que as networks que escrevem `Resistencia n` / `Ligar Banco` foram removidas (escritor único) e exportar o FC4 para o repositório (ou registrar "apagado") | Média |
| **BK-ET-02** | ET200: retorno = própria saída → `fb1_supervisaoChaves16` inerte. Registrar "regra R-03/R-04 só valerá com contato auxiliar real" | Média |
| **BK-PKG-01** | Pacote v1.83: aviso do simulador, tabela de pastas antigas→novas, decidir zip separado do simulador (E-1/E-2) | Média |
| **BK-GEN-01** | `gerar_banco_v0.3.py` gera `fc_chamadasBancos_BT2` com título v0.2 e `VERSION : 0.1`; gerador **não** gera FB100 v0.4/FB102 v0.2 (BACKLOG l.99); aposentar o gerador ou atualizar | Baixa |
| **BK-MET-01** | `verifica_metodo_v0.1.py`: 124 violações, referências a pastas apagadas | Baixa |
| **BK-REV-01** | Reversa: `adrs/005-fail-safe:-005.md` não faz checkout no Windows; `_reversa_sdd` cita versões antigas (4.1) — marcar como "estado: 13–14/12/2026, versões da v3.13" | Baixa |
| **BK-TEST-01** | Teste de paridade PLC×Node-RED para "banco ligado"/seletora (A7): o modelo JS `plc_et200.test.js` e o 409 do Node-RED não se encontram | Média |
| **BK-DOC-03** | `ID_Conexao := W#16#0 /* A PREENCHER */` nos `chamadas_*_ET200`: registrar o ID real (sem IP) no registro de prova | Baixa |

---

## 9. O que depende de bancada ou da TI

| Item | Quem |
|---|---|
| Registro de prova do PLC (versão do TIA, MLFB do 1515, resultado por bloco) | Reginaldo (prints/exports do TIA) |
| Exportar do TIA: OB1, FC100, FC4 do ET200, DB2000 (`db2000_BancoTeste2_DSE`), DB20 (G3/A6) | Reginaldo |
| FC4 limpo (escritor único) e ID real da conexão S7 | Reginaldo (TIA) |
| Retorno real da contatora no ET200 (contato auxiliar) | Reginaldo (elétrica) |
| Guarda de capacidade no PLC (FB) e `modo` recusar | Reginaldo (decisão) + bancada com carga **desacoplada** |
| Versão de Node-RED, nós S7, Python no PC BT2 (G6/D7) | TI |
| `adminAuth`, rede, login (D-4/D-5 da análise de 10/11) | TI |
| FB108, FB105/106, DB2100 v0.5, BC550/595 no PLC | Reginaldo (OK + backup) + bancada |
| Qualquer coisa do 1200 | assunto reiniciado do zero |

---

## 10. Ordem do que fechar antes do próximo passo operacional

1. **Responder as perguntas da seção 12** (nada muda em arquivo antes disso).
2. **Corrigir meus erros E-1/E-2** (pacote v1.83) — barato e evita confusão da TI.
3. **Registro de prova do PLC** (3.4) com o que *está* no PLC — fecha a causa raiz.
4. **Decidir A1** (proteção do Setup) — antes de qualquer ensaio real com chaves, se o risco não for aceito.
5. **Decidir capacidade** (BK-CAP-FB-02): aceitar "só medidor" por enquanto ou priorizar o FB.
6. **Confirmar FC4** (escritor único) e exportar os blocos que faltam (G3).
7. **Atualizar documentos** em lote (BK-DOC-02) a partir do registro; `CLAUDE.md` por último, com OK.
8. Só então o checklist de bancada v0.8 / mudanças em PLC ou Node-RED, **sempre** com backup, OK e carga **desacoplada**.

---

## 11. Plano para cada ERRO (aguardando OK; nada será alterado antes)

| Erro | Passos | Arquivos novos (nunca sobrescrever) | Teste | Precisa de OK? |
|---|---|---|---|---|
| E-1 + E-2 (pacote) | copiar `gerar_pacote_implantacao_v1.82.py` → `v1.83.py`; `leia-me_primeiro` com aviso do simulador, tabela de pastas antigas→novas, nota de que roteiros citam nomes antigos; (opcional) simulador em `entrega_bancada_bt2_v1.83.zip` separado | `scripts/pacote/gerar_pacote_implantacao_v1.83.py`, `docs/bt2/migracao/LEIA-ME_ENTREGA_IMPLANTACAO_v1.83.txt` | rodar `gerar_pacote…`, conferir IP guard, `MANIFESTO.sha256`, grep "NUNCA" no zip | **sim** (pacote para a TI) |
| Doc desatualizada (A2/A4/A6/A12/BK-DOC-*) | script único gera `REGISTRO_PROVA_PLC_v0.1.md` (vazio, para o Reginaldo preencher) + `MANIFESTO_PLC_1515_BT2_v0.2.md` + roteiro v0.12 + planilha v7.9 | ver seção 3 | `node --test` + conferência por `grep` de "DB154/db52" apenas em arquivos marcados histórico | **sim** (inclui `CLAUDE.md`) |
| A1 (se escolher opção b) | FB100 **v0.5** (`SetupTravado` por bit de ensaio **só do Setup**; `CbLigar` do ensaio **não** é zerado) + `chamadas_*_ET200_v0.2` + campo novo em DB (PLC) + Node-RED v3.22 que grava o bit | `plc/bt2/gerador/gerar_fb100_v0.5.py`, `nodered/gerador/gerar_ensaio_ativo_v0.1.py` | modelo JS (`tests/fb`) + integração com PLC simulado (selecionar/salvar recusados com bit=1; ligar/lote **não**) | **sim**: backup TIA + OK; PLC e Node-RED mudam juntos; carga desacoplada |
| Capacidade (BK-CAP-FB-02, se priorizar) | FB de capacidade no 1515 (decisão do Reginaldo 03/12) | `plc/bt2/capacidade_v0.1/` | modelo JS + PLC simulado | **sim** |
| PRM-001 / DEC-008/009 / PRM-004 | v2 de cada, com "SUPERADA em…" | `docs/bt2/promessas/PRM-001_v2…` | — | sim (promessas são do Reginaldo) |

---

## 12. Perguntas ao Reginaldo (só o que falta)

1. **"Todos" inclui**: FB108 (Patamar), FB105/106 (lote), DB2100 v0.5, BC550/BC595 (DB3200/3300 + FB102/103 + remotos no ET200), `fb109` v0.7 (no TIA o print mostra v0.5) e o PLC da 1200? Ou "todos os que estão no PLC hoje"?
2. **Versão do TIA**, **MLFB do 1515** (`6ES7 515-2FN03` × `515-2FM02`, pendência de 10/11) e data da compilação do conjunto.
3. **FC4 do ET200**: as networks que escreviam `Resistencia n`/`Ligar Banco` foram removidas? (escritor único = `fb3_bancosEt200`)
4. **ID da conexão S7** do 1515 com o ET200 foi preenchido (o arquivo ainda tem `W#16#0 /* A PREENCHER */`)? (só o número, sem IP)
5. **A1:** opção (a), (b) ou (c)? Tem preferência por onde "ensaio em curso" nasce?
6. **Capacidade:** BC56/BC400 sem C1/C2 e sem FB no PLC — aceitável até a bancada, ou priorizo o FB de capacidade?
7. **Simulador no pacote:** deixo no zip padrão (com aviso) ou separo num zip só de bancada?
8. **Pendências 12–14** (1214FC): como o assunto 1200 recomeça do zero, marco as três como "reiniciadas" (e não "resolvidas")?
9. **CLAUDE.md:** posso propor a v2 com o item 2 da "Ordem da atualização" como feito?

---

## 13. O que está provado e o que não está (honesto)

| Afirmação | Prova |
|---|---|
| Lógica de chaves, fila, reescrita, janela do lote em Node-RED v3.21 | **[SIM]** `zz_rapido_v321` 3/3 e `zz_lote_janela` 5/5; suíte `node --test` 264/264 (rodadas nesta sessão em 12/12). |
| Rollback ET200/1515/Node-RED v3.19 | pacote gerado; **não** testado em PLC |
| ET200 compila (FB2 v0.4, FB3, FC5 v0.6) e a vida do 1515 derruba as saídas | **[REG]** `ESTADO_ET200_2026-11-16.md`, PRM-001 (bancada 16/11) |
| 1515: blocos do print de 11/12 | **[REGINALDO]** + print (não versionado) |
| "Todos compilados e testados" | **[REGINALDO]** (fato 1); sem registro versionado → ver 3.4 |
| Numeração DB atualizada no PLC | **[REGINALDO]** (fato 2) + os fluxos v3.21 lerem DB3000/DB2000 sem erro no teste do usuário em 11/12 (indício, não registro) |
| O retorno do ET200 é a própria saída | código `fc5_bancosEt200_v0.7` + `ESTADO_ET200_2026-11-16` |
| Capacidade fora dos fluxos BC56/BC400 | BACKLOG BK-CAP-FB-01 + leitura do fluxo v3.21 |
| Setup bloqueado no HTML durante o ensaio | leitura do código; **não** testado nesta revisão |
| Que `EnsaioAtivo := TRUE` derrubaria a carga | leitura de `fb100_setupChaves_v0.4.scl` l.149 e do modelo; **não** simulado em PLC |
| Simulador trava com `BT2_BANCADA=0` | leitura do fluxo + teste `f9`/`t0_trava_producao` existente; **não** rodei estes dois testes agora |
| Itens da seção 3.1/3.2 (contagens) | `grep`; contagem de "arquivos com aviso" inclui históricos |

**Limites desta revisão:** não rodei o Reversa novamente; não li `catalogo/`, `variaveis/` nem os módulos JS por inteiro; não executei bancada, TIA, PLC, ET200, DSE nem Node-RED de produção; as classificações A7, A8, A11 e A14 vêm de leitura de código/documento, sem teste novo.

---
## Correção (14/12/2026, depois da resposta do Reversa)
- **Erro meu:** escrevi "BC550/BC595 v1.19" como vigentes e que "ainda trazem C1/C2". O pacote usa `chaves-550-api-v3.19` e `chaves-595-api-v3.19`. Conferido: nos 4 fluxos do pacote (56/400 v3.21, 550/595 v3.19) não há C2/recusar (só o texto do espelho de capacidade no cache). O "v1.18 ainda trazem C1/C2" do BACKLOG (BK-CAP-FB-01) é histórico.
- A resposta do Reversa (`REVISAO_2_RESPOSTA.md`) foi analisada sobre `v1.19` nos BC550/595; a conclusão D1 dele ("confirmação mais fraca no 550/595") **não vale** para o v3.19 do pacote e não foi conferida. Por decisão do Reginaldo (14/12), o trabalho do Reversa é desconsiderado.
