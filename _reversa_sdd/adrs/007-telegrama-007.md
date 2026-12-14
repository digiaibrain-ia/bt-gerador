# ADR-007 — Telegrama PEDIDO/RESPOSTA com seq/eco e vida

- **Estado:** em uso (retroativo; escrito pelo Reversa a partir de evidências)
- **Confiança:** 🟢 FB101 v0.8

## Contexto
Fase 4 / Portao A (06/11/2026): confirmar habilitacao e detectar resposta velha.

## Decisão
Telegrama PEDIDO/RESPOSTA com seq/eco e vida.

## Alternativas consideradas
🟡 Não registradas no repositório para este item, exceto onde citado em `docs/bt2/decisoes/` (DEC-xxx).

## Consequências
PUT 10 B / GET 14 B; ET200 e 1515 devem ser carregados juntos.
