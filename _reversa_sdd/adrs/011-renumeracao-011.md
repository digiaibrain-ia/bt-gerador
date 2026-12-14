# ADR-011 — Renumeracao dos DBs e fluxo novo juntos

- **Estado:** em uso (retroativo; escrito pelo Reversa a partir de evidências)
- **Confiança:** 🟢 roteiros de implantacao

## Contexto
DB52->2000, DB53->2100, DB150->3000... (IMPLANTACAO_ROTEIRO). CLAUDE.md: PLC e Node-RED mudam juntos.

## Decisão
Renumeracao dos DBs e fluxo novo juntos.

## Alternativas consideradas
🟡 Não registradas no repositório para este item, exceto onde citado em `docs/bt2/decisoes/` (DEC-xxx).

## Consequências
Ate a migracao, PLC real ainda usa numeracao antiga e os arquivos novos referem DB3xxx.
