# Patamar conduzido pelo PLC — especificação v0.3 (02/12/2026)

**v0.3 (correção de numeração):** o Patamar do PLC é o **FB108** `fb108_patamarPlc` e o diagnóstico é o **FB107** `fb107_diagCb`. A v0.2 dizia FB106 (Patamar) e FB105 (diagnóstico) por **erro**: esses números já são dos rascunhos do lote por máscara (`fb105_loteMascara`, `fb106_loteMascara32`, Passo 10) e não estavam na planilha. Planilha corrigida: `PLANO_NUMERACAO_BLOCOS_PLC_v7.5.xlsx`.

**Numeração** (plano `docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.5.xlsx`; em divergência vale o Excel): FB107 `fb107_diagCb`, FB108 `fb108_patamarPlc`; por banco: base + 8 = interface, base + 9 = instância do FB108, base + 10 = instância do FB107. A v0.1 usava números fora do plano (FB200, DB3020/3030) e foi substituída.

**Status:** especificação + bloco SCL em **rascunho** (`plc/bt2/patamar_plc_v0.3/`) + modelo e testes em JavaScript (`tests/fb/patamar_plc*.js`, 11 cenários passam). **Nada foi compilado no TIA nem instalado.** Nenhuma mudança em PLC, Node-RED ou HTML de produção (regra do projeto: backup + OK explícito do Reginaldo antes de qualquer implantação).

## 1. Por que
Medido na bancada (01 a 02/12): ~7 % de cada bit escrito pelo Node-RED não pega na primeira tentativa (individual ~5 %, grupo de 3 ~25 %, grupo de 8 ~50 %). O caminho PLC → ET200 (PUT/GET) não mostrou perda: `sb` acompanhou `cb` em ~180 ms em todas as transições. Com o Patamar nascendo no PLC, o comando deixa de usar o caminho com perda e deixa de depender de navegador, rede e Node-RED.

## 2. Decisões do Reginaldo (02/12/2026)
| # | Decisão |
|---|---|
| 1 | Em **Manual**, ao desabilitar uma chave o PLC só mostra a diferença (não repõe com outra). O HTML pode oferecer "Sugerir" (rodízio JS) que só propõe; o operador confirma com Aplicar. |
| 2 | Reentrada: **Manual** = só no Aplicar; **Auto** = entra sozinha, em grupos. Sempre gradual (grupo, espaço, limite de kW). |
| 3 | Limite de kW por passo: usar o **degrau/capacidade** do gerador (card de capacidade, C2); não há número fixo na spec. Parâmetro `kwPassoMax` (0 = sem limite). |
| 4 | Degrau em Manual: Patamar Auto do PLC **suspenso** (só monitora). Manual → Auto: o PLC **adota o que está ligado** e só muda com nova seleção (`selId`). |

## 3. Quem manda em cada chave
| Estado | Dono |
|---|---|
| Auto | PLC (Patamar) |
| Manual | Operador escolhe; PLC só executa (no Aplicar) e confere |
| Desabilitada | Ninguém: aberta e fora do plano. Desabilitar **abre na hora**, em qualquer modo |

## 4. Interface (BC56 `db3008_BC56_PatamarIf` = DB3008; BC400 `db3108_BC400_PatamarIf` = DB3108; `udt_patamarIf`)
HTML/Node-RED escreve **um pedido** (máscaras Word; 1 escrita por campo):
`ativo`, `modo` (0 Manual, 1 Auto), `selecao` (Word), `selId`, `aplicarId`, `rearmaId`, `grupo` (3), `espacoMs` (1000), `confMs` (3000), `histMs` (2000), `kwPassoMax`, `kwTotalMax`.
O PLC devolve: `respAplicarId` (eco), `estado`, `motivo`, `passo`, `planoMask`, `aplicadaMask`, `confirmadaMask`, `pendenteMask`, `bloqueadaMask`, `falhaMask`, `kwPlano`, `kwAplicado`, `kwDiferenca`, `vida`.
Mesmo padrão pedido/resposta com eco que o FB101 v0.8 já usa na habilitação.

## 5. Regras do bloco (fb108_patamarPlc)
1. `ativo = FALSE` (padrão do DB): o bloco **não escreve em nenhuma chave**. Pode ser instalado sem mudar nada.
2. **Abrir** (desabilitada: sempre; não selecionada: se autorizado) acontece no mesmo ciclo e nunca espera.
3. **Entrar** em grupos de até `grupo` chaves, em ordem de índice, respeitando `kwPassoMax` e `kwTotalMax`; depois de enviar o grupo espera o retorno (`sb`) de todas em `confMs`; só então espera `espacoMs` e envia o seguinte.
4. **Histerese:** uma chave que foi aberta só pode fechar de novo depois de `histMs` (não bater contator).
5. **Falha:** sem retorno no prazo → `estado = 4`, `falhaMask`, nenhum grupo novo. `rearmaId` ou novo Aplicar limpam. Abrir continua funcionando.
6. **Intertravamento:** só liga com banco ligado, seletora em Auto e `ComOk`; senão `estado = 3`, `motivo = 1`. O FB101 continua zerando `CbLigar` quando o banco cai e o FB100 continua zerando chave desabilitada.
7. **Desabilitar durante o grupo:** a chave sai do grupo e a sequência segue.
8. **Manual:** `selecao` não executa; `estado = 2` (aguarda Aplicar) e `pendenteMask`/`kwDiferenca` mostram a diferença. Aplicar: abre o que saiu e entra o novo em grupos.

## 6. Contrato com Node-RED/HTML (fase 2 — **não implementada**)
- Com `ativo = TRUE`, o Node-RED **não pode** escrever `CbLigar` direto para o Patamar (rotas `/ligar` e `/lote` respondem 409 enquanto o PLC conduz); clique de chave em Manual vira edição de `selecao` + Aplicar.
- Novas rotas (ex.: `POST /api/patamar/56/pedido`, `GET /api/patamar/56`) com a reescrita já existente do fluxo (idempotente) para o pedido.
- O HTML lê `estado/motivo/masks` e desenha Plano × Aplicado × Confirmado; o `vida` mostra se o bloco está vivo.
- PLC e Node-RED mudam juntos (regra do projeto).

## 7. Critérios de aceitação
- **Modelo (feito):** A1 a A11 em `tests/fb/patamar_plc.test.js` (grupos e espaço; Manual só no Aplicar; desabilitar abre na hora e não repõe; reabilitar manual/auto; desabilitar durante o grupo; kW por passo e total; falha e rearme; intertravamento; Manual → Auto sem salto; `ativo = FALSE`; Aplicar retira e coloca).
- **PLCSIM (a fazer):** os mesmos cenários contra o SCL compilado.
- **Bancada (a fazer):** Validação equivalente (lote de 1, 3 e 8, 10 repetições, dois bancos): 0 passos com falha e **0 reescritas do Node-RED** no caminho do Patamar (o comando agora nasce no PLC).

## 8. Fora do escopo / riscos
- O SCL **não foi compilado** (pode haver ajustes de sintaxe no TIA). Offsets do UDT a conferir no TIA.
- O `fc100_cardBancoCargas_BT2` não foi exportado: confirmar que não escreve em `CbLigar`.
- Diferença modelo × SCL: tempos com `TON` (relógio do CPU) vs. soma de ms; até 1 ciclo.
- O rodízio/plano de carga continua no HTML/FB mãe; o PLC só executa a seleção.
- Manual single-key e Setup continuam passando pelo Node-RED (~7 % por bit; a reescrita continua necessária nessas rotas).

## 9. Numeração (plano v7.5)
| Item | BC56 | BC400 | BC59,5 / BC550 (futuro) |
|---|---|---|---|
| Interface do Patamar (base + 8) | `db3008_BC56_PatamarIf` | `db3108_BC400_PatamarIf` | DB3208 / DB3308 |
| Instância do FB108 (base + 9) | `db3009i_BC56_Patamar` | `db3109i_BC400_Patamar` | DB3209 / DB3309 |
| Instância do FB107 diagnóstico (base + 10) | `db3010i_BC56_DiagCb` (já instalada) | `db3110i_BC400_DiagCb` (já instalada) | DB3210 / DB3310 |
FB102/FB103 = BC59,5 (32 chaves); FB104 = PUT do DSE; FB105/FB106 = rascunhos do lote por máscara; FB107 = diagnóstico; FB108 = Patamar. Livres: FB109 em diante. Os FB espelhos dos FB do JS **não têm faixa reservada** na planilha (proposta: FB110–FB149 filhos do banco e FB50–FB99 orquestrador/cards; a confirmar). Os tipos (`udt_patamarIf`, `udt_diagCbEvento`) ficam em *PLC data types*, sem número.

## 10. Fase 2 (02/12/2026): fluxo e HTML — implementado em rascunho
- **Fluxo** `nodered/flows/bt2/patamar-plc-api-v0.2.json` (gerador `nodered/gerador/gerar_patamar_api_v0.2.py`): `GET /api/patamar/{56,400}` (cache da leitura ciclica de 200 ms; 503 se > 2,5 s), `POST .../pedido`, `.../aplicar` (confirma pelo ECO `respAplicarId`) e `.../rearma`. Um pedido por vez (429 se ocupado), confirmacao pela leitura de volta, reescrita idempotente (padrao: apos 800 ms, ate 2x) e 504 se nao conferir em 2 s. Uma conexao S7 por banco (DB3008 BC56, DB3108 BC400): se um DB nao existir o outro continua.
- **Guarda 409**: `chaves-56 v3.17`, `chaves-400 v3.16`, `chaves-550 v1.17`, `chaves-595 v1.17` (gerador `gerar_guarda_patamar_v0.1.py`): `/ligar` e `/lote` com chaves a ligar respondem `409 PATAMAR_NO_PLC` quando o Patamar esta ativo (global `patamar_ativo_<banco>`, leitura < 3 s); **desligar continua permitido**. Sem o fluxo do Patamar, nada muda.
- **HTML** (medidor 1.10.241, `42_patamar_plc.js`): botao "Patamar no PLC" abre o painel: chaves clicaveis, Enviar selecao, Aplicar, Rearmar, modo Manual/Auto, parametros; mostra plano, comandada, confirmada, falha, desabilitada, kW e o batimento do PLC. "PLC conduz o Patamar" so habilita depois de confirmar a carga DESACOPLADA. Botoes ficam desabilitados enquanto um pedido esta em andamento.
- **Testes**: `tests/integracao/fase4/zz_patamar_api.test.js` (B1..B9 + G1) e `zz_patamar_plc_html.test.js` (H1..H6), com o **modelo** do FB108 emulado no PLC simulado (`tests/integracao/patamar_plc_emul.js`) e ET200 simulado. Prova o fluxo e o HTML contra o comportamento DECIDIDO do bloco; **nao** prova o SCL compilado nem o 1515.
- **Ainda nao feito**: o *Patamar Guiado* do HTML continua usando o caminho antigo (lote pelo Node-RED); ligar o plano dele ao pedido do PLC (e o botao "Sugerir") e a fase 3. Variaveis de ambiente da aba: `CONF_JANELA_MS`, `REESCREVE_APOS_MS`, `REESCREVE_MAX`.
- **Para usar na bancada**: PLC com FB108 e DB3008/3108 (e FB107/DB3010 opcional), `PLC_IP` no Node-RED, importar o fluxo `patamar-plc-api` e os 4 de chaves novos, abrir o medidor 1.10.241. O padrao `ativo = FALSE` mantem tudo como esta ate o operador ativar.
