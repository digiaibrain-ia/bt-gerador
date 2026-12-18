# Tempo de cada etapa do comando de chave (1515 -> ET200) — v0.7 (08/12/2026; v0.7 tira o UDT: cada estatistica virou um array nMed/ultMs/minMs/maxMs/somaMs[chave, acao, trecho])

**Status: RASCUNHO. Nao compilado no TIA, nao testado no PLC.** A logica foi provada so em modelo JavaScript (`tests/fb/tempo_etapas.test.js`). **Somente leitura:** nenhum bloco escreve em comando, saida ou retorno. Pode ser removido sem efeito no resto.
**Mudanca no PLC (1515 e ET200): backup do TIA e do PLC antes, e OK explicito do Reginaldo.** Carga de potencia DESACOPLADA.

## Por que
O Node-RED so enxerga o comando (`CbLigar`) e o retorno (`SbLigada`) no DB do 1515. O que acontece no meio (montar o pacote, PUT, o ET200 tratar, a saida, o retorno, o GET) so os proprios PLCs enxergam. Cada PLC mede **a sua duracao** (os relogios nao sao sincronizados), e a conta fecha assim:

| Medido por | Trecho | Nome |
|---|---|---|
| 1515 | comando visto -> pacote com o comando montado (`ReqPut`) | trecho 1 |
| 1515 | comando visto -> PUT concluido (o ET200 recebeu) | trecho 2 |
| 1515 | comando visto -> `SbLigada` acompanhou | trecho 3 (= o `sbMs` do HTML) |
| ET200 | comando visto no DB38/39 -> saida da contatora mudou | trecho 1 |
| ET200 | comando visto no DB38/39 -> retorno acompanhou | trecho 2 |

**Tempo fora do ET200 (espera do PUT + transito + GET)** = trecho 3 do 1515 − trecho 2 do ET200. E uma estimativa (o ET200 enxerga o comando um pouco depois de recebe-lo).
Hoje o retorno do ET200 e provisorio (a propria saida): o trecho 2 do ET200 ~ trecho 1. **Depois da reforma, com o contato NA da contatora, o trecho 2 do ET200 menos o trecho 1 e o tempo real da contatora entrar.**

## Arquivos
| Arquivo | Onde | Para que serve |
|---|---|---|
| `fb109_tempoEtapas_v0.7.scl` | 1515 | mede os 3 trechos por chave e acao |
| `fb5_tempoEt200Banco_v0.7.scl` + `fb4_tempoEt200_v0.7.scl` | ET200 | mede os 2 trechos dos dois bancos |
| `chamadas_tempoEtapas_v0.7.scl` | OB1 de cada PLC | as chamadas (conferir nomes) |
| `nomes_tabela_observacao_*_v0.7.txt` | TIA | nomes para a tabela de observacao |

## Usar
1. Backup e OK. NO ET200 importe PRIMEIRO fb5_tempoEt200Banco (FB5) e DEPOIS fb4_tempoEt200 (FB4), que usa o primeiro (a v0.5 deu "Data type UDInt is unknown": o ET200 nao tem UDInt, v0.7 usa DInt). Importar (v0.7: **sem UDT**, so os FBs; a v0.2 dava "Data type ... udt_tempoStat is unknown"), criar os DBs de instancia (`db3020_tempoEtapas`, `db3120_tempoEtapas`, `db42i_tempoEt200`; confira se os numeros estao livres) e inserir as chamadas.
2. Escrever TRUE em `.zera` (1515) e em `zeraBC56`/`zeraBC400` (ET200). Eles voltam a FALSE sozinhos.
3. Rodar o **Registro de tempos das chaves** (HTML v0.7) normalmente.
4. Ao final, na tabela de observacao ONLINE de cada PLC, copiar as colunas **Nome e Valor de monitoramento** e colar nas duas caixas do HTML (secao 4). O HTML monta a tabela por chave e baixa tudo no `.json`.

## Limites honestos
- So ve o que dura pelo menos 1 ciclo do OB1 (`CicloMaxMs` mostra o pior ciclo de cada PLC: essa e a resolucao).
- Numero do DB e nomes de tags seguem o plano atual e **precisam de conferencia no projeto**.
- Provado so no modelo JavaScript; compilar e rodar no PLC e com voce.
