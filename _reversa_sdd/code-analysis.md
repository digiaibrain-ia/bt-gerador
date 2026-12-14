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
