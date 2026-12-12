# Comparacao dos fluxos de chaves e plano da etapa 2 · 03/12/2026
Fontes: teste_chaves_20261202_203737.json (v3.18 nos dois bancos) e teste_chaves_20261202_213606.json (BC56 com chaves-56-simples-v0.2; BC400 com v3.18, no mesmo teste). Validacao, 120 passos cada, bancada, carga desacoplada.

## 1. v3.18 (119 nos) x SIMPLES v0.2 (26 nos)
| Item | v3.18 BC56 (teste 1) | SIMPLES BC56 (teste 2) | v3.18 BC400 (teste 2) |
|---|---|---|---|
| Validacao | 60/60 ok | 60/60 ok | 60/60 ok |
| Passos de 1 chave com reescrita | 0 de 20 | 1 de 20 | 0 de 20 |
| Lote de 3 com reescrita | 2 de 20 (10 %) | 2 de 20 (10 %) | 4 de 20 (20 %) |
| Lote de 8 com reescrita | 14 de 20 (70 %) | 11 de 20 (55 %) | 8 de 20 (40 %) |
| Tempo do comando, 1 chave (mediana) | 564 ms | **160 ms** | 556 ms |
| Tempo ate o CB aparecer (mediana) | 219 ms | 222 ms | 220 ms |
Leitura: (a) os dois fluxos aprovam igual; (b) a taxa de reescrita NAO muda com o fluxo (a perda esta fora do fluxo); (c) o SIMPLES responde mais rapido por nao ter a espera fixa de 450 ms; o CB aparece no mesmo tempo (o PLC e quem manda: ~220 ms).
Limites desta comparacao: bancos diferentes no mesmo teste, 20 passos por celula (ruido grande), uma bancada, uma tarde. NAO prova que o SIMPLES e melhor em todos os casos; prova que, no acionamento, ele nao e pior.
O que o SIMPLES NAO tem (de proposito): capacidade/degrau (C1/C2), guarda 409 do Patamar, setup/calibracao (salvar, usarKwReal, limpar, tensao), logs da API, vigias. Se forem necessarios, entram em fluxo separado, nao no caminho da gravacao.

## 2. Limites de capacidade e patamares do roteiro (30 %, 50 %, 100 %, 107 %)
Chaves (kW): BC56 = 5x5, 4x7, 3 (56 kW, 13 chaves); BC400 = 5,5,10x4,50x7 (400 kW, 13 chaves). Maior gerador que cabe a 107 %: BC56 52 kW; BC400 374 kW; BC56+BC400 (456 kW) 426 kW. Catalogo: kW_xml a 60 Hz (99 valores).
Chaves MINIMAS para atingir o alvo (soma mais proxima, DP exato; o seletor real pode usar mais por rodizio/banda):
| Banco | 30 % | 50 % | 100 % | 107 % | Gerador do pior caso |
|---|---|---|---|---|---|
| BC56 | 4 | 6 | 12 | **13 (todas)** | 52 kW (MWM 57 kVA; catalogo avisa kW/kVA=0,91: conferir) |
| BC400 | 6 | 7 | 10 | **11 (max possivel 12)** | 364 kW (SCA 500 kVA, 60 Hz) |
| BC56+BC400 | 7 | 10 | 16 | **22 (de 26)** | 411 kW (VOL 565 kVA) |
Degrau teorico = 30 % de kW100 (33_patamar_guiado.js, provisorio). Salto 50 % -> 100 % = 50 % do gerador: obriga 2 sub-degraus (BC56 52 kW: degrau 15,6 kW; de 26 kW para 52 kW).
