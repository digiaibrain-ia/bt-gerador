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

## Degraus planejados para 8 modelos (simulacao offline com os kW reais: BC56 sem a chave 6 = 52 kW + BC400 = 400 kW)
Modelos da Tabela de potencia 60 Hz da empresa. Soma = kW das chaves escolhidas (melhor aproximacao do alvo, tolerancia 3 kW).

| Modelo | 30 % alvo/soma (chaves) | 50 % | 100 % | 107 % |
|---|---|---|---|---|
| 40 kVA (29.1 kW) | 8.7 / 9 (2 ch) | 14.6 / 15 (2 ch) | 29.1 / 29 (4 ch) | 31.1 / 31 (5 ch) |
| 75 kVA (54.5 kW) | 16.4 / 16 (4 ch) | 27.3 / 27 (4 ch) | 54.5 / 54 (2 ch) | 58.3 / 58 (3 ch) |
| 125 kVA (90.9 kW) | 27.3 / 27 (4 ch) | 45.5 / 45 (5 ch) | 90.9 / 91 (7 ch) | 97.3 / 97 (7 ch) |
| 200 kVA (145.5 kW) | 43.6 / 44 (5 ch) | 72.8 / 73 (4 ch) | 145.5 / 145 (7 ch) | 155.7 / 156 (10 ch) |
| 315 kVA (229.1 kW) | 68.7 / 69 (4 ch) | 114.5 / 115 (4 ch) | 229.1 / 229 (8 ch) | 245.1 / 245 (9 ch) |
| 400 kVA (290.9 kW) | 87.3 / 87 (6 ch) | 145.4 / 145 (7 ch) | 290.9 / 291 (11 ch) | 311.3 / 311 (9 ch) |
| 450 kVA (327.3 kW) | 98.2 / 98 (7 ch) | 163.7 / 164 (5 ch) | 327.3 / 327 (10 ch) | 350.2 / 350 (7 ch) |
| 500 kVA (363.6 kW) | 109.1 / 109 (4 ch) | 181.8 / 182 (8 ch) | 363.6 / 364 (9 ch) | 389.1 / 389 (12 ch) |

Todos os 32 patamares ficam a menos de 0,5 kW do alvo. O 107 % de 500 kVA (389 kW) usa 12 chaves e cabe nos 452 kW habilitados. Provado so offline e com servidor simulado; falta a bancada.
