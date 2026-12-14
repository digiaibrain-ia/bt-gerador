# geradores-python — requisitos

## Visão geral
Scripts que geram versões novas de fluxos, DBs/SCL e pacotes sem sobrescrever as anteriores. 🟢

## Responsabilidades
- Gerar fluxos a partir da versão anterior
- Gerar DBs/SCL e entregas 1200/ET200
- Gerar o pacote .zip de implantação

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Nunca sobrescrever a versão de origem | Must | Inspeção dos scripts |
| RF-02 | Guarda D3 injetada em toda rota de escrita | Must | gerar_fluxos_portao3 |
| RF-03 | Pacote .zip sem segredos | Must | scripts/pacote |
| RF-04 | Verificadores de método e de fluxos padrão | Should | scripts/metodo |

## Critérios de aceitação
```gherkin
Dado fluxo v3.1
Quando roda gerar_fluxos_portao3
Então nasce v3.2 com a guarda e a v3.1 fica intacta

Dado um fluxo sem guarda
Quando o verificador roda
Então aponta a rota sem guarda

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Should

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
