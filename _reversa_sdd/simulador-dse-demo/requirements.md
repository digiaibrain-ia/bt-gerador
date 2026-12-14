# simulador-dse-demo — requisitos

## Visão geral
Simulador de DSE e retorno dos bancos para demo e teste; nunca vai ao PC de produção. 🟢

## Responsabilidades
- Gravar DB2000/DB3x00 simulados
- Calcular potência e feedback a partir de cb.ligar

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Nunca no PC de produção | Must | CLAUDE.md |
| RF-02 | Guarda D3 na rota POST /api/simulador/dse | Must | v7 |
| RF-03 | Liga/desliga DSE simulado | Could | fluxo |

## Critérios de aceitação
```gherkin
Dado o simulador ativo
Quando cb.ligar da chave 1 vira TRUE
Então sb.ligada e a potência simulada refletem a chave

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Could

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
