# Escalonador: espaço entre chaves (medidor 1.10.232) · 01/12/2026

## Qual era a última versão
**1.10.231** (19/11/2026), a mais nova em `dashboard/ferramentas/` e em `dashboard/src` (o build de `src` reproduz o `.html` byte a byte, conferido). O PC da bancada roda a **1.10.223** (17/11). A 1.10.232 foi gerada sobre a 231, sem sobrescrever nenhuma anterior.

## O que muda (231 -> 232)
| | 1.10.231 | 1.10.232 |
|---|---|---|
| Chaves do mesmo passo | todas no mesmo milissegundo (rajada) | **uma por vez, 500 ms entre elas** |
| Campo na tela | não existe | "Espaço entre chaves (ms)" em Detalhes do Patamar (0 = rajada, como antes) |
| Checagem do estado da chave | na hora de montar o passo | na hora de **cada clique** |
| "Abrir TODAS" / novo Aplicar | cancela os passos futuros | cancela também os **cliques que faltam** de um passo |
| Duração do plano | soma dos passos e pausas | soma **mais** o espaçamento (cronômetro e FB mãe esperam o tempo certo) |
| Ordem dentro do passo | desliga, depois liga | igual |
| Valor guardado no navegador | — | quem não tem o campo ganha 500 automaticamente |

Arquivos alterados: `dashboard/src/js/principal/33_patamar_guiado.js` (22 linhas), `19_historico_de_versoes.js` (item novo no topo), `versao.json`. O `.html` é gerado por `node dashboard/build/build.js`. Fluxos Node-RED e blocos do PLC: **não mudam**.

## Por quê
Teste de 30/11 (`ANALISE_TESTE_BANCADA_2026-11-30.md`): cada comando leva cerca de 600 ms no fluxo, em fila, e a confirmação vence em 2 s. Com 3 a 5 chaves no mesmo milissegundo, a última dava 504 e faltavam 13 kW no 100 %. Com 500 ms entre chaves a fila quase não se forma (cada comando termina quando o próximo sai).

## O que foi provado e o que não foi
- **Provado (PC de desenvolvimento, Demo local, sem PLC):** campo existe com 500; com 500 ms o menor intervalo entre cliques foi 499 ms; com 0 ms volta a rajada (0 ms); sem erro de JavaScript; `tests/build_modular.test.js` e `tests/modulos_entregues.test.js` passam; o teste do tracejado do Patamar (`patamar_sugerir_e_tracejado_10s.js`) continua passando. Teste novo: `tests/e2e/escalonador_espaco_chaves.js`.
- **NÃO provado (depende da bancada):** que 500 ms elimina os 504 com PLC + ET200 reais. É valor ASSUMIDO. Ajuste pelo campo, sem nova versão: se ainda der 504, suba para 600 a 800 ms; se estiver lento demais e sem 504, desça.
- **Custo:** cada passo com N chaves leva (N-1) x 0,5 s a mais. O degrau de 100 % do teste (plano de 7 passos em 6 s) deve ficar de 6 a 10 s mais longo (estimativa; não medida com PLC).

## O que NÃO foi feito (continua aberto, precisa de OK)
- Tentar de novo depois de um 504 e reconciliar o estado (BK-PLC-04).
- FB mãe em FALHA: abrir as chaves no 0 % e deixar o "Rearmar" visível (BK-FBV-01).
Sem isso, se um 504 ainda acontecer, o Auto continua parando no 100 % até o operador rearmar.

## Cuidado antes de levar ao PC
A 1.10.232 = 1.10.223 **mais** os passos 224 a 231 da auditoria (alarmes com debounce, catch vazios, kW a 100 % ao Node-RED, modularização). Esses passos não foram testados na bancada. Se o objetivo é isolar o efeito do espaçamento, dá para gerar uma 1.10.223 + espaço (uma única mudança). Atualização segue a ordem do CLAUDE.md: backup, só o `.html` novo em `.node-red/public/html` (os fluxos não mudam), OK do Reginaldo, carga de potência desacoplada.
