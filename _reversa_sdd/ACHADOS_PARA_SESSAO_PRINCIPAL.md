# Achados do Reversa para a sessão principal

> Gerado em 2026-12-14 pelo Arqueólogo (módulos analisados: `plc-bancos-cargas`, `plc-comunicacao-et200-1200`, `nodered-chaves-api`).
> **Objetivo:** cada item abaixo é uma observação lida no código. O Reversa **não sabe** se é erro ou decisão consciente que faltou escrever na documentação. A sessão principal (que conhece o histórico) deve classificar cada um.
> Nada foi alterado em arquivo de produção. Escala: 🟢 confirmado no código · 🟡 inferido · 🔴 lacuna.

## Como usar
Para cada item: ler **O que vi**, conferir **Evidência**, responder **Perguntas** e marcar a **Classificação**: `ERRO` · `DECISÃO (documentar)` · `PENDENTE CONHECIDO` · `FALSO ALARME`.

## Resumo
| # | Achado | Gravidade provável | Já no BACKLOG? |
|---|---|---|---|
| A1 | `EnsaioAtivo` fixo em `FALSE` nas chamadas | Alta (segurança) | Sim (linha 99) |
| A2 | Blocos "não compilados / não testados" e offsets "a conferir" | Alta (risco de implantação) | Parcial |
| A3 | Rótulo de versão do `fc_chamadasBancos_BT2` inconsistente | Baixa | Não |
| A4 | Comentários do FB100 citam DB154/DB162 (numeração antiga) | Baixa | Não |
| A5 | FC4 do ET200 não está no repositório | Média | Não confirmado |
| A6 | `MANIFESTO_PLC_1515_BT2.md` desatualizado (FB100 v0.3 / FB101 v0.7) | Baixa | Não |
| A7 | Intertravamento "banco ligado" duplicado (PLC e Node-RED) | Média | Não |
| A8 | `rTeoricoOhm` ainda exposto pela API, sempre 0,0 | Baixa | Não |
| A9 | Capacidade em modo `registrar` (não recusa) | Média | Sim (decisão) |
| A10 | Só o BC56 foi lido a fundo nos fluxos de chaves | Limite da análise | — |
| A11 | Várias versões vigentes lado a lado | Baixa | — |

---

## A1. `EnsaioAtivo := FALSE` fixo nas chamadas
**O que vi 🟢:** o FB100/FB102 tem uma trava: se `EnsaioAtivo = TRUE`, zera `CbLigar` de todas as chaves (REGION 2). Mas o `fc_chamadasBancos_BT2_v0.2.scl` chama os 4 bancos com `EnsaioAtivo := FALSE` e o comentário `// TODO: tag real do DB "Dados do ensaio"`.
**Evidência:** `plc/bt2/bancos_cargas/fc_chamadasBancos_BT2_v0.2.scl:22` (e a mesma linha repetida para BC400, BC595, BC550); `fb100_setupChaves_v0.4.scl` REGION 2; `BACKLOG_FORA_DE_ESCOPO.md:99` ("a tag real ainda não existe no PLC").
**Por que importa:** na prática a trava "ensaio em andamento desliga as chaves do Setup" **nunca dispara**. O Setup (calibração) pode acionar chave durante um ensaio, se o HTML/Node-RED permitir.
**Hipóteses:**
- (a) Decisão provisória: o DB "Dados do ensaio" ainda não existe, e a proteção está só no Node-RED/HTML (ex.: vigia, validações).
- (b) Esquecimento: ninguém voltou ao TODO depois que o DB2100 (snapshot) passou a existir.
**Perguntas para a principal:**
1. Existe hoje algum bit no PLC que significa "ensaio ativo" (DB2100 `etapa`? `preenchValido`? DB52 `ledManual`)?
2. O Node-RED bloqueia `selecionar`/`salvar` durante ensaio? (Não vi essa regra nas validações de `chaves-56-api-v3.13`; só "banco ligado", "chave habilitada" e "Setup em andamento".)
3. É aceitável ir à bancada com a trava inativa (carga desacoplada)?
**Se for erro:** nova versão por script (`gerar_banco_v0.4.py` → `fc_chamadasBancos_BT2_v0.3.scl`) ligando a tag real; precisa do **nome do DB e do campo**.

## A2. Blocos "RASCUNHO, NÃO compilado no TIA, NÃO testado no PLC"; offsets "a conferir"
**O que vi 🟢:** FB100 v0.4, FB102 v0.2, FB101 v0.8, FB103, FB104/105, `fb_bancoEt200_*`, `fb_supervisaoChaves16`, `fb_bancoCarga*` e os DBs gerados trazem o aviso. Os DBs trazem "OFFSETS (calculados; CONFERIR na coluna Deslocamento do TIA)". Pontos abertos: tipo `Remote` em `VAR_INPUT`, `P#DBn.DBX4.0 BYTE 196` como VARIANT, limite ~212 B por job PUT/GET.
**Evidência:** cabeçalhos de `fb101_ComEt200_v0.8.scl`, `fb104_Com1200Espelho_v0.1.scl`, `db3000_BC56_Chaves_v0.3.db`.
**Por que importa:** o Node-RED v3.13 já usa offsets fixos do DB3000/DB3002 (ex.: `DB3002,INT1356`, `DB3000,X0.0`). Se o TIA calcular offsets diferentes dos "calculados", leituras e **escritas** vão para o endereço errado.
**Hipótese:** é a etapa normal antes da bancada (checklist `docs/bt2/migracao/CHECKLIST_BANCADA_v0.1.md`), não um defeito.
**Perguntas:**
1. Algum destes blocos já foi compilado no TIA depois desses comentários? Se sim, o aviso está desatualizado.
2. Há registro (print/exportação) dos offsets reais do DB3000 e DB3002?
**Observação:** isso só se resolve com TIA e bancada. Não alterar o texto antes do resultado.

## A3. `fc_chamadasBancos_BT2`: título v0.2, `VERSION : 0.1`
**O que vi 🟢:** arquivo `..._v0.2.scl`, `TITLE = fc_chamadasBancos_BT2 v0.2`, mas `VERSION : 0.1`; o comentário interno diz "v0.1 (03/11/2026)".
**Evidência:** `fc_chamadasBancos_BT2_v0.2.scl:2,5,7`; origem no gerador `plc/bt2/gerador/gerar_banco_v0.3.py` (linhas ~356 e ~359).
**Hipóteses:** (a) o gerador subiu o título e esqueceu a linha `VERSION`; (b) o `VERSION` do TIA segue outra regra (versão do bloco, não do arquivo). O próprio FB101 diz que "o nome do bloco no TIA não leva versão", então pode haver convenção diferente.
**Pergunta:** qual é a regra: `VERSION` = versão do arquivo ou do bloco?
**Impacto:** só rastreabilidade.

## A4. Comentários do FB100 citam `DB154 / DB162` e `db150 / db158`
**O que vi 🟢:** o cabeçalho do `fb100_setupChaves_v0.4.scl` diz "INSTANCIAS: DB154 = BC56 (db150_BC56_Chaves), DB162 = BC400 (db158_...)". O FC vigente usa `db3004i_BC56_SetupChaves`, `db3104i_BC400_SetupChaves`, etc.
**Evidência:** `fb100_setupChaves_v0.4.scl` linhas 11 e 14; `fc_chamadasBancos_BT2_v0.2.scl`.
**Hipótese:** o comentário é histórico (o FB100 é o mesmo antes e depois da renumeração) e foi deixado de propósito até o PLC real migrar. O `MANIFESTO` confirma que o PLC real ainda está na numeração antiga (DB150…).
**Pergunta:** os comentários devem refletir a numeração **do PLC de hoje** (antiga) ou **a de destino** (DB3xxx)? Enquanto a migração não acontece, os dois estão "certos" em momentos diferentes.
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
**O que vi 🟢:** o arquivo de capacidade vem com `"modo": "registrar"`; só `recusar` bloqueia ligar acima de 110 % de `kw100`. `kw100` e `degrau.max_kw` são `null` (limite não avaliado). O texto diz: só mudar após bancada com carga desacoplada e OK do Reginaldo.
**Hipótese:** decisão consciente, bem documentada. Incluído só para constar que o limite **não protege hoje**.
**Pergunta:** há data prevista para a validação?

## A10. Limite da análise
Só o fluxo **BC56 v3.13** foi lido função a função. BC400 v3.12, BC550 v1.13 e BC595 v1.13 foram conferidos por contagem de nós e rotas (mesma estrutura). Se houver divergência real entre eles, ela não foi vista. Os fluxos são gerados por script (`nodered/gerador/*.py`), o que reduz o risco, mas não o elimina.

## A11. Várias versões lado a lado
`nodered/flows/bt2/` guarda `chaves-56-api-v3.7..v3.13` etc. e `plc/bt2/` guarda `entrega_1200_v0.5..v0.17`. Assumi como vigente a **maior versão** e tratei as outras como histórico. Se algum banco estiver rodando versão anterior em produção, o `docs/padroes/` (mapa de versões) deve dizer; ainda não cruzei.

---

## O que NÃO foi feito (por regra do projeto)
- Nenhum arquivo de produção, PLC, Node-RED ou DSE foi alterado.
- O plano de correção dos itens A1, A3 e A4 está proposto na conversa e aguarda o **OK** do Reginaldo. Nova versão (nunca sobrescrever), gerada por script em `nodered/gerador/` ou `plc/bt2/gerador/`.
- Achados fora do escopo deveriam ir para `BACKLOG_FORA_DE_ESCOPO.md`; deixei só neste documento até a sessão principal classificar.
