# ADR-001 — Node-RED como unico cliente Modbus do DSE e gateway HTTP

- **Estado:** em uso (retroativo; escrito pelo Reversa a partir de evidências)
- **Confiança:** 🟢 README.md, servidor-deepsea v3.8

## Contexto
Arquitetura: DSE -> Node-RED -> Dashboard e DB do PLC (README). Evita varios clientes Modbus no controlador.

## Decisão
Node-RED como unico cliente Modbus do DSE e gateway HTTP.

## Alternativas consideradas
🟡 Não registradas no repositório para este item, exceto onde citado em `docs/bt2/decisoes/` (DEC-xxx).

## Consequências
Todo acesso ao DSE passa pelo servidor somente leitura; clientes leem JSON.
