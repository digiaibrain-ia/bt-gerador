# nodered-dse-gateway — tarefas

| # | Tarefa | Arquivo do legado | Critério de pronto | Conf. |
|---|---|---|---|---|
| 1 | Confirmar DB52→DB2000 no SCL (FC lê db52_BancoTeste2_DSE) | `fc_chamadasBancos_BT2_v0.2.scl:22` | Nome do DB coerente com a numeração-alvo | 🟡 |
| 2 | Garantir que só um cliente (.31/.156 carga/.156 ensaio) escreve o DB2000 | `cliente-*.json` | Apenas um ligado | 🟡 |

> Tarefas de reimplementação/validação; regra do projeto: nada em produção sem plano, backup e OK do Reginaldo.
