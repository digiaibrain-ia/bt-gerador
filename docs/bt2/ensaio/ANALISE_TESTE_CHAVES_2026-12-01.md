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
