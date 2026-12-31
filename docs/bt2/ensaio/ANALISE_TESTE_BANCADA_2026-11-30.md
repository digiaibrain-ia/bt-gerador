# Analise do teste de bancada de 30/11/2026 (medidor 1.10.223, PC BT2)

Fonte: `bt2_logs_20261130_212742.md` (log de observacao) e `AGRUPADO.md` (registros do ensaio), enviados pelo Reginaldo. Nada foi alterado em PC, PLC ou Node-RED: so leitura dos logs e do codigo do repositorio.

## Que parte do log e "hoje"
O log cobre 06/11 a 30/11. As sessoes se separam pelos intervalos entre "HTML iniciado": **17/11 = 17:09 a 19:12** (teste anterior, mesma versao 1.10.223) e **30/11 = 21:14 a 21:27** (este teste). Fora disso, o `GET /api/gerador -> 503` (x3505) e o DSE real nao conectado (Demo + PLC): esperado, nao e falha das chaves.

## O que aconteceu hoje (linha do tempo)
| Hora | Fato |
|---|---|
| 21:15 | Demo local -> Demo + PLC real (DSE simulado SIDSE, chaves reais). |
| 21:18 | "Ligar banco" BC56: 1o clique 504, 2o ok. BC400 ok. |
| 21:19-21:20 | Patamar **manual** (30, 50, 100, 107 %): Sugerir + Aplicar. Chaves dos dois bancos responderam. 2 comandos deram 504 (BC400 chave 4) e foram refeitos. |
| 21:21:47 | Muda para **Auto** ("o sistema aplica a sugestao sozinho"). 21:21:54 INICIAR. |
| 21:22:10 | Etapa 1 (30 %): 5 chaves, ok. 21:22:20 etapa 2 (50 %): ok. |
| 21:22:31 | Etapa 3 (100 %): plano de 7 passos em 6 s. **Terminou com 59 kW em vez de 72 kW.** |
| 21:24:53 e 21:25:01 | Operador liga a mao BC400 chave 3 (10 kW) e BC56 chave 13 (3 kW): 72 kW (DSE 71,8). |
| 21:25:33 | Etapa 4 (107 %): **o Auto nao comandou nada**; operador liga BC56 chave 1 (5 kW). |
| 21:25:54 | Etapa 5 (0 %): **o Auto nao abriu as chaves**; operador abriu uma a uma (21:26:23 a 21:26:46). |
| 21:27 | Ensaio finalizado e gravado. |

## Causa 1: faltou carga no 100 % (provada pelo log)
- **A conta esta certa.** A selecao foi 72 kW para alvo 72,7 (diferenca -0,7 kW, limite 80 kW). O plano final era BC56 {2,3,4,7..13} = 42 kW + BC400 {4,5,6} = 30 kW = 72 kW.
- **Ligadas de verdade:** BC56 {2,3,4,7..12} = 39 kW + BC400 {4,6} = 20 kW = 59 kW (DSE 59,5 kW = 81,8 %, igual ao 82,0 % do Registro). Faltaram **BC400 chave 5 (10 kW) e BC56 chave 13 (3 kW) = 13 kW**.
- Essas duas chaves sao exatamente as que deram **504** no 100 %: BC400 chave 5 (21:22:34, 2033 ms) e BC56 chave 13 (21:22:35, 2034 ms, e depois "quarentena" 503).
- **Por que 504:** cada comando leva em mediana ~600 ms no fluxo (BC56 603 ms, BC400 607 ms; log de comunicacao) e eles andam em fila. O Escalonador manda 3 a 5 cliques no mesmo milissegundo; o 4o ou 5o da fila passa de 2000 ms e o HTML o trata como falha. Os OK da mesma rajada levaram 1,65 a 1,86 s, a um passo do limite. Mesmo padrao do BK-PLC-03 (17/11).
- **Por que ninguem refez:** o Escalonador dispara os passos uma vez, sem conferir nem repetir. Depois do 504 a chave entra em quarentena (4 a 9 s) e outro comando sobre ela e recusado (503).
- Obs.: a chave 13 aparece nos dois lados: a ultima limpeza ("ligar antes passaria de 42 kW (sobreposicao); trocou as chaves no mesmo instante") faz um desliga + liga na mesma rajada, o que aumenta a fila.

## Causa 2: o Auto parou no 107 % e no 0 % (deduzida do codigo; o log nao registra a mudanca de estado do FB mae)
Em `fbs_virtuais_v0.13.js`: depois do plano, o FB mae confere se a carga confirmada bate com a selecao (tolerancia pequena). Com 59 kW x 72 kW nao bate. Passados `FOLGA_CONF_S = 20 s` ele entra em **FALHA** e fica assim: "nada e recalculado nem reaplicado ate rearma()" (so o operador rearma, e so com o DSE respondendo). Por isso nao houve plano na etapa 4 nem abertura na etapa 5, mesmo depois de o operador completar as chaves a mao.
- **Ponto de seguranca:** na etapa 0 % (desligamento) o Auto deveria abrir as chaves mesmo em FALHA. Hoje as chaves ficaram ligadas ate o operador abrir. Nao e perigo de pessoa (carga desacoplada nos testes), mas e o sentido seguro.

## Versoes (o que realmente roda)
| Item | PC BT2 (bancada) | Repositorio (mais novo) |
|---|---|---|
| HTML medidor | **1.10.223** (17/11) | 1.10.231 (19/11) e modular em dashboard/src |
| Fluxo chaves BC56 / BC400 | v3.7 / v3.6 (tag no log: chaves-v2.5) | v3.13 / v3.12 |
| Fluxos DSE / registro / logs | servidor-deepsea v3_7, cliente-156-dse-plc-ensaio v4.0, registro-ensaio-db2100 v1.10, dev-logs v1.3 | v3_8 e mais novos |
| PLC 1515 | fb100_setupChaves v0.4, db3000/db3100 v0.3, fb101_ComEt200 v0.8 (06/11) | igual |
| ET200 | entrega v0.7 (16 e 17/11): fc_bancosEt200 v0.7, fb_bancosEt200 v0.2, fb_bancoEt200_16 v0.4 | igual (ultima) |
| PLC de Carga 1200 | nao instalado | entrega v0.17, rascunho nao compilado |
Conclusao: o teste de hoje reproduz o estado de 17/11 como o Reginaldo queria. Os problemas acima existem nessa versao; nao foi testado se as versoes 1.10.224 a 1.10.231 e os fluxos v3.8 a v3.13 mudam isso.

## Propostas (NADA aplicado; esperam OK do Reginaldo e vao para versao nova)
1. Escalonador: espacar as chaves do mesmo banco (ex.: 300 a 600 ms) em vez de rajada, e/ou janela de confirmacao proporcional ao tamanho da fila (hoje fixa em 2 s).
2. Reconciliar em vez de desistir: depois de um 504, reler o estado e repetir a chave que ficou faltando antes de o FB mae julgar.
3. FB mae em FALHA: na etapa 0 % abrir as chaves mesmo assim; e mostrar na tela, de forma clara, "Auto em FALHA: clique Rearmar".
4. Corrigir o texto do aviso 504 para dizer "confira o estado" apenas quando nao houve retorno (BK-PLC-03 ideia 3).
5. Prova na bancada antes de atualizar (PC, PLC e Node-RED juntos, com backup): repetir o 100 % no Auto com 300 ms entre chaves e conferir 72 kW.
