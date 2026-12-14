# testes — requisitos

## Visão geral
Provas automáticas com PLC simulado: integração, e2e, propriedades, mutação, modelos de FB. 🟢

## Responsabilidades
- Nunca apontar para PLC/DSE/Node-RED reais
- Cobrir contratos HTML×rotas e regras de segurança
- Medir a qualidade dos testes (mutação)

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | t0_trava_producao falha se o alvo for produção | Must | tests/integracao/t0* |
| RF-02 | Teste que falha vira todo com ID e gravidade | Must | CLAUDE.md |
| RF-03 | CI roda build_modular, catch_vazio, modulos_entregues e propriedades | Must | build-release.yml |
| RF-04 | Modelos JS dos FBs conferem o texto do SCL | Should | plc_modelo |

## Critérios de aceitação
```gherkin
Dado um alvo de produção configurado
Quando a suíte de integração inicia
Então t0_trava_producao falha

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Should

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
