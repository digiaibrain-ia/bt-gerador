# Spec Impact Matrix — mudar X impacta Y

| Mudança em ↓ / impacta → | plc-bancos | plc-comunic. | nr-chaves | nr-dse | nr-registro | medidor | geradores | testes | simulador |
|---|---|---|---|---|---|---|---|---|---|
| **plc-bancos** (offsets/DB) | — | ✔ (sbRet) | ✔✔ (offsets fixos) | ✔ (DB52/2000 lido pelo FB100) | ✔ (DB2100/53) | ✔ (contrato) | ✔ (gerar_banco) | ✔ plc_modelo | ✔ |
| **plc-comunic.** (telegrama) | ✔ | — | ✔ (HabResp, eco) | | | ✔ (mensagens) | ✔ | ✔ plc_et200 | |
| **nr-chaves** (API) | | | — | | | ✔✔ (contrato) | ✔ | ✔✔ f1–f11 | |
| **nr-dse** (JSON) | ✔ (kW/tensão) | | ✔ (capacidade usa kW100) | — | | ✔ | | ✔ | ✔ |
| **nr-registro** (DB2100) | | | | | — | ✔ | | ✔ f7 | |
| **medidor** | | | | | | — | ✔ (build) | ✔ e2e, build_modular | |
| **geradores** | ✔ | | ✔ | | ✔ | ✔ | — | ✔ | ✔ |
✔ impacta · ✔✔ impacto alto/contrato. 🟡 derivado das dependências e dos testes de contrato.
