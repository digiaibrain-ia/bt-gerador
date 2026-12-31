# Registro do Reversa (skill do Sandeco) para o projeto BT2

Esta pasta é um **espaço isolado** no formato do framework Reversa (https://github.com/sandeco/reversa, MIT): `.reversa/` e `_reversa_bugs/`. Ele **não foi instalado** no repositório (o instalador mexeria no `CLAUDE.md` do projeto); só o formato e o fluxo da skill `reversa-depth-inspection` foram seguidos, à mão, lendo o `SKILL.md` dela.

- Primeira varredura: `_reversa_bugs/patamar-chaves/inspections/20261201-patamar-grupos-lote/report.md`.
- As "specs" que servem de comportamento esperado são os documentos do próprio projeto (`docs/bt2/modulos/*`, `docs/bt2/contratos/*`), porque o projeto não tem `_reversa_sdd/`.
- A skill só **diagnostica**. Nada aqui altera medidor, fluxo, PLC ou PC.
- Regra do framework mantida: texto gerado sem travessão.
