# Analise do teste de chaves da bancada (1.10.236, 01/12/2026)
Arquivos: `teste_chaves_20261201_194443.json`, `bt2_logs_20261201_164512.json` (DEV.OBS).

## Resposta curta: erro real, erro do teste ou PLC?
| Parte | O que e | Prova |
|---|---|---|
| 48 de 104 passos com erro | **Erro do teste/ambiente**: modo Lote chamou `/lote`, que o Node-RED do PC (v3.7) nao tem (404) | corrigido na 1.10.237: sonda a rota e pula o Lote com aviso |
| ~5 % dos comandos em rajada (3 ou mais chaves) perdidos (504, bit nao mudou) | **Real**, mas fora do HTML e do fluxo | harness: fluxo v3.7 real + PLC simulado perfeito = 0 falhas, mesmos tempos |
| ~0,6 s por comando | Desenho do fluxo (fila uma gravacao por vez + leitura de volta) | igual no harness |
| PLC | Nenhuma protecao do PLC disparou | logs DEV.OBS |

Conclusao honesta: o HTML e o JSON nao causam a perda. A perda aparece no caminho Node-RED -> driver S7 -> PLC (ou rede). **Isto so a bancada separa**; o PLC simulado nao prova nem descarta o PLC real.

## O que a 1.10.237 faz para separar
Preset **Rapido** (1, 2, 4, 8; rajada e lote; 2 repeticoes; ~3 min), diagnostico por passo (`diag`), marca `PERDIDO`, repete a chave perdida e diz se aplicou (`retentativa`), "Leitura rapida" no fim. Cobertura: `tests/integracao/fase4/zz_teste_acionamento_chaves.test.js` T1..T7.

Registrado como BK-S7-01 no `BACKLOG_FORA_DE_ESCOPO.md`.

## Segunda rodada (Rapido, 1.10.237, teste_chaves_20261201_202844)
56 passos: 48 ok, 8 com 504 (todos PERDIDOS: o PLC nunca mostrou o comando em 15 s). **Nenhum 404** (o falso erro do Lote acabou: este Node-RED ja tem `/lote`). As 8 chaves repetidas sozinhas **aplicaram** (8 de 8): o comando e possivel, a perda foi pontual.
- A perda tambem acontece no **individual** (1 chave, BC400) e no **lote** de 8 (so 1 chave faltou, `cbLigar[8]`). Entao nao e so "rajada": e uma escrita que nao pega, em qualquer modo.
- `diag` nos 8 casos: sem falha de retorno, sem contator colado, ET200 e eco OK, seletora auto. Nao ha causa no PLC/ET200 visivel.
- Tempo por comando continua ~0,6 s e rajada ~0,6 s por chave (fila do fluxo).
- Pendente: rodar o fluxo v3.14 (rajada de 8 em 4,5 s) e decidir a correcao de reescrita no timeout (precisa OK do Reginaldo).
Correcao 1.10.238: nome do arquivo do teste usava hora UTC (3 h a frente); agora hora local, igual ao Gerenciador de logs.
