# Decisao tecnica: acionamento das chaves dos 4 bancos (03/12/2026)

v0.2: os 4 fluxos agora tem o MESMO numero (v3.19). Conteudo identico aos anteriores (v3.19 / v3.18 / v1.19 / v1.19); mudou so o rotulo. Fluxo "simples" do BC56 NAO foi adotado e nao vai em nenhum pacote.

Decidido pelo Reginaldo com base nos testes de bancada de 01 a 03/12/2026 (Validacao 120/120, Patamar, Ensaio reduzido, DBs de diagnostico).
Aplicacao: fluxos `chaves-56-api-v3.19`, `chaves-400-api-v3.19`, `chaves-550-api-v3.19`, `chaves-595-api-v3.19` (versoes novas; as anteriores ficam intactas). Implantacao no PC BT2 so com backup e OK do Reginaldo.

| # | Decisao | Evidencia | Status |
|---|---|---|---|
| D1 | Cada bit vai num pedido S7 proprio. Lote em pedido unico fica proibido | PLC real recusou o lote em pedido unico (erro 0x8104) em todos os lotes (teste de 02/12) | ADOTADO |
| D2 | Escrita com confirmacao e REESCRITA (800 ms, ate 2 vezes, na janela de 2 s; lote 6 s) | Reescrita fecha a perda do 1o envio: Validacao 120/120, 0 erro 504, 0 perdido (36 de 120 passos precisaram reescrever) | ADOTADO |
| D3 | Ligar/Desligar banco REESCREVE como as chaves e NAO entra em quarentena | Rota do banco escrevia 1 vez; 504 + quarentena de 10 s travava o clique seguinte (~15 s). DBs mostravam seletora Auto e ComOk TRUE | ADOTADO (provado so no simulado; bancada pendente) |
| D4 | Capacidade, limite e degrau saem do fluxo e ficam nos FBs do PLC. O fluxo so escreve e confere | Decisao do Reginaldo: redundancia e fluxo poluido (BK-CAP-FB-01) | ADOTADO nos 4 fluxos |
| D5 | O programa do PLC/ET200 nao derruba chave sozinho | Total de quedas dos DBs (120 por banco) = desligares comandados no teste; interna x externa nao e confiavel | CONCLUIDO |
| D6 | Fluxo SIMPLES (chaves-56-simples-v0.2) fica como referencia, nao e adotado agora | So BC56 e falta salvar, tensao e logs; mesmos resultados de bancada | NAO ADOTADO |

## Criterio de aprovacao (teste de Validacao do dlgTesteChv)
0 passos com falha, 0 erro 504, 0 comando perdido. Reescrita e contada e aceita.

## Pendente
- Causa raiz da perda de ~7 % do 1o envio (nao encontrada; a reescrita contorna).
- Confirmar o Ligar banco na bancada com os fluxos novos.
- Ensaio reduzido: medidor 1.10.245 ainda nao testado na bancada; calculo do degrau (30 % de kW100) e PROVISORIO (BK-AUD-10).
- FB107 (diagnostico) e FB108 (Patamar no PLC): compilar no TIA; FB de capacidade/degrau no 1515.
