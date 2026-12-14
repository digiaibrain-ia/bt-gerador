# dashboard-medidor — requisitos

## Visão geral
Tela do operador em HTML único (v1.10.231) montada de dashboard/src pelo build.js; medidor, chaves, Patamar, alarmes, registro do ensaio, RNC. 🟢

## Responsabilidades
- Mostrar medidas do DSE e estado dos bancos
- Comandar chaves via API e guiar o Patamar
- Registrar ensaio (6 etapas) e gerar PDF
- Operar em modos real, demoLocal, demoPlc

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | HTML entregue idêntico ao build do src | Must | tests/build_modular |
| RF-02 | Dado > 10 s = sem dado | Must | MAX_IDADE |
| RF-03 | Gerador desligar no ensaio descarta o ensaio | Must | e2e |
| RF-04 | Sugerir chaves só com cronômetro parado | Must | DEC-005 |
| RF-05 | Sem IP no código; URL do servidor no navegador | Must | revisão |
| RF-06 | Comando start/stop do gerador desativado (CMD_URL vazio) | Could | inspeção |

## Critérios de aceitação
```gherkin
Dado o cronômetro contando
Quando o operador toca em 'Sugerir chaves'
Então o botão está desligado

Dado o gerador desligando no meio do ensaio
Quando o estado muda
Então o ensaio é descartado e as amostras já gravadas permanecem

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Must
- RF-05: Must
- RF-06: Could

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
