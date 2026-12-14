# ADR-003 — Medidor como HTML unico montado de dashboard/src

- **Estado:** em uso (retroativo; escrito pelo Reversa a partir de evidências)
- **Confiança:** 🟢 git log; dashboard/src/LEIA-ME.md

## Contexto
Commit 'build modular do medidor' (18/11/2026, v1.10.227). Antes o .html de 13 mil linhas era fonte e produto.

## Decisão
Medidor como HTML unico montado de dashboard/src.

## Alternativas consideradas
🟡 Não registradas no repositório para este item, exceto onde citado em `docs/bt2/decisoes/` (DEC-xxx).

## Consequências
Teste build_modular garante HTML = build do src.
