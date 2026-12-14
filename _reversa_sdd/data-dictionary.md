# Dicionário de dados (Arqueólogo)

## plc-bancos-cargas — DB do banco (`dbNNNN_<BC>_Chaves`, ex.: DB3000 BC56)
Acesso não otimizado (`S7_Optimized_Access := 'FALSE'`), offsets fixos 🟢.

| Campo | Tipo | Escritor | Observação |
|---|---|---|---|
| `cb.ligar[1..16]` | Bool | FB100 | Comando da chave; offset X0.0 |
| `sb.ligada[1..16]` | Bool | mapeamento I/O / FB101 | Retorno físico; X2.0 |
| `setup.habilitada[]` | Bool | Node-RED/HTML | Trava de manutenção; X4.0 |
| `setup.setupOk[]` | Bool | FB100 | Calibração válida; X6.0 |
| `setup.kwReal[]` | Real | FB100 | kW com a chave (base subtraída); D8 |
| `setup.rMedidoOhm[]` | Real | FB100 | D72 |
| `setup.rTeoricoOhm[]` | Real | FB100 | Sempre 0,0 (descontinuado); D136 |
| `setup.setupData[]` | DTL | FB100 | 12 bytes cada; B200 |
| `setup.nominal[]` | Real | carga inicial | kW de placa; D392 |
| `setup.chaveSel` | UInt | Node-RED | 0 = nenhuma; W456 |
| `setup.salvar` | Bool | Node-RED | Pulso; X458.0 |
| `setup.usarKwReal` | Bool | Node-RED/HTML | X458.1 |
| `cbBanco.ligar` | Bool | FB101 | X460.0 |
| `sbBanco.seletoraAuto` / `comEt200Ok` | Bool | FB101 | X462.0 / X462.1 |
| `sbRet.habResp/falhaRetorno/contatorColado[]` | Bool | FB101 v0.8 | X464/466/468; falha por T = 2 s, travada |
| `sbRet.respEcoOk` | Bool | FB101 | X470.0 |

Tamanho do array: 16 (BC56/BC400/BC550), 32 (BC595: 18 reais + 14 reserva). Offsets do BC595 diferem (ex.: `cbBanco` X916.0).

## plc-bancos-cargas — DB de setup por tensão (`dbNNNN_<BC>_SetupPorTensao`)
| Campo | Tipo | Observação |
|---|---|---|
| `setupV.tensaoV[1..3]` | Int | 220/380/440 |
| `setupV.kwReal/rMedidoOhm/vMedidaV/baseKw[1..3,1..N]` | Real | índice p = (tensão−1)·N + (chave−1) |
| `setupV.setupData[1..3,1..N]` | DTL | |
| `setupV.setupOk[1..3,1..N]` | Bool | |
| `selV.tensaoSel` | Int | 0 = não informado; escrito pelo HTML/Node-RED |
