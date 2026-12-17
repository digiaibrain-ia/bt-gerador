# Totem — chaves = 1 bit por chave no PLC de ensaio — v0.2 (17/12/2026)

Pedido do Reginaldo: **um JSON por banco, um DB por banco, um bit por chave; clicar na tela liga/desliga o bit — só isso.** (Substitui a rota "DB de teste" com FB/OB e os roteiros de 16/12, que foram removidos.)

## Peças
| Peça | Onde | O que é |
|---|---|---|
| JSON por banco | `totem/public/bancos/bc56.json`, `bc400.json` | kW de cada chave, tensões e o DB (`plc.db`: 3950 / 3960). A tela e o fluxo leem destes arquivos |
| DB por banco | `plc/bt2/totem_chaves_bit_v0.2/db3950_TotemBC56_v0.2.db`, `db3960_TotemBC400_v0.2.db` | `chave : Array[1..16] of Bool` — chave n = byte (n-1)/8, bit (n-1)%8 (X0.0 … X1.7). Acesso otimizado **desligado**, PUT/GET ligado. **Sem FB e sem OB** |
| Fluxo Node-RED | `nodered/flows/bt2/totem-bits-api-v0.2.json` (gerado por `nodered/gerador/gerar_totem_bits_v0.2.py` a partir dos JSONs) | `GET /api/totem/bc56` lê os 16 bits · `POST /api/totem/bc56/chave {indice, ligar}` grava 1 bit e confirma pela releitura (3×600 ms; 504 se o PLC não mostrar o bit). IP do PLC: variável `PLC_TOTEM_IP` |
| Tela | `totem/public` | toque na chave = grava o bit; verde só quando o PLC devolve o bit ligado; laranja = aguardando; amarela = desabilitada na tela (⚙ Chaves, só da tela) |
| Rota dos sinais | ⚙ Chaves › Rota dos sinais | **Simulação** (só animação, padrão) ou **PLC de ensaio** (bits). O selo da barra mostra qual está ativa |

Fluxo completo: `tela → servidor do totem (/api-teste/totem/…) → Node-RED do Tanca → bit no DB3950/3960 → releitura → tela`.

## Como colocar para rodar
1. PLC de ensaio (TIA): importar os 2 `.db`, acesso otimizado desligado, PUT/GET na CPU, compilar, carregar. (Blocos não compilados no TIA: se acusar erro de nome/sintaxe, mande a mensagem.)
2. Tanca: `INSTALAR.cmd` e `INSTALAR_NODERED.cmd` do pacote offline v1.1 (o segundo usa a internet do Tanca) e preencher `PLC_TOTEM_IP` no `totem.env`.
3. Totem: ⚙ Chaves › Rota dos sinais › PLC de ensaio.

## O que ficou fora (de propósito, "só isso")
Seletora e Liga Comando **no modo PLC** (não há bit para eles no DB; ficam só na Simulação — para voltar basta acrescentar o bit no DB e no JSON do banco: `plc.bancoLigado` / `plc.seletoraAuto`). Tensão do gerador continua só animação. Sem intertravas, sem fila, sem FB.

## Provado × não provado
Provado (PLC simulado em memória, Node-RED 5.0.9 real, Chromium 1024×768): toque → bit no DB certo (3950/3960, offsets conferidos) → releitura → verde; desligar; pedidos inválidos 400; PLC sem leitura 503 sem enviar comando; escrita recusada nunca vira "ligada"; nada é escrito fora dos DBs do totem; o Node-RED sobe com os nós S7 reais.
Não provado: compilação dos DBs no TIA, driver S7 real e rede Tanca→PLC (porta 102), tempo de resposta real.
