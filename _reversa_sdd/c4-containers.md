# C4 — Containers (nível 2)

```mermaid
flowchart TB
  HTML[Medidor HTML<br/>JS vanilla, arquivo único<br/>dashboard/src]
  subgraph PC[PC BT2 de produção]
    NR[Node-RED<br/>flows/bt2: servidor DSE, chaves 56/400/550/595,<br/>registro DB2100, dev-logs, capacidade, RNC]
    FS[(rnc.jsonl, fotos, capacidade.json)]
  end
  subgraph P1515[PLC 1515 de ensaio]
    FC[fc_chamadasBancos_BT2 / FB100 / FB102 / FB101 / FB103]
    DBs[(DB2000 DSE, DB2100 snapshot,<br/>DB3000.. chaves, DB3002.. setup por tensão)]
  end
  subgraph PB[PLC do banco]
    ET[ET200 IM151-8 S7-300 / S7-1200<br/>fb_bancoEt200 / fb_bancoCarga + supervisão]
  end
  DSE[(DSE Modbus TCP)]
  HTML -->|HTTP /api/*| NR
  NR -->|S7 DB3000/3002/2000/2100| DBs
  NR -->|Modbus FC03| DSE
  NR --> FS
  FC -->|S7 PUT/GET W#16#100| ET
  DBs --- FC
  SIM[simulador-dse-demo<br/>só bancada, nunca produção] -.-> DBs
```
🟢 estrutura; 🔴 IPs/portas e conexões reais fora do Git.
