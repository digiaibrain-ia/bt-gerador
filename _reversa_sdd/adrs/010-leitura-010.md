# ADR-010 — Leitura em blocos nao reduz requisicoes; lote por bit agora, mascara no PLC depois

- **Estado:** em uso (retroativo; escrito pelo Reversa a partir de evidências)
- **Confiança:** 🟢 DEC-012

## Contexto
DEC-012 e correcao de 21/11/2026 (nodes7 ja agrupa).

## Decisão
Leitura em blocos nao reduz requisicoes; lote por bit agora, mascara no PLC depois.

## Alternativas consideradas
🟡 Não registradas no repositório para este item, exceto onde citado em `docs/bt2/decisoes/` (DEC-xxx).

## Consequências
Fluxos v3.13/v3.12/v1.13 sem leitura em blocos; lote ainda nao usado pelo medidor.
