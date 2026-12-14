# Achados do Reversa para a sessão principal

> Versão FINAL, gerada no fim do Reversa (2026-12-14), após os 9 módulos, Detetive, Arquiteto, Redator e Revisor. Substitui a versão parcial anterior.
> **Objetivo:** cada item abaixo é uma observação lida no código. O Reversa **não sabe** se é erro ou decisão consciente que faltou escrever na documentação. A sessão principal (que conhece o histórico) deve classificar cada um.
> Nada foi alterado em arquivo de produção. Escala: 🟢 confirmado no código · 🟡 inferido · 🔴 lacuna.

> **ERRATA (14/12/2026):** a 1ª versão deste documento e de `_reversa_sdd/` afirmou que os blocos eram "não compilados/não testados" e que o PLC "ainda usava a numeração antiga". O Reginaldo corrigiu: **todos os blocos já foram compilados e testados no PLC e a numeração já está atualizada**. Ver `ERRATA.md`.

## Como usar
Para cada item: ler **O que vi**, conferir **Evidência**, responder **Perguntas** e marcar a **Classificação**: `ERRO` · `DECISÃO (documentar)` · `PENDENTE CONHECIDO` · `FALSO ALARME`.

## Resumo
| # | Achado | Gravidade provável | Já no BACKLOG? |
|---|---|---|---|
| A1 | `EnsaioAtivo` fixo em `FALSE` nas chamadas | Alta (segurança) | Sim (linha 99) |
| A2 | CORRIGIDO: cabeçalhos "não compilado/não testado" estão desatualizados (blocos já compilados e testados) | Média (documentação enganosa) | Não |
| A3 | Rótulo de versão do `fc_chamadasBancos_BT2` inconsistente | Baixa | Não |
| A4 | Comentários do FB100 citam DB154/DB162 (numeração anterior, já migrada) | Baixa | Não |
| A5 | FC4 do ET200 não está no repositório | Média | Não confirmado |
| A6 | `MANIFESTO_PLC_1515_BT2.md` desatualizado (FB100 v0.3 / FB101 v0.7) | Baixa | Não |
| A7 | Intertravamento "banco ligado" duplicado (PLC e Node-RED) | Média | Não |
| A8 | `rTeoricoOhm` ainda exposto pela API, sempre 0,0 | Baixa | Não |
| A9 | Capacidade em modo `registrar` (não recusa) | Média | Decisão documentada (DEC-008, DEC-009) |
| A10 | ~~Só o BC56 foi lido a fundo~~ RESOLVIDO: 4 fluxos comparados por função | — | — |
| A11 | Várias versões vigentes lado a lado | Baixa | — |
| A12 | CORRIGIDO: numeração já atualizada no PLC; SCL, manifesto e roteiros ainda citam nomes/estado antigos; pendências 12–14 da planilha v7.3 a revalidar | Baixa (documentação) | Parcial |
| A13 | PRM-001 (ET200: retorno = própria saída) × `fb_supervisaoChaves16` (contato auxiliar real) | Média | Não |
| A14 | Robô operador e modo dev dentro do HTML de produção | Baixa/Média | Não |
| A15 | Simulador grava nos mesmos DBs do fluxo real; trava só por regra e teste | Média | Parcial |

---

## A1. `EnsaioAtivo := FALSE` fixo nas chamadas
**O que vi 🟢:** o FB100/FB102 tem uma trava: se `EnsaioAtivo = TRUE`, zera `CbLigar` de todas as chaves (REGION 2). Mas o `fc_chamadasBancos_BT2_v0.2.scl` chama os 4 bancos com `EnsaioAtivo := FALSE` e o comentário `// TODO: tag real do DB "Dados do ensaio"`.
**Evidência:** `plc/bt2/bancos_cargas/fc_chamadasBancos_BT2_v0.2.scl:22` (e a mesma linha repetida para BC400, BC595, BC550); `fb100_setupChaves_v0.4.scl` REGION 2; `BACKLOG_FORA_DE_ESCOPO.md:99` ("a tag real ainda não existe no PLC").
**Já documentado:** é item 5 de `docs/bt2/ANALISE_CONCLUSAO_2026-11-10.md`, consta em `PROTECAO_COMANDOS_PERSISTENTES_CB.md` e no BACKLOG. **Classificação sugerida: PENDENTE CONHECIDO** (falta só a tag).
**Por que importa:** na prática a trava "ensaio em andamento desliga as chaves do Setup" **nunca dispara**. O Setup (calibração) pode acionar chave durante um ensaio, se o HTML/Node-RED permitir.
**Hipóteses:**
- (a) Decisão provisória: o DB "Dados do ensaio" ainda não existe, e a proteção está só no Node-RED/HTML (ex.: vigia, validações).
- (b) Esquecimento: ninguém voltou ao TODO depois que o DB2100 (snapshot) passou a existir.
**Perguntas para a principal:**
1. Existe hoje algum bit no PLC que significa "ensaio ativo" (DB2100 `etapa`? `preenchValido`? DB52 `ledManual`)?
2. O Node-RED bloqueia `selecionar`/`salvar` durante ensaio? (Não vi essa regra nas validações de `chaves-56-api-v3.13`; só "banco ligado", "chave habilitada" e "Setup em andamento".)
3. É aceitável ir à bancada com a trava inativa (carga desacoplada)?
**Se for erro:** nova versão por script (`gerar_banco_v0.4.py` → `fc_chamadasBancos_BT2_v0.3.scl`) ligando a tag real; precisa do **nome do DB e do campo**.

## A2. (CORRIGIDO) Cabeçalhos "NÃO compilado / NÃO testado / offsets a conferir"
**Correção do próprio Reversa:** na primeira versão tratei esses avisos como risco de execução. O Reginaldo informou em 14/12/2026 que **todos os blocos já foram compilados e testados no PLC**. Logo o problema real é outro: **o texto dos cabeçalhos (SCL e DBs), dos DEC/PRM (ex.: PRM-001 "1200 nunca compilou") e dos documentos de análise está desatualizado** e faria qualquer leitor futuro concluir, falsamente, que o PLC não foi testado.
**Evidência (texto desatualizado):** cabeçalhos de `fb101_ComEt200_v0.8.scl`, `fb104_Com1200Espelho_v0.1.scl`, `db3000_BC56_Chaves_v0.3.db` ("OFFSETS (calculados; CONFERIR...)"); `ANALISE_CONCLUSAO_2026-11-10.md` ("rascunho, não compilado no TIA"); PRM-001.
**Classificação sugerida: DOCUMENTAÇÃO DESATUALIZADA.** A sessão principal deve registrar a prova (data, versão do TIA, o que foi testado) e atualizar os textos por versão nova, conforme as regras do projeto.
**Perguntas:** quais blocos/versões exatamente foram compilados e testados e quando? Os offsets finais conferidos no TIA coincidem com os "calculados" nos comentários?

## A3. `fc_chamadasBancos_BT2`: título v0.2, `VERSION : 0.1`
**O que vi 🟢:** arquivo `..._v0.2.scl`, `TITLE = fc_chamadasBancos_BT2 v0.2`, mas `VERSION : 0.1`; o comentário interno diz "v0.1 (03/11/2026)".
**Evidência:** `fc_chamadasBancos_BT2_v0.2.scl:2,5,7`; origem no gerador `plc/bt2/gerador/gerar_banco_v0.3.py` (linhas ~356 e ~359).
**Hipóteses:** (a) o gerador subiu o título e esqueceu a linha `VERSION`; (b) o `VERSION` do TIA segue outra regra (versão do bloco, não do arquivo). O próprio FB101 diz que "o nome do bloco no TIA não leva versão", então pode haver convenção diferente.
**Pergunta:** qual é a regra: `VERSION` = versão do arquivo ou do bloco?
**Impacto:** só rastreabilidade.

## A4. Comentários do FB100 citam `DB154 / DB162` e `db150 / db158`
**O que vi 🟢:** o cabeçalho do `fb100_setupChaves_v0.4.scl` diz "INSTANCIAS: DB154 = BC56 (db150_BC56_Chaves), DB162 = BC400 (db158_...)". O FC vigente usa `db3004i_BC56_SetupChaves`, `db3104i_BC400_SetupChaves`, etc.
**Evidência:** `fb100_setupChaves_v0.4.scl` linhas 11 e 14; `fc_chamadasBancos_BT2_v0.2.scl`.
**Hipótese:** o comentário é histórico (o FB100 é o mesmo antes e depois da renumeração) e ficou sem atualizar. CORREÇÃO: a numeração já está atualizada no PLC (Reginaldo, 14/12/2026), então o comentário está **desatualizado**, não "certo para o PLC de hoje".
**Pergunta:** atualizar os comentários para a numeração vigente (DB3xxx) em versão nova do FB100? **Classificação sugerida: DOCUMENTAÇÃO DESATUALIZADA.**
**Impacto:** só leitura/manual; sem efeito na lógica.

## A5. FC4 do ET200 não está no repositório
**O que vi 🟢:** `fb_bancoEt200_16_v0.3.scl` diz: "Substitui o FC4 de BC56/BC400 SÓ se o Reginaldo trouxer o mapeamento das entradas/saídas físicas (o FC4 não está no repositório)"; e "BC56 e BC400 seguem no FC4 atual".
**Por que importa:** a regra "SB some → CB cai" e a `Permite[i]` só protegem o BC56/BC400 se o FC4 existente escrever `Saida[i] := Cmd[i] AND Permite[i]`. Isso depende de código que o repositório não mostra.
**Hipótese:** o FC4 existe no ET200 real e é do usuário; o repositório só guarda o que foi exportado. É um pendente, não um erro.
**Perguntas:** o FC4 foi alterado para usar `Permite`? Há export dele para o repositório?

## A6. `MANIFESTO_PLC_1515_BT2.md` desatualizado
**O que vi 🟢:** lista "FB100 → `fb100_setupChaves_v0.3.scl` OK (v0.3)" e "FB101 → v0.7 OK". No repositório vigente estão FB100 **v0.4** e FB101 **v0.8**. OB1, FC100, DB52 e DB20 constam como "FALTA exportar".
**Hipótese:** o manifesto é de 02/11/2026 e descreve o que **está no PLC real**; as versões novas são rascunho ainda não carregado. Então pode estar correto como "estado do PLC", mas não indica isso.
**Pergunta:** o manifesto representa o PLC real (e deve ficar parado até a migração) ou o repositório (e deve acompanhar as versões)?
**Relevante:** `db52_BancoTeste2_DSE` alimenta `ledManual`, `potenciaKw`, `tensaoL*` do FB100 e não está versionado.

## A7. Intertravamento "banco ligado" nos dois lugares
**O que vi 🟢:** no PLC, o FB101 REGION 0 zera `LigarBanco` e todos os `CbLigar` se a seletora não está em Auto ou sem comunicação. No Node-RED, `valida selecionar` e `valida ligar` recusam (409) se `LigarBanco` não está TRUE, e recusam `HAB_NAO_CONFIRMADA`/`SEM_ECO`.
**Hipótese:** é intencional ("o HTML é só conveniência; o PLC aplica a segurança", texto do FB101). Duplicar dá resposta rápida ao operador.
**Risco:** regras copiadas em dois códigos podem divergir numa mudança futura.
**Pergunta:** existe teste de integração que garanta que as duas regras concordam? (há `tests/integracao/`; não verifiquei ainda.)

## A8. `rTeoricoOhm` ainda na resposta da API
**O que vi 🟢:** o PLC grava sempre `0.0` ("não calculado", v0.3). O Node-RED GET ainda devolve `rTeoricoOhm`.
**Hipótese:** mantido por compatibilidade com o HTML (contrato).
**Pergunta:** o contrato `CONTRATO_HTTP_HTML_NODERED_CHAVES.md` declara o campo como obrigatório/obsoleto?

## A9. Capacidade em modo `registrar`
**Classificação sugerida: DECISÃO documentada** em `docs/bt2/decisoes/DEC-008` e `DEC-009` (Reginaldo, 19/11/2026): único limite 110 %, `registrar` por padrão, `recusar` só após bancada e ~1 semana de log.
**O que vi 🟢:** o arquivo de capacidade vem com `"modo": "registrar"`; só `recusar` bloqueia ligar acima de 110 % de `kw100`. `kw100` e `degrau.max_kw` são `null` (limite não avaliado). O texto diz: só mudar após bancada com carga desacoplada e OK do Reginaldo.
**Hipótese:** decisão consciente, bem documentada. Incluído só para constar que o limite **não protege hoje**.
**Pergunta:** há data prevista para a validação?

## A10. (resolvido) Equivalência dos 4 fluxos de chaves
O Revisor comparou automaticamente BC400, BC550 e BC595 com o BC56 função a função: só mudam o prefixo de contexto, o número do DB (3000/3100/3200/3300 e 3002/3102/3202/3302), o nº de chaves (limites 13/13/12/18; vigia varre 1..32 no BC595) e textos. Nenhuma regra divergente.

## A11. Várias versões lado a lado
`nodered/flows/bt2/` guarda `chaves-56-api-v3.7..v3.13` etc. e `plc/bt2/` guarda `entrega_1200_v0.5..v0.17`. Assumi como vigente a **maior versão** e tratei as outras como histórico. Se algum banco estiver rodando versão anterior em produção, o `docs/padroes/` (mapa de versões) deve dizer; ainda não cruzei.

---

## A12. (CORRIGIDO) `db52_BancoTeste2_DSE` no SCL × `DB2000` no Node-RED
**Fato confirmado (Reginaldo, 14/12/2026):** a numeração já está atualizada no PLC. O mapa está em `docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.x.xlsx` (abas `Mapa_BT2`, `Bancos`, `Pendencias`): DB52→2000, DB53→2100, DB150→3000, DB152→3002, DB158→3100, DB160→3102 etc.
**O que vi 🟢:** `fc_chamadasBancos_BT2` ainda usa o nome simbólico `"db52_BancoTeste2_DSE"`; os comentários do FB100 citam DB154/DB162; o fluxo do DSE escreve em `DB2000`.
**Correção do Reversa:** nas versões anteriores afirmei que o PLC "ainda usava a numeração antiga". Isso estava errado.
**O que fica em aberto (documentação):**
1. A planilha é o **plano** do mapa: a coluna "Hoje no PLC" mostra os números antigos e a v7.3 tem "Novo nº (fórmula)" em branco. Não há registro versionado de que a renumeração foi executada (data, blocos).
2. O SCL ainda cita nomes antigos (`db52_...`, DB154/DB162). Pode ser nome simbólico mantido de propósito ou texto desatualizado: confirmar.
3. `MANIFESTO_PLC_1515_BT2.md` (02/11) e os `IMPLANTACAO_ROTEIRO_v0.x` ainda descrevem a renumeração como futura.
4. Pendências abertas na v7.3 (aba `Pendencias`, estado de 12/11): **#12** PEEK/POKE com DB dinâmico no 1214FC, **#13** ID da conexão S7 e proteção de acesso da CPU 1214FC, **#14** números de FB/FC do 1200. Se já foram resolvidas (os blocos foram compilados e testados), a planilha deve ser atualizada.
**Classificação sugerida: DOCUMENTAÇÃO DESATUALIZADA** (não é erro de lógica).

## A13. Retorno da contatora no ET200: PRM-001 × `fb_supervisaoChaves16`
**O que vi 🟢:** `docs/bt2/promessas/PRM-001*.md` diz que no ET200 "o retorno da contatora é a própria saída (provisório): não detecta contator travado ou colado; só a 1200, com contato auxiliar real, terá isso". Já `fb_supervisaoChaves16_v0.1` e `fb_bancoEt200_16_v0.3` (06/11/2026, Fase 4) tratam `fbk` como "contato auxiliar REAL" e detectam falha de retorno e contator colado.
**Hipótese:** o PRM-001 pode estar desatualizado (também diz "1200 nunca compilou", o que o Reginaldo desmentiu); ele descreve o ET200 **validado na bancada** (antes da Fase 4), e o rascunho da Fase 4 ainda não foi para o ET200; ou o PRM ficou desatualizado.
**Perguntas:** o ET200 tem contato auxiliar real ligado hoje? A bancada de 06/11 ("com o retorno SB bloqueado o comando ficou em 1; ao voltar o SB a chave LIGOU SOZINHA") foi no ET200 real?
**Impacto:** define se R-03/R-04 (SB some → CB cai; contator colado) valem hoje ou só depois da carga do pacote Fase 4.

## A14. Robô operador e modo dev no HTML de produção
`40_robo_operador_secreto.js` e `39_dev_observacao.js` fazem parte do build do medidor. **Pergunta:** ficam inertes/ocultos em campo? (Lições `bt2-licoes-teste-robo`.) **Classificação:** a definir.

## A15. Simulador e DBs reais
`simulador-dse-demo-v7` grava `DB2000` e `DB3x00`, os mesmos do fluxo real. A trava contra produção está no CLAUDE.md e em `tests/integracao/t0_trava_producao`, mas **não vi** verificação no pacote de implantação. **Pergunta:** `scripts/pacote/gerar_pacote_implantacao_*` exclui o simulador?

## O que NÃO foi feito (por regra do projeto)
- Nenhum arquivo de produção, PLC, Node-RED ou DSE foi alterado.
- O plano de correção dos itens A1, A3 e A4 está proposto na conversa e aguarda o **OK** do Reginaldo (A1 depende da tag real; A3/A4 só rótulo/comentário). Nova versão (nunca sobrescrever), gerada por script em `nodered/gerador/` ou `plc/bt2/gerador/`.
- Achados fora do escopo deveriam ir para `BACKLOG_FORA_DE_ESCOPO.md`; deixei só neste documento até a sessão principal classificar.
