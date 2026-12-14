# REVISÃO 2 — resposta do Reversa (somente leitura) — 14/12/2026

Base lida: branch `ccr-68cbfbdf-kpqokp`, commit `b7fca32` (worktree só leitura, nada alterado lá). Prompt: `docs/bt2/auditoria/PROMPT_REVERSA_v0.1.md`. Fatos aceitos: blocos compilados e testados no PLC; numeração atualizada (mapa v7.8). Confiança: 🟢 li no código com arquivo:linha · 🟡 inferência · 🔴 não provável só lendo. Nada foi executado.

## O que mudou na minha análise anterior (resumo)
1. Eu analisei a branch errada (fluxos v3.13/3.12/1.13, 1200, DEV, pacote v1.21). Hoje: chaves-56/400 **v3.21**, 550/595 **v1.19**, registro DB2100 v1.10 (v1.11–1.13 existem), medidor 1.10.263, **41** módulos em `dashboard/src/js/principal` (eu disse 50: errado).
2. **A premissa do prompt sobre capacidade está errada em outro ponto**: nos **4** fluxos atuais (inclusive BC550/595 v1.19) **não existe** a recusa C2 nem a reserva. Só resta o "C1": publica `bt2_kw_<banco>` (read-only). Ver T1.
3. R-03/R-04 ficam **inertes no ET200** (retorno = própria saída). R-10 e R-11 precisam de reescrita. R-11 é falsa para os 4 bancos.
4. "ensaio em curso" não existe no PLC nem no Node-RED: só no navegador. Ligar `EnsaioAtivo` derrubaria a carga do ensaio (confirmo a revisão: FB100 v0.4 `IF #EnsaioAtivo THEN CbLigar[i]:=FALSE` l.149-153).
5. Eu dei o A9 como "decisão documentada" (DEC-008/009): superado. Ver R-11.

## T1 — Equivalência dos 4 fluxos (v3.21 / v1.19), comparação função a função 🟢
Mesmas 36 funções e 11 rotas HTTP nos 4. Diferem só em: prefixo `chvN_`, `banco:'N'`, DB (3000/3100/3300/3200…), índice máximo (13/13/12/18) e `N` do lote, textos.
**Diferenças de regra (além de prefixo/DB/nº de chaves):**
| # | Diferença | Onde | Efeito |
|---|---|---|---|
| D1 | **HABILITAR** com janela longa (`CONF_JANELA_LOTE_MS` 6000), reescrita e `CbLigar` zerado ao desabilitar: **só 56/400 v3.21**. 550/595 v1.19 não têm (`monta escritas`: rota HABILITAR fora da lista; janela 6 s só para LOTE; `podeReesc` sem HABILITAR) | `monta escritas por variavel`, `confere leitura x escrita` | Habilitar/desabilitar em 550/595 tem confirmação mais fraca e pode dar 504 onde 56/400 não dão. Desabilitar não zera `CbLigar` no fluxo (o PLC zera: FB100 l.158) |
| D2 | 595: arrays 32, `ZERO192` removido, leitura em fatias de 32 | `GET chaves`, `confere leitura`, `vigia` | esperado (FB102/103) |
| D3 | 56 e 400 não são idênticos nos comentários de versão (`v3.15` vs `v3.14`): só comentário | `monta escritas` | nenhum |
**Capacidade (corrige o prompt):** `grep` nos 4 JSON: nenhuma função "limite de capacidade e degrau (C2)", "reserva de capacidade" ou "responde recusa". Em **todos** os 4 resta, dentro de `guarda leitura ao vivo (cache)`, o tap **C1** (carrega o JSON, publica `global bt2_kw_<banco>`, só leitura). O BACKLOG l.266 ("BC550/BC595 v1.18 ainda trazem C1/C2") vale para v1.18, **não** para v1.19. 🟡 Quem consome `bt2_kw_*` hoje: não rastreei (provável: `gerador-capacidade-api`).
**Outros:** existem `chaves-56/400/595-api-v3.19.json` (rollback) e `chaves-550-api-v1.18`; o 595 com número "v3.19" foge do padrão v1.x (🟡 possível erro de nome).
**Patamar no PLC:** `chaves-*` recusam ligar por fora com 409 `PATAMAR_NO_PLC` se `global.patamar_ativo_<banco>` estiver ativo. Quem seta é `patamar-plc-api-v0.1/0.2.json` (fluxo no repositório). O FB108 (PLC) é rascunho: o caminho está **inerte até alguém ativar o Patamar no PLC** 🟡.

## T2 — Escritores de `CbLigar` (leitura de código) 🟢/🟡
| Escritor | Onde | Condição para pôr TRUE | Observação |
|---|---|---|---|
| **Node-RED** (bit a bit, `CbLigarN`) | `monta escritas por variavel` v3.21 | valida: banco ligado, chave habilitada, `HabResp`, eco, sem Setup em andamento, sem `PATAMAR_NO_PLC` | Escreve **direto no DB do 1515**. Só o PLC ainda segura depois (FB100/FB101) |
| **FB100 v0.4** (Setup) | `fb100…v0.4.scl` l.138 | `ChaveSelecionada` mudou, `Habilitada[sel]` | Zera todas na troca (l.133); zera com `EnsaioAtivo` (l.151, hoje FALSE); zera desabilitada/reserva todo ciclo (l.158). Não olha `LigarBanco`: quem corta é o FB101 |
| **FB101 v0.8** | `fb101…v0.8.scl` l.132,142 | **só zera** (`NOT LigarBanco`; falha travada por `CiclosGraca`) | `SeletoraAuto := ComOk ∧ rx.seletoraAuto`; sem Auto força `LigarBanco:=FALSE` |
| **FB105/106 lote** | `entrega_lote_v0.1` l.44,50 | `Habilitada ∧ LigarBanco` (desligar primeiro) | rascunho, **não está** na chamada vigente; **não** testa `SeletoraAuto`/`ComOk` (depende de o FB101 zerar depois: ordem de chamada) |
| **FB108 Patamar** | `patamar_plc_v0.4` l.146,217 | `autoriza ∧ ¬intertrav` (`LigarBanco ∧ SeletoraAuto ∧ ComOk`), `desej = sel ∧ Habilitada` | rascunho, fora do print do TIA |
| FB107, FB109 | `diagnostico_cb`, `tempo_etapas` | **só leitura** (`SO LEITURA aqui`) | |
| HTML | `31_chaves_e_bancos_painel.js` | só via `POST /api/chaves/N/ligar|lote|banco`; não escreve DB | |
| `ZERAR` (vigia) e `reafirma` | Node-RED | só zera / repete desligar | |
**Existe caminho que liga chave sem habilitada/seletora/vida? 🟡 Não encontrei, por camadas:** ET200 só energiza se `ComOk ∧ LigarBanco ∧ SeletoraEntrada ∧ ¬_bloq ∧ Permite` (`fb_bancoEt200_16_v0.4` l.125), e `Permite=0` para chave desabilitada (`fb_supervisaoChaves16` l.14). **Janela de 1 ciclo (inferência, não provei):** Node-RED escreve `CbLigarN` direto; na mesma varredura o FB101 monta o PUT **antes** do FB100 zerar a chave desabilitada; o ET200 bloqueia por `HabPed`/`Permite` no mesmo telegrama. Ordem real das chamadas no OB1/FC100 (não exportados) é o que decide: 🔴 só TIA.
Ainda: FB105/106 e FB108 dependem da ordem de chamada para o FB101 cortar depois; não verificável sem o OB1.

## T3 — "Ensaio em curso": quem sabe hoje 🟢
| Quem | O que sabe | Prova |
|---|---|---|
| **HTML** (memória do navegador) | `T.started && !T.fim` (inclui pausado) | `31_chaves…:478,631` bloqueia Setup; **não persiste** (nenhum `localStorage` de ensaio em `01_ensaio…`; recarregar a página perde o estado) 🟡 |
| **Node-RED** | **nada** (`valida selecionar` e `valida salvar` não citam ensaio) | v3.21 |
| **PLC** | **nada** (`preenchValido` = snapshot gravado; `etapaNSalva`; `ledManual` = gerador; `pat.ativo` = Patamar, rascunho) | FB100, DB2100 |
Opções (não escolho): **(a)** manter só HTML (status quo, risco: outra aba/cliente ou recarga contorna). **(b)** HTML manda `POST` de batimento (ex. `/api/ensaio/em-curso`) e o Node-RED rejeita `selecionar/salvar` com 409 enquanto o batimento for fresco (sem mexer no PLC; mesma ideia do vigia). **(c)** bit novo `ensaioEmCurso` no DB do banco, escrito só pelo Node-RED a partir do HTML; FB100 v0.5 ganha **entrada nova** `SetupTravado` (ignora `ChaveSelecionada`/`ComandoSalvar`) e **não** zera `CbLigar` do ensaio; `EnsaioAtivo` fica como está. **(d)** derivar no PLC (`GeradorOperando ∧ alguma SbLigada ∧ ChaveSel=0`): ambíguo, não recomendo. Qualquer uma exige versão nova e OK.

## T4 — Pastas lidas (superficial: estrutura, cabeçalhos, amostras)
| Pasta | O que é | Contradiz doc? | Teste |
|---|---|---|---|
| `catalogo/` | script + CSV do catálogo `.dse` (525 DSEG-4501, 581 DSE4520…) e exemplos sintéticos | LEIA-ME diz "nada presumido"; fonte é Drive (fora do repo) | `tests/` não cita |
| `plc/bt2/variaveis/` | dumps de variáveis do S7 endpoint com **DB52/DB150** (numeração antiga), mesmo layout do DB2000 | histórico: números ≠ vigente | nenhum |
| `entrega_et200_v0.7/` | fb100 v0.4, fb101 v0.8, db3000/3100 v0.3, chamadas BC56/400 (`ID_Conexao := W#16#0 /* A PREENCHER */`, `EnsaioAtivo := FALSE`), ET200: fb2, fb3, fc5 v0.7, db38/39 | `COMO_USAR_et200.txt` abre com "[rascunho: nao compilado]"; "(16/11)" | `tests/fb/plc_et200.test.js` (modelo JS) |
| `patamar_plc_v0.4/` | FB108 + DB3008 + UDT | rascunho; fora do TIA (print 11/12) | modelo JS (`BK-PAT-03` pede PLCSIM) |
| `tempo_etapas_v0.7/` | FB109 (só leitura) + FB4/FB5 (ET200) | `TITLE v0.7`, `VERSION : 0.3`, comentário "VERSAO 0.1": **3 rótulos de versão no mesmo arquivo** | não vi |
| `dashboard/src/js/principal/` (41 arq.) | 195–1164 linhas; maiores: `19_historico` 1164, `40_robo` 1033, `31_chaves…` 827, `33_patamar_guiado` 794 | `42_patamar_plc.js` existe (Patamar no PLC) apesar de FB108 não instalado; segue desativado por padrão | só 4 módulos (09, 11, 33, 36) são citados por nome em testes; o resto só indiretamente pelo e2e do HTML montado |
Não li linha a linha os 41 módulos nem executei nada. 🟡

## T5 — R-01…R-22: vale hoje?
| R | Vale hoje | Prova |
|---|---|---|
| R-01 vida do 1515 2 s | **sim** [REG bancada 16/11] | `fb_bancoEt200_16_v0.4` `TempoPerdaMs T#2S`; PRM-001 |
| R-02 vida do ET200 3 s | **sim** | `fb101_v0.8` `TempoVida := T#3S` (default; a chamada não sobrescreve) |
| R-03 SB some→CB cai | **inerte no ET200** (retorno = saída) | `fc5_bancosEt200_v0.7.scl` l.20-21 `auxBC56[1] := "Resistencia 16"` (retorno = saída) 🟢 |
| R-04 contator colado | **inerte** (idem) | idem |
| R-05 desabilitada nunca comandada | **sim** | FB100 l.158; ET200 `Permite` |
| R-06 Salvar com BaseOK, tensão 1–3, kW>0,05 | **sim** | FB100 REGION 3 |
| R-07 R=V²/(kW·1000) | **sim** | FB100 |
| R-08 desligar fura fila e cancela | **sim** | v3.21 `fila`: `prio` + `cancelados` |
| R-09 vigia HTML 30 s | **sim** | `WD_HTML_S` padrão 30 |
| R-10 504+quarentena 10 s | **parcial**: v3.19+ reescrevem antes do 504; `HABILITAR` e `BANCO` dão 504 "incerto" **sem** quarentena (retornam antes de `chv56_quar`); LIGAR/LOTE/demais ainda entram | `confere leitura x escrita` v3.21 |
| R-11 capacidade 110 % | **NÃO** (nos 4 bancos) | T1; só o tap C1 resta |
| R-12 DSE cai derruba chaves | **sim, no medidor** (FB mãe virtual), não no PLC | DEC-010; `fbs_virtuais_v0.14` |
| R-13 sugerir com cronômetro parado | **sim** | `33_patamar_guiado.js:612,734` |
| R-14 tolerância 3 pt | **sim** | `01_ensaio…:12` `TOL=3` |
| R-15 gerador desliga → descarta ensaio | **sim** | `14_comandos_do_gerador.js:29` |
| R-16/R-17 DSE só leitura; falha só status | **sim** (arquivos `servidor…v3_8`, `cliente-156…v4.0` presentes) 🟡 não reabri |
| R-18 guarda D3 | **sim** (9 guardas em v3.21) | nomes das funções |
| R-19 RNC | **sim** (`rnc-api-v1.2` presente) 🟡 | |
| R-20 `preenchValido` por último | **provável** (v1.10 presente; não reabri) 🟡 | |
| R-21/R-22 | **sim** | CLAUDE.md |

## T6 — Textos que contradem os fatos (só lista; arquivo:linha)
- `CLAUDE.md:21` "Etapa 1 do PLC: renumerar DBs (DB150 -> DB3000 etc.)" como passo futuro; `CLAUDE.md:23` aponta `CHECKLIST_BANCADA_v0.1.md` (hoje existem v0.3…v0.8; **v0.1 não existe** em `docs/bt2/migracao/`).
- `plc/bt2/**/fb100_setupChaves_v0.3.scl:26` e `v0.4:26` (também `entrega_et200_v0.7/PLC_1515/fb100…:26`): "ainda NAO migrado no PLC real, congelado ate apos a janela de teste". Idem `db150_…:32`, `db158_…:23`, `exemplo_chamada_fb100_v0.3.scl:9`.
- `.claude/skills/bt2-metodo-portoes/references/estado_projeto.md:6`: lista `fb101_v0.8`, `fb_bancoEt200_16_v0.3`, `db3000/3100_v0.3` como "rascunho, nao compilados"; `:15` regressão "300 testes, 294 passam" (contagem antiga; hoje 264/264 segundo a revisão).
- `plc/bt2/entrega_et200_v0.7/COMO_USAR_et200.txt:1` "[rascunho: nao compilado]".
- `plc/bt2/entrega_et200_v0.7/PLC_1515/chamadas_BC56_ET200_v0.1.scl:1` "RASCUNHO, nao compilado" e `:6`/`:16` `W#16#0 /* A PREENCHER */`, `EnsaioAtivo := FALSE // TODO`.
- `plc/bt2/tempo_etapas_v0.7/fb109_tempoEtapas_v0.7.scl:2-4` título v0.7 / VERSION 0.3 / "VERSAO 0.1 ... RASCUNHO, nao compilado".
- `docs/bt2/promessas/PRM-001*.md:5` "1200 não verificada (nunca compilou no TIA)" (1200 foi removido).
- `docs/bt2/migracao/LEIA-ME_ENTREGA_IMPLANTACAO_v1.xx.txt` (≥20 arquivos com "rascunho/nao compilado"), `LEIA-ME_ENTREGA_TI_v1.0.txt`.
- `dashboard/src/js/principal/42_patamar_plc.js:2` descreve o Patamar no PLC como pronto (v1.10.241) enquanto o FB108 é rascunho (`patamar_plc_v0.4`, BK-PAT-03/04).
- `_reversa_sdd/adrs/005-fail-safe:-005.md` (nome com `:`): **meu** arquivo, quebra checkout no Windows → renomear (BK-REV-01).
- Não busquei em `docs/` inteiro nem em `docs/bt2/ensaio/`.

## T7 — O que só TIA / bancada / TI provam 🔴
- **TIA:** ordem real de chamada no OB1/FC100 (FB101 antes de FB100/105/108); `ID_Conexao` real; versão do TIA e MLFB do 1515; offsets finais dos DBs; que FC4 do ET200 não escreve mais `Resistencia n`/`Ligar Banco` (escritor único).
- **Bancada (carga desacoplada):** que o ET200 bloqueia a janela de 1 ciclo (T2); comportamento de R-03/R-04 só com contato auxiliar real; Setup durante ensaio; confirmação de habilitar em 550/595 (D1).
- **TI:** versões Node-RED/nós S7/Python no PC; `adminAuth`/rede; que o pacote realmente exclui o simulador.
- **Reginaldo:** se "todos compilados" inclui FB108, FB105/106, DB2100 v0.5, BC550/595, `fb109` v0.7 (TIA mostra v0.5); decisão do A1 (T3); capacidade só no medidor (BK-CAP-FB-02).
