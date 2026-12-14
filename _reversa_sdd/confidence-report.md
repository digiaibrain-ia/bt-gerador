# Relatório de confiança (Revisor)

> 2026-12-14. Revisão feita pelo próprio Reversa (sem Codex). Re-verificado no código: equivalência dos 4 fluxos de chaves, limites de índice por banco (13/13/12/18), ordem de gravação do DB2100, intertravamentos do FB101.

## Resultado por unit
| Unit | Arquivos canônicos | Confiança geral | Observação |
|---|---|---|---|
| plc-bancos-cargas | 3 + questions + legacy-mapping | 🟢 lógica / 🟡 execução | Cabeçalhos dizem 'não compilado'; Reginaldo confirmou compilado e testado no PLC |
| plc-comunicacao-et200-1200 | idem | 🟢 / 🟡 | FC4 fora do repo; blocos compilados e testados (Reginaldo) |
| nodered-chaves-api | idem | 🟢 BC56 e 🟢 equivalência verificada nos 4 | Reclassificado de 🟡: diferenças só em prefixo, nº de DB e nº de chaves (limites 13/13/12/18 conferidos) |
| nodered-dse-gateway | idem | 🟢 / 🔴 rede | |
| nodered-registro-ensaio | idem | 🟢 DB2100, RNC, dev-logs / 🟡 DB53 | |
| dashboard-medidor | idem | 🟡 | 50 módulos amostrados, não lidos linha a linha |
| geradores-python | idem | 🟡 | 1 gerador lido; nenhum executado |
| testes | idem | 🟡 | estrutura e README; testes não executados |
| simulador-dse-demo | idem | 🟡 | trava contra produção só por regra e teste |

## Correções feitas na revisão
- `code-analysis.md` §3: BC400/BC550/BC595 passam de "🟡 só contagem" para "🟢 diferem do BC56 apenas em prefixo, DB e nº de chaves" (comparação automática por função).
- Achado A1 reclassificado: `EnsaioAtivo` fixo já é **pendente conhecido** (`ANALISE_CONCLUSAO_2026-11-10.md` item 5; BACKLOG linha 99; `PROTECAO_COMANDOS_PERSISTENTES_CB.md`).
- Achado A9 reclassificado: modo `registrar` é **decisão documentada** (DEC-008, DEC-009).
- Novo A12: DB52→DB2000 é a renumeração planejada (roteiros `IMPLANTACAO_ROTEIRO_v0.x`), não erro.

## O que NÃO foi feito
- Não executei testes, geradores, build nem fluxos. Não validei nada contra PLC/ET200/DSE.
- Não li: `catalogo/`, `plc/bt2/entrega_*`, `variaveis/`, `dashboard/pacotes`, a maior parte de `docs/` e dos 50 módulos JS.
- Revisão cruzada com Codex: indisponível nesta sessão.

## Distribuição aproximada de confiança nas specs
🟢 ≈ 60 % · 🟡 ≈ 30 % · 🔴 ≈ 10 % (estimativa qualitativa, não métrica automática).
