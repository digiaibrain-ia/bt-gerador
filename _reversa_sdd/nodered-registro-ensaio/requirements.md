# nodered-registro-ensaio — requisitos

## Visão geral
Snapshot do ensaio no DB2100, logs de desenvolvimento, kW a 100 % do gerador e RNC em arquivo. 🟢

## Responsabilidades
- Gravar snapshot (preenchimento, etapas 1..6) com fila e conferência
- Normalizar o número de série no servidor
- Manter RNC como log de eventos imutável
- Guardar eventos dev em buffer circular (5000)

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | preenchValido sobe por último; etapaNSalva depois dos dados | Must | P3-B1 |
| RF-02 | Etapa exige confirmado:true, índice 1..6 e 13 valores numéricos ou null | Must | valida etapa |
| RF-03 | RNC só libera com reteste APROVADO | Must | tests/rnc_core* |
| RF-04 | abrir RNC exige idempotency_key; mesma chave+conteúdo = repetido; conteúdo diferente = 409 | Must | rnc_core v1.2 |
| RF-05 | Serial normalizado: sem espaços/'*', Ø→0, maiúsculas | Should | f7b |

## Critérios de aceitação
```gherkin
Dado preenchimento válido
Quando POST /api/ensaio/snap/preenchimento
Então os dados são gravados e conferidos e só depois preenchValido=TRUE

Dado uma RNC ABERTA
Quando chega 'liberar' sem reteste aprovado
Então o evento é recusado

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Must
- RF-05: Should

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
