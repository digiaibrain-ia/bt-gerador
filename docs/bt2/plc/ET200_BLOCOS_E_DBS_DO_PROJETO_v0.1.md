# ET200 (IM151-8): blocos e DBs como estao no projeto TIA (08/12/2026)

Fonte: lista "External source files" do TIA do Reginaldo (print de 08/12/2026) e os dois DBs de instancia enviados por ele. Arquivos de DB em `plc/bt2/et200_dbs_projeto_v0.1/`.

| N.º | Bloco / DB | Nome no TIA | Arquivo no repositorio | Obs. |
|---|---|---|---|---|
| FB1 | supervisaoChaves16 | `fb1_supervisaoChaves16` | `plc/bt2/entrega_et200_v0.7/PLC_ET200/fb_supervisaoChaves16_v0.1.scl` | nome do FB no TIA ja tem o numero |
| FB2 | bancoEt200_16 | `fb2_bancoEt200_16` | `.../fb_bancoEt200_16_v0.4.scl` | instancia `db40i_bc56_bancoEt200_16` (DB40, VERSION 0.3) |
| FB3 | bancosEt200 | `fb3_bancosEt200` | `.../fb_bancosEt200_v0.2.scl` | instancia `db41i_bancosEt200` (DB41, VERSION 0.1); substitui o `ibancosEt200` dos arquivos antigos |
| FB4 | tempoEt200 | `fb4_tempoEt200` | `plc/bt2/tempo_etapas_v0.7/fb4_tempoEt200_v0.7.scl` | so leitura; instancia `db42i_tempoEt200` (DB42, criada e em uso, 09/12/2026) |
| FB5 | tempoEt200Banco | `fb5_tempoEt200Banco` | `plc/bt2/tempo_etapas_v0.7/fb5_tempoEt200Banco_v0.7.scl` | multi-instancia do FB4; importar ANTES do FB4 |
| FC5 | bancosEt200 | `fc5_bancosEt200` | `.../fc_bancosEt200_v0.7.scl` | |
| DB38 / DB39 | ComBC56 / ComBC400 | `db38_ComBC56` / `db39_ComBC400` | `.../db38_ComBC56_v0.5.scl`, `db39_ComBC400_v0.5.scl` | |

Regra: o nome do bloco no TIA e do arquivo `.scl` leva o NUMERO (`fb4_...`). Os arquivos antigos do repositorio (`fb_bancosEt200_v0.2.scl`, `ibancosEt200_v0.1.db`) ainda usam os nomes sem numero: ao reentregar o ET200, renomear para os nomes acima.

## Licoes do ET200 (S7-300) nos blocos de tempo
- `UDInt` nao existe: usar `DInt`.
- Nao repassar um parametro `IN_OUT` do FB (array) a um FB filho multi-instancia: o TIA da "Invalid parameter assignment". Copiar para arrays locais (STAT) e passar os locais (fb4_tempoEt200 v0.7). Hipotese pela mensagem do TIA: confirmar compilando a v0.7.

## Chamada no OB1 do ET200 (09/12/2026)
Network 11 = `fb4_tempoEt200`, `db42i_tempoEt200`; Network 12 = `fc5_bancosEt200`; Network 13 = FC Saidas Digitais. Ligacao: CmdBC56 = DB38.DBX0.0 (`db38_ComBC56.cmd`), SaidaBC56 = DB41.DBX4.0, AuxBC56 = DB41.DBX6.0, CmdBC400 = DB39.DBX0.0, SaidaBC400 = DB41.DBX8.0, AuxBC400 = DB41.DBX10.0 (`db41i_bancosEt200`), JanelaMs = 15000.
**Ordem**: o cabecalho do FB4 pede a chamada DEPOIS do `fc5_bancosEt200`. Hoje esta ANTES (network 11): o FB4 enxerga saida/retorno do ciclo anterior (atraso de ate 1 ciclo do OB1 do ET200). Recomendado mover para depois do FC5 (entre a network 12 e a 13); so afeta a medicao, nao o comando.
