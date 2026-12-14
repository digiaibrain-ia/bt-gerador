# C4 — Contexto (nível 1)

```mermaid
flowchart LR
  Op[Operador do ensaio<br/>celular / tablet / PC] -->|HTTP| Sys
  Eng[Engenharia / Reginaldo<br/>PLC e Node-RED] -->|pacote .zip, TIA| Sys
  Qual[Qualidade<br/>RNC] --> Sys
  subgraph Sys[Sistema BT2 - banco de testes de geradores]
    S[Medidor HTML + Node-RED + PLC 1515]
  end
  Sys -->|Modbus TCP FC03 leitura| DSE[(Controlador DSE do gerador)]
  Sys -->|S7 PUT/GET| ET[PLC do banco: ET200 / S7-1200]
  ET --> Banco[Bancos de carga BC56 / BC400 / BC550 / BC595]
  Banco --> Ger[Gerador sob teste]
  DSE --- Ger
  GH[(GitHub: código, Releases)] -.->|.zip manual - PC não acessa o GitHub| Sys
```
🟢 README, CLAUDE.md. 🟡 BT1 (reservado) fora do diagrama.
