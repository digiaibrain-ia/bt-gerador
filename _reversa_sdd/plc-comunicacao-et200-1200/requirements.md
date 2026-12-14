# plc-comunicacao-et200-1200 — requisitos

## Visão geral
Troca PUT/GET entre o 1515 e o PLC do banco com vida, eco, intertravamento e supervisão do retorno das contatoras. 🟢

## Responsabilidades
- Enviar PEDIDO (10 B) e ler RESPOSTA (14 B) em ciclo de 100 ms
- Detectar perda de comunicação (3 s no 1515, 2 s no banco)
- Aplicar 'SB some → CB cai' (T = 2 s) com falha travada
- Nunca religar sozinho

## Requisitos funcionais
| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | ComOk = Hab ∧ jaLeu ∧ vida do ET200 mudando em 3 s | Must | Parar a vida → ComOk FALSE e SbLigada zerado |
| RF-02 | Banco só liberado com seletora Auto ∧ ComOk ∧ LigarBanco | Must | Seletora fora de Auto zera LigarBanco e CbLigar |
| RF-03 | Saída da contatora só liga com Cmd ∧ banco liberado ∧ Permite | Must | Permite=0 impede saída |
| RF-04 | Falha de retorno e contator colado são travados e só rearmam por novo comando | Must | Aux volta sem novo comando → continua em falha |
| RF-05 | HabResp só vale com eco fresco (eco = seq ou seq−1) | Should | Eco velho → HabResp FALSE |

## Critérios de aceitação
```gherkin
Dado o banco ligado e comunicando
Quando a vida do 1515 para por 2 s
Então todas as saídas das chaves e 'Ligar banco' vão a FALSE e nada religa sozinho

Dado SaidaQ=1 e AuxIn=0 por 2 s
Quando o tempo T expira
Então FalhaRetorno=1 e Permite=0 até novo comando

```

## MoSCoW
- RF-01: Must
- RF-02: Must
- RF-03: Must
- RF-04: Must
- RF-05: Should

> Confiança: requisitos extraídos do código e dos DEC/PRM (🟢). Critérios de aceite sugeridos pelo Reversa (🟡). Prova em PLC real: os blocos já foram compilados e testados no PLC (confirmação do Reginaldo, 14/12/2026); o registro dessa prova não está no repositório (🟡).
