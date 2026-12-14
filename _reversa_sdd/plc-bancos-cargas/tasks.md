# plc-bancos-cargas — tarefas

| # | Tarefa | Arquivo do legado | Critério de pronto | Conf. |
|---|---|---|---|---|
| 1 | Portar/validar FB100 v0.4 no TIA (compilar, conferir offsets) | `plc/bt2/bancos_cargas/fb100_setupChaves_v0.4.scl` | Compila sem erro; offsets = comentário do DB | 🔴 |
| 2 | Ligar `EnsaioAtivo` à tag real | `fc_chamadasBancos_BT2_v0.2.scl:22` | Tag existe no PLC e trava testada | 🟡 |
| 3 | Corrigir rótulo VERSION do FC (gerador) | `plc/bt2/gerador/gerar_banco_v0.3.py` | TITLE e VERSION coerentes | 🟢 |

> Tarefas de reimplementação/validação; regra do projeto: nada em produção sem plano, backup e OK do Reginaldo.
