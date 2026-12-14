# nodered-dse-gateway — requisitos

## Visão geral
Único cliente Modbus do DSE; publica GET /api/gerador e copia o JSON para o DB2000 do PLC de Ensaio. 🟢

## Responsabilidades
- Agendar leituras FC03 por família/bloco
- Decodificar GenComm (32 bits, sentinelas→null)
- Responder 200/503 conforme frescor dos blocos A e B
- Gravar DB2000 só com dado fresco; falha grava só status

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Somente leitura (FC03); nunca escrever no DSE | Must | Inspeção do fluxo |
| RF-02 | ok = blocos A e B lidos há ≤ 10 s; senão 503 | Must | Resposta 503 com DSE parado |
| RF-03 | Sentinelas viram null, nunca número | Must | Teste de decodificação |
| RF-04 | Blocos opcionais suspensos após 3 falhas só se o enlace está vivo | Should | Diagnóstico |
| RF-05 | Seletor nasce DESLIGADO; automático 2 s | Must | Estado inicial |

## Critérios de aceitação
```gherkin
Dado o DSE respondendo
Quando GET /api/gerador
Então 200 com medidas em engenharia

Dado o DSE sem resposta há 15 s
Quando GET /api/gerador
Então 503 e o DB2000 mantém as últimas medidas, com statusLeituraOk=0

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Should
- RF-05: Must

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
