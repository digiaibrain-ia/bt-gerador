# Roteiro de aplicação no 1515 (PLC de PRODUÇÃO) — DBs/FBs de teste do totem — v0.1 (17/12/2026)

**Estado: SÓ ROTEIRO. Nada foi aplicado.** Decisão do Reginaldo (17/12/2026): os blocos de teste vão no **1515** (a fábrica está em produção). Por isso cada passo abaixo tem uma **trava**: se a condição não for verdadeira, **para e não segue**. Quem aplica é o Reginaldo/manutenção no TIA; a sessão não tem acesso ao PLC.
Complementa `PLANO_ROTA_DB_TESTE_TOTEM_v0.1.md`. Blocos: `plc/bt2/totem_db_teste_v0.1/`.

## O que entra (e o que NÃO muda)
| Entra (tudo NOVO) | Não muda |
|---|---|
| DB3950, DB3952 (BC56) · DB3960, DB3962 (BC400) — dados de teste | nenhum DB, FB, FC ou OB existente (DB3000/3100/3002/3102, FB100/101, OB1…) |
| FB950 `fb950_totemEcoBC56`, FB951 `fb951_totemEcoBC400` + DBs de instância 3955 / 3965 | hardware, rede, PUT/GET (já ligado, usado pelo Node-RED atual) |
| **1 OB cíclico de interrupção novo** (sugerido OB30, 100 ms) com as 2 chamadas | o OB1 **não é editado** |

O bloco só copia `cb`→`sb` **dentro dos DBs de teste**. Não lê entrada, não escreve saída, não referencia DB de produção (conferido por teste automático no código gerado).

## Travas (todas precisam estar "OK" antes do passo 4)
| # | Trava | Quem confirma | OK? |
|---|---|---|---|
| T1 | Janela combinada com a **produção/manutenção** e alguém acompanhando o PLC | Reginaldo | ☐ |
| T2 | **Backup** do projeto TIA (arquivar `.zap`) **e** "Carregar do dispositivo" (upload) guardado, datado | Reginaldo | ☐ |
| T3 | Compilação **offline** sem erros nos blocos novos (passo 3) | Reginaldo | ☐ |
| T4 | **Visualização do download** (passo 4) lista **só objetos novos**; nenhum bloco existente marcado como alterado | Reginaldo | ☐ |
| T5 | O download **não pede STOP** da CPU. Se pedir: **cancelar** e voltar a falar com a manutenção | Reginaldo | ☐ |
| T6 | Número dos blocos livre na planilha oficial de numeração (3950–3965, FB950/951, OB30) | Reginaldo | ☐ |
| T7 | Há conexão S7 livre na CPU (o Node-RED do totem usa **4** endpoints = 4 conexões; conferir em Propriedades da CPU › Visão geral de conexões) | Reginaldo | ☐ |
| T8 | **OK explícito do Reginaldo** (por escrito no chat) para o download no 1515 | Reginaldo | ☐ |

## Passos
1. **Backup** (T2). Anote o tempo de ciclo atual da CPU (Diagnóstico › Tempo de ciclo) — será comparado no passo 6.
2. **Importar offline** (nada vai ao PLC ainda): Fontes externas › adicionar, **nesta ordem** `db3952`, `db3950`, `db3962`, `db3960` (acesso otimizado **desligado**, já vem no arquivo), `fb950`, `fb951` › "Gerar blocos a partir da fonte".
3. Criar os **DBs de instância** `db3955i_totemEcoBC56` (FB950) e `db3965i_totemEcoBC400` (FB951). Criar o **OB30** (interrupção cíclica, 100 ms, prioridade baixa) e colar as 2 linhas de `chamadas_totem_v0.1.scl`. **Compilar** o software (T3). **Conferir os offsets** dos DBs na coluna "Deslocamento": `cb.ligar X0.0 · sb.ligada X2.0 · habilitada X4.0 · cbBanco.ligar X460.0 · seletoraAuto X462.0 · comEt200Ok X462.1 · habResp X464.0 · respEcoOk X470.0` (DB de tensão: `tensaoSel W1356`). Se algum diferir, **parar** e me mandar a mensagem exata.
4. **Visualização do download** (T4, T5): selecione só "Software (somente alterações)" e olhe a lista antes de carregar.
5. Carregar (T8). Com a CPU em RUN, conferir em uma tabela de observação: `"db3950_TotemBC56_Chaves".setup.habilitada[1..13]` = TRUE (o FB habilita na 1ª varredura) e `sbBanco.seletoraAuto`/`comEt200Ok`/`sbRet.respEcoOk` = TRUE.
6. **Depois do download**: comparar o tempo de ciclo e o buffer de diagnóstico com o passo 1; conferir que o BC56/BC400 de produção seguem normais (o PC BT2 não deve mostrar mudança).
7. No PC touch: `INSTALAR_NODERED.cmd` (grava `PLC_TOTEM_IP`) e, no totem, **⚙ Chaves › Rota dos sinais › DB de teste**.
8. Teste da tela (carga **DESACOPLADA**): Liga Comando → toque numa chave (laranja → verde) → ver `cb`/`sb` no DB3950 mudarem → desligar. Para ver os bloqueios: forçar `SeletoraAuto` ou `ComEt200Ok` = FALSE na chamada do OB30.

## Como desfazer (rápido)
1. Totem: trocar para **Simulação** (nenhum sinal sai mais do Tanca) ou `pm2 stop totem-nodered`.
2. PLC: remover as 2 chamadas do OB30 (ou apagar o OB30) e carregar a alteração. Depois, se quiser, apagar FB950/951 e DB3950–3965. **Nenhum bloco de produção referencia esses blocos**, então apagar não afeta o resto.
3. Pior caso: restaurar o backup do passo 1.

## Riscos conhecidos (por honestidade)
- **Blocos nunca compilados no TIA** (nem no PLCSim): o passo 3 pode acusar erro de sintaxe/nome. Por isso a compilação é **offline, antes de qualquer download**.
- **Carga extra no 1515**: +4 conexões S7 e 1 OB a 100 ms. Pequena, mas medir (passo 6). Se faltar conexão, dá para reduzir para 2 (um endpoint compartilhado entre os dois bancos): me peça uma versão do gerador.
- **Download em CPU F (1515F)**: blocos padrão novos normalmente não exigem senha/ação de Safety, mas **confirme na visualização do download**; se aparecer qualquer coisa de F, cancelar.
- **Efeito no PC BT2**: nenhum esperado (DBs diferentes). Se o tempo de ciclo ou o diagnóstico mudar, desfazer.
- O vigia "HTML sumiu" (30 s) do fluxo copiado desliga o banco **de teste** se o totem parar de consultar — só afeta o DB de teste.

## Pergunta que ainda precisa de resposta antes de aplicar
Quem acompanha a aplicação e em que janela? (T1)
