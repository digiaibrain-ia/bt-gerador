# Indice de bugs do contexto patamar-chaves (gerado em 01/12/2026)

View simples (o graph.html completo vem do /reversa-debugger-graph, nao executado).

| # | ID | Severidade | Prioridade | Titulo | Achado |
|---|---|---|---|---|---|
| 1 | BUG-20261201-RH3K (active: correcao aplicada na 1.10.235, veredito spec-correta aprovado, aguardando teste de bancada) | high | P1 | Abrir TODAS (e a parada de emergencia) nao abre as chaves com comando em voo; com o lote ficam ate 3 chaves ligadas por ate 6 s e nada as reabre | F-ERR-01 |
| 2 | BUG-20261201-BOGP | medium | P2 | Novo Aplicar enquanto um grupo de chaves esta em voo deixa as chaves do novo plano sem comando, em silencio | F-ERR-02 |
| 3 | BUG-20261201-6427 | medium | P2 | A duracao estimada do plano ignora a janela real dos grupos; com PLC lento o FB mae declara FALHA com grupos ainda em andamento e o Auto para | F-CONC-01 |
| 4 | BUG-20261201-OYRK | low | P3 | Um 404 do lote em um banco desliga o lote nos dois bancos, inclusive no que tem a rota | F-CONC-02 |
