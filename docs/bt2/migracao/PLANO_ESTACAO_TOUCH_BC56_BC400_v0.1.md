# Plano: estação de operação TOUCH (BC56 + BC400) — v0.1, aguarda OK

**Estado: SÓ PLANO. Nada foi criado, alterado ou aplicado (PLC, Node-RED, PC BT2).** Pedido do Reginaldo (11/12/2026).

## O que é
Uma segunda estação, simples, na mesa do banco de teste 2 (monitor touch de PC). Opera só **BC56 e BC400**, em paralelo com o PC atual. Se der certo, uma cópia para o banco de teste 1 (fora deste plano).

## O que a tela tem
1. **Espelho do card "Banco de cargas"** que já existe: chaves virtuais (as do banco físico), estado ligada/comandada, kW **teórico** de cada chave, total comandado e limite. Sem leitura analógica, sem medidor.
2. **Ligar banco** e seletora (só leitura, como hoje; em Manual a tela não comanda).
3. **3 botões de tensão: 220 / 380 / 440 V** = *solicitação* (não comandam saída nenhuma):
   - sem pedido: cinza · pedido feito e tensão ainda não trocou: **pisca** · tensão trocada confirmada: **verde**.
4. NÃO tem: Patamar, Conferência, registro de ensaio, gráfico, DEV, simulador, relatório (o salvamento é no SAP).

## Como entra no projeto (reuso, sem código repetido)
- **Front:** um HTML novo (`estacao_touch_v0.1`) gerado pelo mesmo build modular, usando os módulos de bancos/chaves que já existem e uma tela nova pequena. Botões grandes, sem zoom.
- **Servidor:** o **mesmo Node-RED do PC BT2**; nenhum Node-RED novo no touch. As rotas de chaves/banco (`/api/chaves/56|400/...`) já servem. A origem do touch entra em `BT2_ORIGENS_OK`.
- **Modo quiosque** = o navegador do touch abre em tela cheia, sem barra de endereço nem abas, direto no endereço do HTML no PC BT2 (ex.: Chrome com `--kiosk <endereço>`; atalho na inicialização do Windows). O touch **não roda nada** do projeto: só mostra a página. O endereço real não vai para o Git.

## Solicitação de tensão (PLC 1515 ↔ PLC 1200 do banco)
- **Sinais novos** (versão nova dos DBs 3000/3100, sem deslocar offsets): `tensaoSolic` (220/380/440; 0 = nenhum) escrito pelo Node-RED; `tensaoAtual` lida do banco.
- **Node-RED:** rota nova `POST /api/chaves/56|400/tensao-solicitada` + o GET devolve `tensaoSolic`/`tensaoAtual` (fluxo versão nova, por script em `nodered/gerador/`).
- **Hoje, sem o elétrico pronto:** um **FC de SIMULAÇÃO no 1515** que, após um atraso configurável (ex.: 5 s), copia `tensaoSolic` para `tensaoAtual`. Marcado como simulação, com chave para desligar; quando o 1200 real responder, o FC sai e o sinal vem do 1200.
- **Proposta (você decide):** recusar novo pedido de tensão com chaves ligadas.

## Fases (cada uma com versão nova, backup e OK antes de aplicar)
| Fase | O que | Mexe em PLC/Node-RED? |
|---|---|---|
| 1 | HTML touch: espelho das chaves + total/limite, usando as rotas de hoje | **Não** (só um HTML novo) |
| 2 | Botões de tensão: DBs v0.4 + FC de simulação + rota nova | Sim (PLC e Node-RED juntos) |
| 3 | Bancada com carga DESACOPLADA | — |
| 4 (futuro) | botão "assumir" entre estações (sinalização), touch do banco 1, FC trocado pelo sinal real do 1200 | — |

## Decisões já tomadas
Sem Patamar · sem leitura (valor teórico) · BC56 e BC400 · opera em paralelo com o PC atual · "quem assume" fica para depois, sem complicar agora. **Risco aceito:** com as duas estações comandando o mesmo banco, vale o último comando; as intertravas do PLC (seletora, ComOk, habilitada, banco ligado) continuam valendo.

## Pendente
Confirmar o desenho dos bits de tensão (offsets nos DBs) e o atraso da simulação ao gerar a Fase 2. Nada disso bloqueia a Fase 1.
