# Registro de tempos das chaves — 1a medicao na bancada (09/12/2026)

Arquivo: `tempos_chaves_2026-12-09T00-51-48.json` (HTML v0.5, retorno = "Ligada do programa", PROVISORIO; notebook -> Node-RED -> PLC). Carga DESACOPLADA. Pausa 1000 ms, janela 15 s, 3 repeticoes, individual + grupo de 3, BC56 e BC400. Duracao 867 s (14,5 min), 252 passos.

## O que foi medido (so os passos validos: 198)
| Etapa | Mediana | Observacao |
|---|---|---|
| Comando aceito (HTTP 200 do Node-RED) | ~590 ms | inclui a escrita e a conferencia no PLC |
| 1515 viu o comando (cbLigar) | ~235 ms | |
| Retorno (Ligada do programa) | ~450 ms | provisorio |
| 1515 -> retorno | 0 a 230 ms | ABAIXO da resolucao desta tela |
Por grupo (mediana cmd / 1515 viu / retorno): BC56 ligar 586/236/449; BC56 desligar 602/231/429; BC400 ligar 605/236/446; BC400 desligar 597/233/453 ms.

## Resolucao
Os valores saem em "degraus" (0, ~115, ~225, ~340 ms): o Node-RED so renova a leitura do PLC a cada 200 ms (GET responde do cache) e a pagina amostra a cada ~100 ms. Esta tela NAO mede abaixo de ~0,2 s. O tempo fino (ciclo do PLC) e o dos blocos fb109 / fb4_tempoEt200 (secao 4 do HTML).

## Primeira escrita perdida (~7 %)
19 de 198 passos (9,6 %) levaram >= 700 ms ate o 1515 ver o comando; 13 deles (6,6 %) com reescrita registrada (800 ms). Todos se recuperaram em ate ~2,4 s; nenhum ficou sem confirmacao. Coerente com a perda de ~7 % do 1o envio de um bit (kit de diagnostico v0.9).

## O que fez o teste demorar
- 54 dos 252 passos (21 %) deram HTTP 400 e gastaram 513 s dos 867 s (59 %): o HTML comandava as chaves 14, 15 e 16 (os bancos tem 13) e a chave 6 do BC56 (desabilitada); cada ligar recusado esperava a janela de 15 s.
- Pausa de 1000 ms e janela de 15 s.
- Teste de grupo fixo de 3 chaves (deixava a chave 13 de fora e mistura lote com medida da chave).

## Decisao do Reginaldo (09/12/2026) -> HTML v0.7
- So chave a chave, TODAS as chaves habilitadas (so a desabilitada e as inexistentes sao puladas).
- Ligar banco antes (as chaves nao funcionam sem o banco ligado) e desligar no fim se o teste ligou.
- Pausa 200 ms e janela 5 s por padrao; comando recusado termina o passo na hora.
- Novo teste de DEGRAUS de gerador: patamares em % do kW a 100 % do gerador, troca de chaves em lote, os bancos ao mesmo tempo (aproxima o Patamar real).
- Provado so com servidor simulado (tests/e2e/registro_tempos_chaves.js, R0-R7). Falta provar na bancada.
