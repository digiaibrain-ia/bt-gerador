# nodered-chaves-api — requisitos

## Visão geral
API HTTP por banco (56/400/550/595) entre o HTML e o DB do PLC 1515, com fila serial, confirmação, quarentena, vigia e limite de capacidade. 🟢

## Responsabilidades
- Servir estado em cache (GET) a partir de leitura cíclica 200 ms
- Validar e serializar escritas
- Confirmar escrita lendo de volta (janela 2 s)
- Zerar chaves se o HTML sumir (30 s)
- Recusar ligar acima de 110 % quando modo=recusar

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Rotas: GET/POST habilitar, selecionar, salvar, usarKwReal, limpar, ligar, banco, tensao, lote; GET logs | Must | Contrato HTML×rotas (f10) |
| RF-02 | Desligar banco fura a fila e cancela dependentes | Must | f3, f6 |
| RF-03 | Sem confirmação em 2 s: 504 incerto + quarentena 10 s + reafirmação | Must | fase4/ |
| RF-04 | Vigia HTML: zera CbLigar após WD_HTML_S (30 s) | Must | f5 |
| RF-05 | Escrita só com Origin/Referer da mesma origem e JSON (403 D3) | Must | seguranca/ |
| RF-06 | Capacidade: modo registrar por padrão; recusar só com kw100 conhecido | Should | w_capacidade_c2 |

## Critérios de aceitação
```gherkin
Dado o banco desligado
Quando POST /selecionar com indice 3
Então HTTP 409 'banco desligado'

Dado leitura que não bate com a escrita por 2 s
Quando a janela termina
Então HTTP 504 incerto e as variáveis entram em quarentena de 10 s

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Must
- RF-05: Must
- RF-06: Should

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
