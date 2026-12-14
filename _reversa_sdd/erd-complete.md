# ERD — dados persistentes (PLC e arquivos)

Não há banco relacional. As "entidades" são DBs do PLC e arquivos. 🟢

```mermaid
erDiagram
  BANCO ||--|{ CHAVE : tem
  BANCO ||--|| DB_CHAVES : "DB3000/3100/3200/3300"
  BANCO ||--|| DB_SETUP_TENSAO : "DB3002/3102/3202/3302"
  CHAVE ||--o{ SETUP_V : "1..3 tensões"
  GERADOR_DSE ||--|| DB2000 : "espelho (Node-RED)"
  ENSAIO ||--|| DB2100 : snapshot
  DB2100 ||--|{ ETAPA : "6 etapas"
  ETAPA ||--|{ GRANDEZA : "13 valores"
  SERIE ||--o{ RNC : "gera"
  RNC ||--|{ EVENTO_RNC : "log imutável"
  BANCO { string id "56|400|550|595" int nChaves "13|13|12|18" }
  CHAVE { int indice bool cb_ligar bool sb_ligada bool habilitada bool setupOk real kwReal real rMedidoOhm real nominal }
  SETUP_V { int tensao real kwReal real rMedidoOhm real vMedidaV real baseKw dtl setupData bool setupOk }
  DB2100 { bool preenchValido string serie string fase }
  EVENTO_RNC { string rnc_id string serial string event int rev string idem }
```
Detalhes: `data-dictionary.md`. 🟡 relações lógicas, não FKs.
