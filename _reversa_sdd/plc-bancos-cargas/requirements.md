# plc-bancos-cargas — requisitos

## Visão geral
Lógica de Setup das chaves de cada banco no PLC 1515: kW sem carga, seleção/acionamento, calibração por tensão e espelho para o Node-RED/HTML. 🟢

## Responsabilidades
- Medir BaseKW (média 0,8/0,2) com gerador operando e nenhuma chave ligada
- Acionar só a chave selecionada e habilitada
- Gravar calibração por chaveamento (220/380/440 V)
- Espelhar o chaveamento ativo nos arrays 1D

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Zerar CbLigar de chave desabilitada, de reserva ou com EnsaioAtivo | Must | Teste: habilitar→ligar→desabilitar derruba CbLigar no ciclo seguinte |
| RF-02 | Salvar só com chave válida, BaseOK e TensaoSel 1..3; senão SalvarRecusado | Must | Salvar com TensaoSel=0 não grava |
| RF-03 | kW real = kW − BaseKW; R = V²/(kW·1000) só se kW real > 0,05; senão SetupOk=FALSE e R=0 | Must | kW real 0,04 → SetupOk FALSE |
| RF-04 | Limitar NumChaves a 16 (FB100) / 32 (FB102) | Must | NumChaves=20 no FB100 não causa OB121 |
| RF-05 | fc_chamadasBancos_BT2 chama, por banco, comunicação ET200 e depois Setup | Should | Ordem verificada no arquivo |

## Critérios de aceitação
```gherkin
Dado o gerador operando e nenhuma SB ligada
Quando kWMedido = 10,0 e BaseOK=FALSE
Então BaseKW = 10,0 e BaseOK = TRUE

Dado TensaoSel = 0
Quando ComandoSalvar sobe
Então SalvarRecusado = TRUE e nada é gravado

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Must
- RF-05: Should

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
