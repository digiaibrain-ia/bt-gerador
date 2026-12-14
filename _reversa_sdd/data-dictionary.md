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

## plc-comunicacao-et200-1200 — telegramas PUT/GET (BC56/BC400, 16 chaves, v0.4/FB101 v0.8)
| Sentido | Campo | Tipo | Observação |
|---|---|---|---|
| PEDIDO 1515→banco (10 B) | `cmd[1..16]` | Bool | Comando das chaves, já intertravado |
| | `vida1515` | Int | 0..32767, +1 por ciclo |
| | `ligarBanco` | Bool | DBX4.0 |
| | `habPed[1..16]` | Bool | Habilitação pedida |
| | `seq` | Int | 1..32767 (wrap) |
| RESPOSTA banco→1515 (14 B) | `fbk[1..16]` | Bool | Contato auxiliar REAL (nunca cópia do comando) |
| | `vidaET` | Int | +1 por ciclo no banco (`fc_vidaET`) |
| | `seletoraAuto` | Bool | 1 bit (1 = Auto) |
| | `habResp[1..16]` | Bool | Confirmação da habilitação |
| | `eco` | Int | Segue `seq` (ou `seq−1`) |
| | `falhaRetorno[]`, `contatorColado[]` | Bool | Travadas até novo comando |
Parâmetros FB101: `TempoVida=T#3S`, `Pausa=T#100MS`, `CiclosGraca=3`. Saídas: `ComOk`, `SeletoraAuto`, `StatusPut/Get`, `FalhaPut/Get`, `RespEcoOk`, `HabResp`, `FalhaRetorno`, `ContatorColado`.
DB de competência (1200→1515, 8 B): liberado, contator geral, intertravamento, ventilador, alarmes, vida.

## nodered-chaves-api — contexto de fluxo (BC56; prefixo `chv56_`)
| Chave `flow` | Conteúdo |
|---|---|
| `chv56_live`, `chv56_live_ts` | Última leitura do DB3000 (+ instante) |
| `chv56_tens`, `chv56_tens_ts` | Leitura do DB3002 (setup por tensão) |
| `chv56_fila_ocupado`, `chv56_fila_espera` | Fila de escrita (uma por vez) |
| `chv56_req_cache` | `reqId → {req,res}` HTTP pendentes |
| `chv56_ctx` | Contexto da gravação corrente (rota, vars, t0, lerAgora) |
| `chv56_quar` | Variáveis em quarentena (`ate`, rota, reqId) |
| `chv56_reafirma` | Comandos de segurança a reafirmar |
| `chv56_html_ts`, `chv56_start_ts`, `chv56_wd_last` | Vigia do HTML |
Variáveis de ambiente: `PLC_IP`, `WD_HTML_S` (30), `CONF_JANELA_MS` (2000), `QUARENTENA_MS` (10000).
Arquivo de capacidade: `modo` (registrar|recusar), `pctLim` 110, `gerador.kw100/kw100_max 1000/validade_s 180`, `degrau.max_kw/janela_s 10`, `bancos.{56,400,595,550}.{db,chaves_kw[]}`.

## nodered-dse-gateway — DB2000 `db2000_BancoTeste2_DSE` (não otimizado, escritor único: Node-RED)
| Campo | Endereço | Tipo | Observação |
|---|---|---|---|
| `Bits_Status` | DBB0 | Byte | bit2 = statusAutomatico (4 = automático); LeituraOk/Http200 reescritos a cada ciclo |
| `Bits_Dados` | DBB1 | Byte | bits de dado (falha ECU, servidor online) |
| `Ints_Modo` | DBW4 | Int×2 | |
| `Ints_Seletor` | DBW8 | Int | 0 off · 1 auto · 2 última foi leitura única; DBW10 = erros consecutivos |
| `Dint_Heartbeat` | DBD12 | DInt | incrementa a cada gravação |
| `Dint_Horas` | DBD16 | DInt×2 | |
| `Ints_Cont` | DBW24 | Int×2 | |
| `Reais` | DBD28 | Real×42 | `tensaoL1L2, L2L3, L3L1, tensaoFFMedia, …` (ordem fixa) |
| `Str_Modo/Modelo/Alarme/Relogio` | S196 / S214 / S228 / S290 | String | relógio com 19 caracteres |
JSON público `/api/gerador`: medidas em engenharia, `ok`, idades por bloco, `diag`, desequilíbrios.

## nodered-registro-ensaio — DB2100 (snapshot do ensaio)
Ver mapa em `code-analysis.md` §5. Etapa N (1..6): `etapaNSalva` Bool, `etapaNPerc` Int, `etapaNVals` Real×13 (13 grandezas listadas), bloco de 56 bytes. Equipamentos: 6 grupos × {Fabricante, Modelo, Serie} (String[20]).
RNC (evento): `{event_id, rnc_id, serial, event, timestamp, actor, rev, schema_version, banco, idem?, data:{…}}`.
