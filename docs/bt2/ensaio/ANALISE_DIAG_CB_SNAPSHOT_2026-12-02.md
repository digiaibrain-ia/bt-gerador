# Analise do diagnostico FB107 (snapshot dos DBs, 02/12/2026 noite)
Fonte: nomes_tabela_observacao_BC56/BC400_v0.1.csv (DB3010i / DB3110i em Monitorar, copiados para o Excel) + teste_chaves_20261202_203737.json (Validacao com a v3.18, 120 passos, APROVADO).

## O que os contadores dizem
- BC56: QuedasInternas 31 + QuedasExternas 89 = **120**. BC400: 27 + 93 = **120**. A Validacao fez exatamente 120 desligares por banco (BC56: 10 + 30 + 80; BC400 igual). Por chave: quedas = desligares esperados (ex.: chave 1 = 30, chaves 2 e 3 = 20, 4 a 9 = 10).
- Nenhuma queda a mais: **o programa do 1515 nao derrubou nenhuma chave sozinho** (se derrubasse, haveria mais quedas que desligares).
- As 31 (BC56) e 27 (BC400) "quedas internas" tem sempre motivo 0 com banco ligado, seletora Auto, ComOk, habilitada, sem falha de retorno, sem contator colado e SB ligada: sao **desligares legitimos que chegaram no meio do ciclo do OB1** e o FB107 v0.4 classificou como "interna" (~26 % dos desligares; combina com os ~22-25 % de escritas que caem no meio do ciclo, medido antes). Subidas contadas (94 e 102 de 120) tem o mesmo efeito.
- Conclusao: a classificacao "interna x externa" do FB107 v0.4 NAO e confiavel (escrita de fora no meio do ciclo parece interna). Se for reaproveitado, v0.5 deve contar so o total de quedas e quedas com motivo conhecido.

## O que NAO foi respondido
- A perda de ~7 % dos bits na 1a escrita continua sem causa: o diagnostico so ve efeitos que chegaram ao DB; escrita que nao chega nao deixa rastro. Reescrita do fluxo cobre (v3.18: 25 de 120 passos precisaram de reescrita).
