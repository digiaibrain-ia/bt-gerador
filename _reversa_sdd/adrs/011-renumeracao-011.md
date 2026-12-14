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
Os arquivos novos usam DB3xxx/DB2000. O estado do PLC real nao e afirmado aqui: o repositorio so tem o MANIFESTO de 02/11/2026 (numeracao antiga) e o Reginaldo informou em 14/12/2026 que os blocos ja foram compilados e testados no PLC.
