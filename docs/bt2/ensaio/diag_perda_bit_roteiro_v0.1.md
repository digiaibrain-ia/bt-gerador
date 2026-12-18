# Diagnóstico da perda de ~7 % do 1º envio de um bit — roteiro de bancada v0.1 (03/12/2026)

**Só bancada. Carga de potência DESACOPLADA. Nada disto vai para o PC de produção.** Nenhuma mudança no PLC sem backup do TIA e OK do Reginaldo.

## O que se quer descobrir
O Node-RED escreve 1 bit; em ~7 % das vezes (o FB107 cita ~14 % dos comandos; **os dois números são aproximados, nenhum foi medido por bit**) o bit não fica. A reescrita (800 ms) resolve, mas a causa é desconhecida. O kit mede a taxa **por escrita** e separa as causas possíveis.

## Hipóteses e o que as separa
| H | Hipótese | Rodada que decide | Sinal |
|---|---|---|---|
| H1 | O programa do 1515 sobrescreve o bit no mesmo ciclo | `scratch-unica` x `real-unica` | scratch ≈ 0 % e real > 0 % → H1. Os dois iguais → H1 descartada |
| H2 | Leitura antiga: o bit chegou, o `s7 in` mostrou o valor velho | qualquer rodada | `perdida = 0` e `ok_tarde` alto, `tOk` perto do ciclo de leitura → é atraso, não perda |
| H3 | Colisão de pedidos na mesma conexão S7 (escrita + leitura cíclica) | `scratch-unica` x `scratch-separada` | unica > 0 % e separada ≈ 0 % → H3 |
| H4 | Bits do mesmo byte (ler-modificar-escrever do byte) | `padrao=mesmo_byte` x `padrao=bytes_diferentes` | perda maior no mesmo byte → H4 |

Classes no CSV de escritas: `ok_1a` (a 1ª leitura depois da escrita já mostra o alvo), `ok_tarde` (aparece depois, `tOkMs`), `perdida` (não aparece em `janelaMs`), `voltou` (apareceu e sumiu), `erro_escrita` (o nó S7 deu erro explícito), `sem_leitura`.

## Passo a passo (cada rodada ≈ 8 min com n=150 e intervalo 3 s)
0. Preparo (uma vez, com OK): backup do TIA e do Node-RED; importar no 1515 de **bancada** o `plc/bt2/diagnostico_perda_bit_v0.1/db3999_diagBit_v0.1.db` (acesso otimizado desligado, PUT/GET ligado; número provisório, conferir na planilha). Importar **um** fluxo `diag-perda-bit-*` por vez, em um Node-RED **de bancada**; definir `PLC_IP` do PLC de bancada.
1. `scratch-unica` (n=150, `um_bit`).
2. `scratch-separada` (n=150, `um_bit`).
3. `scratch-unica` com `-Padrao mesmo_byte` e depois com `-Padrao bytes_diferentes` (n=160 cada).
4. `real-unica` (n=150) — escreve nos CbLigar1..16 do DB3000; **carga desacoplada**, banco desligado, e só com OK do Reginaldo. Se der, `real-separada` também.
5. Em cada rodada: `.\rodar_diag_perda_bit_v0.1.ps1 -Variante <variante> -Rotulo <rotulo> -N 150` (script em `scripts/diagnostico/`; gera `<rotulo>_escritas.csv` e `<rotulo>_leituras.csv`).
6. Análise: `python3 scripts/diagnostico/analisa_perda_bit_v0.1.py scratch_unica=scratch_unica_escritas.csv scratch_sep=scratch_separada_escritas.csv real_unica=real_unica_escritas.csv --leituras scratch_unica=scratch_unica_leituras.csv`. Imprime taxa com intervalo de confiança, por bit/byte/alvo, rajada, fase do ciclo e a **leitura da matriz**.
7. Mandar para a sessão os CSV (sem IP/senha) e, se der, o resultado do passo 8.

## Lado do PLC (confirma H1 sem adivinhar)
8. **FB107** (`plc/bt2/diagnostico_cb_v0.1/fb107_diagCb_v0.4.scl`, ainda **não compilado**): conta as subidas do `CbLigar` que o 1515 viu e as quedas internas. Rodando `real-unica`, compare `nSubidas` com o número de escritas e as reescritas do log:
   - 1 subida para escrita reescrita → a 1ª escrita não chegou ao PLC;
   - subida + queda **interna** → o programa derrubou (o motivo vem no evento);
   - subida + queda **externa** → alguém de fora escreveu FALSE.
   Limite: só vê o que dura ≥ 1 ciclo do OB1. Para "quem escreveu", use o **Trace do TIA** no bit (gatilho na borda, ciclo do OB1) — anotar o resultado.

## O que anotar junto (não temos hoje)
- versão do `node-red-contrib-s7comm`/`node-red-contrib-s7` e do Node-RED no PC de bancada;
- ciclo configurado do endpoint (200 ms na produção) e o tempo de ciclo do OB1 (TIA, diagnóstico online);
- cabo/rede: PC↔1515 direto, ou passando por switch; outras conexões S7 abertas no 1515 (IHM, TIA online) durante a rodada;
- se o TIA estava online/observando o DB (isso muda a carga de comunicação).

## Limites honestos
- O instrumento foi provado só no PLC simulado (`tests/integracao/fase4/zz_diag_perda_bit.test.js`, 7/7): ele conta perda, atraso e erro corretamente. **Não prova a causa no PLC real.**
- O relógio é do PC; a "fase do ciclo" é só indicativa.
- Amostra: com ~150 escritas, 0 perdas só permite dizer "abaixo de ~2 %"; 7 % verdadeiro aparece como 4–17 %. Para comparar duas rodadas use ≥ 150 cada.
- O padrão `um_bit` alterna 1/0; uma escrita perdida pode fazer a seguinte parecer "ok" sem ter feito nada (intervalo de 3 s > janela de 2 s evita confundir a classificação da própria escrita perdida).
