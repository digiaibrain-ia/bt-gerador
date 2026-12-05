# Roteiro do teste da tarde (02/12/2026) — fluxos de chaves v3.17/v3.16 (lote em pedido S7 unico + reescrita)

Regras: backup antes, uma aba por vez, carga de potencia DESACOPLADA, nada de PLC novo hoje. Estado do TIA visto em campo: FB100, FB101, **fb102_diagCb [FB102]** (diagnostico v0.2), DB3010/DB3110 (instancias), UDT `udt_diagCbEvento`.

## A. Antes (10 min)
1. Backup: exportar o Node-RED inteiro (fluxos) e arquivar o projeto TIA.
2. Zip `entrega_implantacao_bt2_v1.33.zip`: usar so `01_fluxos_importar/chaves-56-api-v3.17.json` e `chaves-400-api-v3.16.json`, `03_front_operacao/medidor_gerador_v1.10.241.html` e `06_front_desenvolvimento/gerenciador_logs_v1.10.html`. (NAO importar `patamar-plc-api`: precisa do FB106, que nao esta no PLC.)
3. Node-RED: importar o BC56 v3.17 (Import > "replace" ou desativar a aba antiga), Deploy; conferir `GET /api/chaves/56` = 200. Depois o BC400 v3.16 e `GET /api/chaves/400`. Variaveis da aba: CONF_JANELA_MS 2000, CONF_JANELA_LOTE_MS 6000, REESCREVE_APOS_MS 800, REESCREVE_MAX 2. `PLC_IP` do ambiente do PC (como ja era).
4. Copiar o medidor 1.10.240 e o gerenciador v1.10 para a mesma pasta do PC e abrir o medidor.
5. TIA (so se quiser o diagnostico): tabela de observacao com `"db3010i_BC56_DiagCb".zera` e `"db3110i_BC400_DiagCb".zera` = TRUE (Modify once). **Nao mexer em mais nada no TIA hoje.**
6. Trace: opcional (ativar so como reserva; configuracao: Record immediately, a cada 10 ciclos, duracao maxima).

## B. Teste
1. Gerenciador de logs: **Marcar instante**.
2. Medidor: Demo + PLC > botao **Teste de chaves** > **Validacao**, bancos BC56 e BC400 marcados, **Carga DESACOPLADA** marcada > Iniciar (≈5 min). Repetir uma 2a vez.
3. Anotar a hora local de cada inicio.

## C. Depois
1. Exportar o JSON do teste (Exportar > Dados) e o log do Gerenciador (JSON) de cada rodada.
2. Mandar os arquivos. Se houver 504/"perdido" ou a taxa de reescritas ficar alta, mandar tambem Trace e tabela do diagnostico.
3. Criterio: 0 passos com falha; taxa de reescritas do lote de 8 bem abaixo de 50 % (antes: individual 2,5-10 %, lote 3 22-30 %, lote 8 50 %).

## D. Fica para depois (nao fazer hoje)
- Renumerar o diagnostico de **FB102 para FB107** (plano v7.5: FB102/FB103 sao do BC59,5; FB105/FB106 do lote por mascara): Propriedades do FB > Numero = 107 e nome `fb107_diagCb` (as instancias DB3010/3110 ja estao certas) ou importar `fb107_diagCb_v0.4.scl`. Opcional trocar o `.scl` na lista de fontes externas.
- FB108 do Patamar: compilar no TIA, PLCSIM, so entao importar `patamar-plc-api`.
- Patamar Guiado ligado ao pedido do PLC (fase 3).
