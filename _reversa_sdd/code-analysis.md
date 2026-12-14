# Análise de código — bt-gerador (Arqueólogo)

> Escala: 🟢 confirmado no código · 🟡 inferido · 🔴 lacuna. Somente leitura. Versões vigentes; `arquivo/` só como histórico.
> Módulos analisados até agora: ver `.reversa/state.json` → `checkpoints.archaeologist`.

---

## 1. Módulo `plc-bancos-cargas`  (`plc/bt2/bancos_cargas/`)

**Propósito 🟢:** lógica de "Setup de chaves" de cada banco de carga no PLC 1515 do BT2, mais os DBs que o Node-RED/HTML leem e escrevem. Bancos: BC56 (13 chaves), BC400 (13), BC595 (18), BC550 (12).

### Arquivos vigentes 🟢
| Arquivo | Papel |
|---|---|
| `fb100_setupChaves_v0.4.scl` | FB genérico, até 16 chaves (BC56, BC400, BC550) |
| `fb102_setupChaves32_v0.2.scl` | Mesma lógica, arrays até 32 (hoje só BC595, 18 chaves) |
| `fc_chamadasBancos_BT2_v0.2.scl` | FC chamada 1×/ciclo no OB1: para cada banco, FB de comunicação ET200 (FB101/FB103) e depois setup (FB100/FB102) |
| `db3000/3100/3200/3300_*_Chaves_v0.3.db` | DB do banco (cb, sb, setup, cbBanco, sbBanco, sbRet) |
| `db3002/3102/3202/3302_*_SetupPorTensao_v0.2.db` | Calibração por chaveamento 220/380/440 V |
| `db2100_BancoTeste2_SnapManual_v0.2.db` | Snapshot manual do ensaio (ver módulo registro) |
| `chamadas_BC*_v0.3.scl`, `exemplo_chamada_fb100_v0.3.scl` | Chamadas individuais/exemplo |
| `db150/152/158/160_*` e `db53_*` | Numeração ANTIGA (pré-migração DB150→DB3000); histórico |

### Fluxo de controle do FB100 🟢 (4 REGIONs por ciclo)
1. **kW sem carga (BaseKW):** no desligar do gerador (borda de descida de `GeradorOperando`) zera `BaseOK/BaseKW`. Com gerador operando **e nenhuma chave ligada (SB)**: 1ª leitura = `kWMedido`; depois média exponencial `BaseKW = 0,8·BaseKW + 0,2·kW`.
2. **Seleção e acionamento (CbLigar):** ao mudar `ChaveSelecionada` zera todas e liga só a nova se `Habilitada`. `EnsaioAtivo` zera todas. A cada ciclo, chave desabilitada ou acima de `NumChaves` tem `CbLigar := FALSE` (v0.4).
3. **Salvar calibração (borda de subida de `ComandoSalvar`):** exige chave válida e `BaseOK`. Se `TensaoSel` ∈ 1..3: grava `kwReal = kW − BaseKW`, `vMedida = média(Va,Vb,Vc)`, `baseKw`; se `kwReal > 0,05` → `R = V²/(kW·1000)` e `SetupOk = TRUE`; senão `R = 0`, `SetupOk = FALSE`. Data/hora via `RD_SYS_T`. Se `TensaoSel` fora de 1..3 → `SalvarRecusado = TRUE`, nada grava.
4. **Espelho:** copia a linha do chaveamento ativo para os arrays 1D do DB do banco (o que Node-RED/HTML leem). `TensaoSel = 0` → espelho zerado, `SetupOk = FALSE`. `RteoricoOhm` sempre 0,0.

### Regras e constantes embutidas 🟢
- Ruído: `kW real > 0,05` (`REGRA-PLC-01`).
- Filtro da base: 0,8/0,2.
- Limite de chaves: `_n = min(NumChaves, 16)` (FB100) / 32 (FB102) — proteção contra OB121/STOP.
- Fórmula de R: ohm equivalente em estrela por fase `V_ff² / P_total`. 🟢
- Tensões: 1=220, 2=380, 3=440 V (`setupV.tensaoV`).
- kW nominal por chave: BC56 = 5,5,5,5,5,4,4,4,4,4,4,4,3 (13 reais, 3 reserva).

### Pontos de atenção
- 🟡 `EnsaioAtivo := FALSE` fixo no FC (`TODO: tag real do DB "Dados do ensaio"`): o intertravamento por ensaio **não está ativo** no código vigente.
- 🟡 `GeradorOperando` vem de `db52_BancoTeste2_DSE.ledManual`; RESET de BaseOK é assumido ("a confirmar").
- 🟡 Retorno de `RD_SYS_T` não tratado.
- 🔴 Todos os blocos dizem **"NÃO compilado no TIA / não testado"**; offsets "a conferir no TIA".
- 🟡 Inconsistência de rótulo: título do FC diz v0.2, `VERSION : 0.1`; comentários do FB100 ainda citam instâncias DB154/DB162 (numeração antiga) enquanto o FC usa `db3004i_...`.
- 🟡 FB101/FB103 (comunicação) e `sbRet` vêm do módulo `plc-comunicacao-et200-1200`.
- 🟡 Todos os bancos usam a **mesma** conexão S7 `W#16#100` (decisão do operador 03/11/2026).

### Confiança do módulo: 🟢 lógica / 🔴 execução em PLC real

---

## 2. Módulo `plc-comunicacao-et200-1200`  (`plc/bt2/comunicacao_et200/`, `plc/bt2/plc_carga_1200/`, `plc/bt2/MANIFESTO_PLC_1515_BT2.md`)

**Propósito 🟢:** troca de sinais entre o PLC 1515 (comando/ensaio) e o PLC do banco de carga (hoje ET200 IM151-8, família S7-300; depois S7-1200 real) por S7 PUT/GET, com vida (heartbeat), intertravamento e supervisão do retorno das contatoras.

### Blocos vigentes 🟢
| Onde roda | Bloco | Versão | Papel |
|---|---|---|---|
| 1515 | `fb101_ComEt200` | v0.8 | Cliente PUT/GET, 16 chaves, 1 instância por banco |
| 1515 | `fb103_ComEt200_32` | v0.3 | Idem, 32 chaves (BC595) |
| 1515 | `fb104_Com1200Espelho` / `fb105_Com1200Espelho32` | v0.1 / v0.2 | Canal LENTO (1 s): PUT do espelho do DB de chaves (196 B) e GET do DB de competência (8 B) |
| ET200 | `fb_bancoEt200_16` / `_32` | v0.3 / v0.2 | Lado servidor: vida, perda de comunicação, saídas |
| ET200/1200 | `fb_supervisaoChaves16` (`_1200` v0.1, `32_1200` v0.2) | v0.1 | Regra "SB some → CB cai" |
| ET200 | `fc_vidaET` | v0.2 | Incrementa `vidaET` em DB38/DB39 |
| ET200 | `db38_db39_ComEt200` v0.4, `db40_ComBC595_32`, `db41_ComBC550` | | Telegramas (PEDIDO 10 B / RESPOSTA 14 B em 16 chaves) |
| 1200 | `fb_bancoCarga16/32`, `fc_chamadasBanco*`, `tipos_ComBanco*`, `dbs_Banco*` | v0.4 | Equivalente do ET200 no S7-1200 (DB_ANY, PEEK/POKE) |
| ET200 | `fb_watchdogComEt200_RASCUNHO_v0.1` | | Rascunho, fora de uso |

### Fluxo do FB101 v0.8 🟢
Máquina de estados: `0 PUT → 1 aguarda → 2 GET → 3 aguarda NDR → 4 pausa (100 ms)` e volta.
- **REGION 0 — intertravamento (todo ciclo, antes do PUT):** `SeletoraAuto = ComOk AND rx.seletoraAuto`. Fora de Auto ou sem comunicação → `LigarBanco := FALSE`. `LigarBanco = FALSE` → zera todos os `CbLigar`. Chave com falha travada e comando por ≥ `CiclosGraca` (3) ciclos → `CbLigar := FALSE`.
- **REGION 4 — saídas:** `ComOk = Hab AND jaLeu AND NOT tVida.Q` (sem vida nova do ET200 por `TempoVida` = 3 s → perdeu). Com ComOk, copia `fbk`, `habResp` (só se eco fresco), `falhaRetorno`, `contatorColado`. Sem ComOk: `SbLigada`/`HabResp` zerados; falhas ficam travadas.
- **Eco:** `ecoOk = eco = seq OR eco = seq−1 OR (seq = 1 AND eco = 32766)`; `seq` e `vida` voltam a 1/0 antes de 32767.

### Fluxo do lado do banco 🟢
- `fb_bancoEt200_16`: vida do 1515 parada por `TempoPerdaMs` (2 s < 3 s do 1515) → `ComOk = FALSE` e todas as saídas FALSE; religar exige comando cair a FALSE e subir de novo (`_bloq[i]`); saída só liga com `Permite[i]`.
- `fb_supervisaoChaves16` (por chave, T = 2 s por contagem de ticks de 100 ms, sem TON_TIME): **falha de retorno** (saída=1, aux=0 por T) e **contator colado** (saída=0, aux=1 por T) → falha TRAVADA, `Permite=0`; rearme só por borda de subida de `Cmd` com `AuxIn=0`. `Eco := Seq`; sem ComOk `HabResp=0`.
- `fb_bancoCarga16` (1200): `IntertravamentoOk` nasce FALSE (estado seguro); saída = `Cmd AND banco liberado AND NOT bloqueada AND Permite`.

### Regras de negócio e constantes 🟢
- T retorno SB = 2 s (decisão do Reginaldo, bancada 06/11/2026); TempoVida 1515 = 3 s; perda no ET200 = 2 s; pausa PUT/GET = 100 ms; canal lento = 1 s.
- Falha nunca rearma sozinha; religamento nunca é automático.
- Carregar ET200 e 1515 **juntos** (telegrama antigo 4 B com FB novo não fecha).
- Todos os bancos usam a mesma conexão S7 `W#16#100`.

### Pontos de atenção
- 🔴 Todos "RASCUNHO, NÃO compilado, NÃO testado no PLC". Tipo `Remote` em `VAR_INPUT`, `P#DBn.DBX4.0 BYTE 196` como VARIANT e limite ~212 B por job estão "a confirmar no TIA".
- 🟡 O FC4 do ET200 (mapa das E/S físicas) **não está no repositório**; o FB do ET200 só o substitui se o mapa for entregue.
- 🟡 Com fio da seletora solto o bit lê FALSE = Manual (lado seguro, sem alarme; decisão D1).
- 🟡 `MANIFESTO_PLC_1515_BT2.md` lista FB100 v0.3 / FB101 v0.7 como "no PLC"; os arquivos vigentes são v0.4 / v0.8. OB1, FC100 e DB52 ainda **faltam exportar** (`db52_BancoTeste2_DSE` é fonte de `ledManual`, `potenciaKw`, `tensaoL*`).
- 🟡 Nomes `DB38/DB39` (remotos no ET200) não mudam com a renumeração do 1515.

### Confiança: 🟢 lógica / 🔴 execução real

---

## 3. Módulo `nodered-chaves-api`  (`nodered/flows/bt2/chaves-{56,400,550,595}-api-*.json`, gerados por `nodered/gerador/*.py`)

**Propósito 🟢:** API HTTP por banco de carga entre o dashboard HTML e o DB do PLC 1515. Vigentes: `chaves-56-api-v3.13`, `chaves-400-api-v3.12`, `chaves-550-api-v1.13`, `chaves-595-api-v1.13` (+ v1.x anteriores só como histórico). Os 4 fluxos têm a mesma estrutura (119 nós no 56 e no 550); mudam DB, número de chaves e prefixo. Amostra lida em profundidade: **BC56 v3.13**. 🟡 os outros três foram verificados só por contagem de nós e rotas.

### Rotas HTTP 🟢 (prefixo `/api/chaves/<banco>`)
`GET /` (estado em cache), `POST /habilitar`, `/selecionar`, `/salvar`, `/usarKwReal`, `/limpar`, `/ligar`, `/banco` (ligar/desligar o banco), `/tensao`, `/lote`; `GET /api/logs/<banco>`.

### Conexão com o PLC 🟢
- 2 endpoints S7: `${PLC_IP}:102` rack 0 slot 1 — DB3000 a 200 ms (cb, sb, setup, sbRet) e DB3002 a 1000 ms (setup por tensão). IP vem de variável de ambiente (nada de IP no Git).
- Leitura cíclica alimenta cache em `flow` (`chv56_live`, `chv56_tens`); o GET responde do cache.

### Fila de escrita 🟢 (uma gravação por vez)
1. Cada requisição vira `reqId`, entra na fila (`chv56_fila_ocupado/espera`); trava velha (> 10 s) é liberada.
2. **Prioridade:** "desligar banco" e o job interno `ZERAR` furam a fila e **cancelam** comandos já aceitos que dependem do banco ligado (P3-A1), com resposta aos cancelados.
3. Escreve variável a variável, espera 450 ms (> ciclo S7 de 200 ms), **lê de volta e confere** (`confere leitura x escrita`).
4. Janela de confirmação `CONF_JANELA_MS` (2000 ms): leitura que não bate refaz; no fim vira **504 "incerto"** e as variáveis entram em **quarentena** (`QUARENTENA_MS` 10000).
5. **Reafirmação (P3-A5):** a cada 1 s, se um comando de segurança aceito na quarentena foi desfeito por escrita tardia, reescreve o mesmo comando (idempotente).
6. Frescor da leitura (P3-E1) por rota: recusa se a leitura está velha.

### Validações por rota 🟢
| Rota | Regras |
|---|---|
| habilitar | índice inteiro 1..13; `habilitada` booleano |
| selecionar | índice 0..13; se >0: precisa de leitura, **banco ligado (409)**, chave habilitada |
| salvar | `confirmado:true`; chave selecionada; DB3002 lido há ≤ 5 s; `TensaoSel` 1..3 (409) |
| ligar | índice 1..13; desligar sempre permitido; ligar exige banco ligado, chave habilitada, sem Setup em andamento; recusa 409 `CONTATOR_COLADO`, `SEM_ECO`, `HAB_NAO_CONFIRMADA` |
| banco, tensao, lote, limpar, usarKwReal | validação própria (🟡 não detalhada) |

### Segurança ativa no Node-RED 🟢
- **Vigia "HTML sumiu":** sem consulta do HTML por `WD_HTML_S` (30 s) e com algum `CbLigar` ou banco ligado, zera `CbLigar1..16` pela fila (só com leitura ≤ 2,5 s, fila livre, 5 s entre tentativas). Não mexe em Habilitada, Setup, kW real, Salvar nem ChaveSel.
- **Capacidade (C1/C2, 19/11/2026):** arquivo `capacidade` (espelho de `setup.nominal[]`); modo padrão **`registrar`** (só anota). Em modo `recusar`, recusa **ligar** com 409 se passar de `kw100 × pctLim/100` (110 %); fail-open; desligar nunca é recusado; degrau `max_kw/janela_s` ainda `null`.

### Resposta do GET 🟢
`habilitada, ligada, cbLigar, habResp, falhaRetorno, contatorColado, respEcoOk, setupOk, kwReal, rMedidoOhm, rTeoricoOhm(0), nominal, chaveSel, usarKwReal, bancoLigado…` (valores arredondados a 2 casas).

### Pontos de atenção
- 🟡 `rTeoricoOhm` segue na resposta, mas o PLC grava 0,0 desde a v0.3.
- 🟡 O código usa o banco ligado como pré-condição, mas essa regra também existe no PLC (FB101 REGION 0): defesa em dupla camada, mas **duplicada** em dois lugares (risco de divergência).
- 🔴 Capacidade em modo `recusar` não foi validada em bancada (texto do próprio arquivo: precisa carga desacoplada e OK do Reginaldo).
- 🟡 Fluxos 400/550/595 não lidos função a função; a equivalência com o 56 é por contagem de nós/rotas.
- 🟡 Versões `v3.6..v3.13` coexistem em `nodered/flows/bt2/`; só a mais alta é a vigente por convenção (confirmar com o `docs/padroes` mapa de versões).

### Confiança: 🟢 BC56 / 🟡 demais bancos

---

## 4. Módulo `nodered-dse-gateway`  (`nodered/flows/bt2/servidor-deepsea-api-gerador-v3_8.json`, `cliente-156-dse-plc-carga-v3`, `cliente-156-dse-plc-ensaio-v4.0`, `cliente-31-seletor-plc-db2000-v4`)

**Propósito 🟢:** Node-RED é o **único cliente Modbus** do controlador DSE; expõe `GET /api/gerador` (JSON) e, num segundo fluxo, copia esse JSON para o `DB2000` do PLC de Ensaio (1515).

### Servidor DSE (v3.8) 🟢 — **somente leitura (FC03)**
- `agenda leituras (por família)`: a cada 1 s decide quais blocos de registradores estão no prazo (A e B = 2 s; demais 2–60 s; v3.5 testou 1 s e foi revertida). Não repete pedido de bloco sem resposta (até 30 s). Parâmetros: `DSE_MODELO` (ex.: 4520), `DSE_UNIT_ID` (10). Tabela `FAMS/MOD`: modelo → família (alarmes nomeados e mapa de LEDs "A" 71xx–73xx / "B" 74xx–8xxx).
- `decodifica blocos`: regras GenComm v2.267. 32 bits: endereço menor = palavra alta; **sentinelas** (0xFFFF, 0x7FFF, 0xFFFFFFFF…) viram `null`, nunca número; alarmes da página 154 em nibbles; relógio sem "Z".
- `diagnóstico e tentativas`: blocos essenciais A e B nunca são suspensos; opcional com 3 falhas seguidas → nova tentativa em 60 s, só conta falha se o enlace está vivo.
- `monitor de queda`: só emite mensagem na **transição** (queda/volta); lembrete a cada 5 min.
- `monta JSON`: calcula médias, desequilíbrio (null abaixo de 50 V ou 5 A), converte unidades. **`ok = blocos A e B lidos há ≤ 10 s` → HTTP 200; senão 503** (mesmo corpo). Blocos opcionais > 30 s viram `null`.
- Cliente Modbus: nó de configuração `gen_cli` (host/porta não estão no JSON versionado; vêm do Node-RED de produção 🔴 não verificável aqui).

### Clientes que gravam no PLC 🟢
- Seletor: `modo` (`auto` | `off` | `once`), começa **DESLIGADO**; `auto` repete a cada 2 s.
- `mapeia JSON -> DB2000` (REGRA DE OURO, fail-safe): dado **fresco** (HTTP 200, `ok`, idade ≤ 10 s) grava tudo; qualquer falha grava **só** status, seletor/erros e heartbeat; as medidas ficam com o último valor bom e a tela deve olhar `statusLeituraOk`.
- Variáveis do DB2000 (não otimizado): `Bits_Status` BYTE0, `Bits_Dados` BYTE1, `Ints_Modo` INT4, `Ints_Seletor` INT8, `Dint_Heartbeat` DINT12, `Dint_Horas` DINT16, `Ints_Cont` INT24, **42 REAIS a partir de DBD28** (ordem fixa, não reordenar), `Str_Modo` S196, `Str_Modelo` S214, `Str_Alarme` S228, `Str_Relogio` S290.
- v4.0 (14/11/2026): só nomes e textos; "DB2000 fica no PLC de Ensaio (1515), não no PLC de Carga; código idêntico à v3 (provado por script)". O `cliente-31` é o antigo, no outro PC.

### Pontos de atenção
- 🟡 O PLC (FB100, via FC) lê `db52_BancoTeste2_DSE.ledManual/potenciaKw/tensaoL*`, mas o Node-RED escreve em **DB2000** (`db2000_BancoTeste2_DSE`). Parece renumeração DB52→DB2000 ainda **não refletida no código SCL** (ver achado A12).
- 🟡 `Bits_Status` grava o BYTE inteiro: o clique em `auto` grava 4 e apaga `LeituraOk`/`Http200` até o próximo ciclo (documentado no código).
- 🟡 Há três clientes quase idênticos (.31, .156 carga, .156 ensaio): risco de dois escreverem o mesmo DB se ligados juntos (começam desligados).
- 🔴 IP/porta do DSE e do PLC fora do Git (correto); não dá para validar a topologia pelo repositório.

### Confiança: 🟢 lógica / 🔴 topologia de rede

---

## 5. Módulo `nodered-registro-ensaio`  (`registro-ensaio-db2100-api-v1.10`, `registro-ensaio-db53-api-v1.4`, `dev-logs-api-v1.3`, `gerador-capacidade-api-v1.0`, `nodered/flows/rnc-api-v1.2`, `teste-s7-isolado-v0.1`)

**Propósito 🟢:** gravar no PLC o **snapshot do ensaio** (DB2100), receber logs de desenvolvimento, receber o kW a 100 % do gerador e manter o **RNC** (registro de não conformidade) em arquivo.

### registro-ensaio DB2100 v1.10 🟢
Rotas: `GET/POST /api/ensaio/modo` (só manual: "trava desligada"), `POST /api/ensaio/snap/preenchimento`, `POST /api/ensaio/snap/etapa`, `GET /api/ensaio/snap`, `POST /api/ensaio/snap/limpar`. Mesma estrutura de **fila uma-por-vez + escrita/leitura/conferência** do módulo de chaves.
- **preenchimento:** `campos.serie` normalizada **no servidor** (remove espaços e `*`, `Ø/ø/∅ → 0`, maiúsculas — "não confia no cliente"); `origemDados` ∈ {manual, ns}; `ns` sanitizado (ASCII, tamanhos máximos). Equipamentos por grupo (motor, alternador, controlador, retificador, RAT, bateria) × (fabricante, modelo, série).
- **etapa:** exige `confirmado:true`, `indice` 1..6, `etapa` numérica (% alvo) e 13 valores (`cargaReal, potencia, tempMotor, Va, Vb, Vc, Ia, Ib, Ic, rpm, bateria, tEstab, cronometro`; número finito ou `null`).
- **limpar:** exige `confirmado:true`.
- **Ordem de gravação (P3-B1):** os dados são gravados e conferidos primeiro; só depois sobe `preenchValido`; o bit `etapaNSalva` vai por último. O consumidor deve ler o snapshot **só com `preenchValido = TRUE`**. Dados em si não são atômicos (limite de arquitetura registrado no BACKLOG).
- Mapa DB2100: `preenchValido` X0.0, `serie` S2.20, `versao` S24.12, `data` S38.10, `fase` S50.12, `preenchNums` REAL64.4, equipamentos S80…S454, etapas 1..6 a cada 56 bytes (`Salva` X476.0, `Perc` INT478, `Vals` REAL480.13, …).
- v1.4 do DB53 é a versão **anterior** (mesmo contrato, DB53 no PLC dos bancos).

### dev-logs v1.3 🟢
`POST /api/dev/log-evento` (lote ≤ 200 eventos, texto ≤ 400, objeto ≤ 1500 caracteres), buffer circular de **5000** eventos em memória (`flow`), dedup por sessão+`n` (janela de 500), `GET /api/dev/logs?desde=<seq>`, `POST /api/dev/logs/limpar`. Não toca PLC.

### gerador-capacidade v1.0 🟢
`POST/GET /api/gerador/capacidade`: o medidor informa o kW a 100 % do gerador (teto 1000, validade 180 s); alimenta o limite do módulo de chaves.

### RNC v1.2 🟢 (arquivo `rnc.jsonl`, sem PLC/chave/DSE)
- Fonte única de verdade: **log de eventos imutáveis** (event sourcing); estado recalculado do histórico.
- Estados: `ABERTA → EM_REPARO → AGUARDANDO_RETESTE → LIBERADO`; reteste reprovado volta a `EM_REPARO`.
- Regras: `rev` velha recusada; não pula estado; reparo exige ação e responsável; **só libera com reteste APROVADO**; série só fica liberada quando **todas** as RNCs dela estão LIBERADO.
- Idempotência (v1.2): `abrir` exige `idempotency_key` (8–100 caracteres); mesma chave + mesmo conteúdo = 200 `repetido:true`; mesma chave + conteúdo diferente = 409 `CHAVE_REUTILIZADA`.
- Serial: regex padrão `^[A-Z0-9]{15,30}$` — 🟡 **assumida** a partir de um exemplo de 23 caracteres. Bancos `BT1`/`BT2`; contexto do ensaio ≤ 8000 caracteres; fotos por `rnc_id`.
- Núcleo `rnc_core_v1.2.js` é colado pelo gerador no fluxo **e** usado nos testes (`tests/rnc_core_v1.1.test.js`).

### Pontos de atenção
- 🟡 RNC e dev-logs ficam em arquivo/memória no PC; SQL Server é "futuro" (CLAUDE.md): nada a fazer agora.
- 🟡 Buffer do dev-logs é volátil: reiniciar o Node-RED perde os eventos.
- 🟡 `registro-ensaio-db53-api-v1.4` e `db2100-api-v1.10` expõem as mesmas rotas: **não podem estar ativos juntos** (conflito de URL). Confirmar qual está em produção.
- 🟡 Limites já conhecidos no BACKLOG (P3-B1, P3-E2 `limpar` sem janela de confirmação, P3-E4 ~4 s por chamada).

### Confiança: 🟢 DB2100, RNC e dev-logs lidos / 🟡 demais rotas
