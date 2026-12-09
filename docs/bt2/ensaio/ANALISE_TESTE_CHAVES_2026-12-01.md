# Analise do teste de chaves da bancada (1.10.236, 01/12/2026)

> **RETIRADO na 1.10.246 (09/12/2026).** O botão 🧪 Teste de chaves e o módulo `41_teste_acionamento_chaves.js` saíram do medidor (código guardado em `dashboard/arquivo/41_teste_acionamento_chaves_v1.10.245.js`). A medição de tempo por etapa agora é do `registro_tempos_chaves` (notebook) com os blocos FB109/FB4/FB5. Este documento fica como histórico do diagnóstico de 01/12/2026.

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

## Leitura do log do Gerenciador (bt2_logs_20261201_173026.json, 6908 eventos, 12/11 a 01/12)
- Os 8 comandos perdidos do teste aparecem no log do fluxo (`BC56 LIGAR ... -> 504 ... leitura de volta nao conferiu: cbLigar[N]`). Nenhum erro de escrita (nenhum 500), nenhum ZERAR do vigia, nenhum GET 503 nesse intervalo.
- No periodo todo: 1016 comandos de chave/banco, 38 com 504 (3,7 %), todos os dias, inclusive comando isolado e "ligar banco" sozinho. E um problema **cronico**, nao do teste.
- Isto corrige uma afirmacao minha anterior: o experimento local com "PLC perfeito" nao prova que a perda nao e do caminho real, porque o `s7 out` do teste e um no simulado. O que o log prova: a escrita voltou sem erro e o bit nao ficou.
- Hipoteses: sobrescrita no 1515 (FB100/FB101 zeram CbLigar em varias condicoes) ou outro escritor no DB. Separar no TIA online.

## Correcao nos fluxos (versoes novas, backup antes de importar)
chaves-56 v3.15, chaves-400 v3.14, chaves-550 v1.15, chaves-595 v1.15: reescrita idempotente do mesmo comando (ate 2x, apos 800 ms, dentro da janela) + campo `reescritas` na resposta e no log. Testes: `tests/integracao/fase4/zz_reescreve.test.js` R1..R7 (PLC simulado que ignora escritas). Gerador: `nodered/gerador/gerar_reescreve_v0.1.py`.

## Gerenciador de logs v1.10
Botao "Marcar instante" + "Mostrar: tudo | so desde a marca": tabela, resumo, JSON, Markdown e PDF so com o que veio depois da marca; o JSON leva `filtro`. Teste: `tests/e2e/gerenciador_marca.js`.

## Terceira rodada: fluxos com reescrita (teste_chaves_20261201_210214 + bt2_logs_20261201_180555)
- Rapido, 56 passos, BC56 e BC400: **56 ok, 0 com 504, 0 perdidos** (antes: 48 ok, 8 com 504).
- O log mostra `reescritas=1` em **8 comandos** (LOTE e LIGAR, nos dois bancos), todos terminando em 200 em 1,5 a 2,7 s (o normal e ~0,6 s). Mesma quantidade de perdas da rodada anterior (8): a reescrita nao reduz a causa, mas a mascara com seguranca.
- Conclusao: a segunda escrita do mesmo comando, ~800 ms depois, pega sempre (8 de 8). Isso afasta "o PLC desfaz sempre o bit" e aponta para escrita que nao ficou na primeira tentativa (perdida no caminho ou sobrescrita naquele instante). Ainda nao separa as duas.
- PLC em campo (foto do TIA): `fb101_ComEt200_v0.8`, `chamadas_v0.7`, `fb100_setupChaves_v0.4`, `db3000_BC56_Chaves_v0.3` (= `plc/bt2/entrega_1200_v0.8`). Em uma foto, FalhaPut/FalhaGet apareciam TRUE no FB101 do BC56 (StatusPut cortado): investigar.
- Pendente: TIA Trace de `DB3000.cb.ligar[1..8]` (gatilho: qualquer mudanca) durante o Rapido no BC56. Se o bit sobe e cai = sobrescrita no 1515; se nunca sobe = escrita perdida antes do PLC.
- Medicao: no BC400 o tempo "PLC cb" sai em passos de ~1 s (a leitura ciclica do BC400 e mais lenta que a do BC56): e resolucao da medida, nao atraso do PLC.

## Validacao 02/12 (2 rodadas) + diagnostico FB102 + Trace
- **Validacao**: rodada 1 REPROVADO (1 perdido: lote de 8, chave 4, 3 tentativas em 6 s) e rodada 2 APROVADO (120/120). Reescritas: 32 e 33 passos de 120 (~27 %).
- **Taxa de reescrita por tamanho do grupo (2 rodadas, 40 passos cada)**: individual 1 e 4 (2,5 % e 10 %); lote de 3: 12 e 9 (30 % e 22 %); lote de 8: 20 e 20 (50 %). Bate com falha INDEPENDENTE por bit de ~7 %: 1-(0,93)^N = 7 %, 20 %, 44 %. Igual nos dois bancos, em ligar e em desligar. => o lote nao e pior por ser lote: tem mais bits.
- **cb -> sb (Trace, cursores)**: 176 a 189 ms nas chaves 1 a 4; todos os sb sobem juntos (um quadro PUT/GET).
- **FB102 (v0.2) vivo nos dois bancos**: BC56: 120 quedas (90 externas + 30 internas) para 120 comandos de ligar, 98 subidas vistas. As 3 quedas internas visiveis (todas chave 1): `motivo 0`, banco ligado, seletora Auto, ComOk, chave habilitada, sem falha de retorno, `sbLigada` TRUE. Nao ha causa conhecida do programa; o mais provavel e "desligar" de fora que chegou no MEIO do ciclo do OB1 (cerca de 22 a 25 % das escritas chegam no meio do ciclo; as 22 subidas "nao vistas" tambem). Os valores de nQuedaExterna[] vieram 0 por limite do monitor da tabela (o total 90 vale).
- **Conclusao ate aqui**: nenhum indicio de que o programa do 1515 derrube o bit. A perda e por bit, ~7 %, independente de banco/acao; a reescrita do fluxo a cobre.
- **Experimento**: fluxos v3.16/v3.15/v1.16 mandam o lote em UM pedido S7 (varios bits no mesmo PDU). Se a taxa de reescritas do lote cair, a causa eram pedidos paralelos; se ficar ~7 % por bit, nao.
