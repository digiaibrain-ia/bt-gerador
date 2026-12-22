# Escalonador: comando em lote (medidor 1.10.233) · 01/12/2026

Pedido do Reginaldo: "pelo log você viu o tempo do comando das chaves, devemos simplificar". Em vez de espaçar as chaves (1.10.232), o Patamar passa a mandar **um comando por banco e por passo**, usando a rota `POST /api/chaves/{banco}/lote` que já existe nos fluxos novos (chaves-56 v3.13, chaves-400 v3.12; contrato em `docs/bt2/contratos/CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md`). O Passo 10 da auditoria tinha deixado a rota pronta e o medidor para "depois da bancada"; este é esse passo.

## As três versões lado a lado
| | 1.10.231 (19/11) | 1.10.232 (01/12) | **1.10.233 (01/12)** |
|---|---|---|---|
| Chaves de um passo (Node-RED real) | 1 POST por chave, todos no mesmo instante | 1 POST por chave, 500 ms entre eles | **1 POST por banco** (`/lote`), desliga primeiro e depois liga |
| Tempo de um passo com N chaves | N x ~0,6 s em fila (o último estoura 2 s = 504) | (N-1) x 0,5 s de espaço + ~0,6 s | **~0,6 s, independente de N** |
| Falha de uma chave | só ela falha; as outras ligam (carga incompleta) | idem | **tudo ou nada**: a tela reverte todas as chaves do lote e nada é escrito |
| Fluxo antigo (PC hoje: v3.7/v3.6, sem `/lote`) | funciona | funciona | **404 => volta sozinho ao espaço entre chaves da 232** (e avisa na tela) |
| Demo local (sem Node-RED) | cliques | cliques com espaço | igual à 232 (nada muda) |
| Tela | — | campo "Espaço entre chaves" | caixa **"Comando em lote (1 por banco)"** (marcada) + o campo vira "sem lote" |

Arquivos alterados: `dashboard/src/js/principal/31_chaves_e_bancos_painel.js` (função `window.CH_LOTE`), `33_patamar_guiado.js`, `19_historico_de_versoes.js`, `versao.json`. Teste novo: `tests/integracao/fase4/zz_patamar_lote_html.test.js`; `f10_contrato_html_rotas.test.js` ajustado (a rota `lote` é opcional para os fluxos fixados da bancada e obrigatória nos novos).

## O que foi provado (Node-RED 5.0.9 local real + PLC simulado em memória, a tela real no Chromium)
- **H1/H2:** 5 chaves num `CH_LOTE` = exatamente 1 POST `/lote` e nenhum `/ligar`; os bits certos chegam ao PLC; ligar e desligar no mesmo lote funciona e as outras chaves não mudam.
- **H3:** chave desabilitada: a tela nem envia (cai no clique, que mostra o aviso de sempre). Recusa do fluxo (SEM_ECO, 409): nada escrito, a tela reverte as chaves e nenhuma fica "em envio".
- **H4:** com o fluxo antigo (chaves-56 v3.9) o 404 vira `false`, o lote fica indisponível e o Patamar usa a 232; não tenta de novo.
- **H5 (velocidade):** **8 chaves em lote = 602 ms; 8 comandos em sequência = 4458 ms** (mesma tela, mesmo fluxo). Bate com os ~0,6 s por comando do log de 30/11.
- Regressão: e2e do Escalonador (232) e do tracejado do Patamar, build modular, `f10`/`f11` e `demo_x_real_setup`, `p_ciclo_demo_gravar`, `g_janelas_fecha_move` passam. O único `not ok` é o TODO DR-1, já registrado.

## O que NÃO está provado
- **PLC e ET200 reais.** O lote escreve os bits um a um, rápido, mas não no mesmo ciclo do PLC (a máscara é o rascunho `plc/bt2/entrega_lote_v0.1`, não compilado). O tempo real da bancada só se mede lá.
- O Patamar inteiro em modo Node-RED real não foi rodado em teste automático (só a função de lote e o Escalonador em Demo local). A integração `passoFn` -> `CH_LOTE` foi verificada por leitura de código e pela suíte e2e que continua passando.
- Um "Abrir TODAS" no instante em que um lote está em voo: as chaves do lote ficam "em envio" por ~1 s e o clique de abrir nelas é ignorado até terminar (mesma limitação de hoje com um comando por chave).
- Continua aberto, sem OK: nova tentativa após 504 (BK-PLC-04) e rearme do FB mãe em FALHA (BK-FBV-01).

## Para usar na bancada (ordem do CLAUDE.md; nada foi aplicado no PC)
1. Backup (TIA e Node-RED exportado). A etapa de PLC não muda.
2. Importar no Node-RED **chaves-56-api-v3.14** e **chaves-400-api-v3.13** (uma aba por vez). São a v3.13/v3.12 (que trazem a rota `/lote`) **mais a janela maior do lote** (ver abaixo). Mudança em relação a v3.7/v3.6: +12 nós (rota `/lote`, guarda D3, frescor, capacidade C1/C2), 8 nós alterados (fila, confere, monta, valida ligar...) e +1 variável de aba, mesmos 2 endpoints S7. **Cuidado:** esses fluxos leem `nodered/config/bancos_capacidade.json` ao subir (modo padrão `registrar`: só anota, não recusa; sem kW a 100 % conhecido nunca recusa). O arquivo precisa estar no PC, ou apontar `BT2_CAPACIDADE_JSON`. Os fluxos v3.8 em diante também trazem a guarda D3 (a tela só comanda a partir da própria origem): conferir `BT2_ORIGENS_OK` se o HTML for aberto como arquivo.
3. Copiar `medidor_gerador_v1.10.233.html` para `.node-red/public/html` (mantendo a 223). Só trocar com OK do Reginaldo. Carga de potência DESACOPLADA.
4. Teste: Patamar 100 % no modo automático; conferir no log que cada passo gera 1 POST `/lote` por banco e que a carga chega a 72 kW sem 504.
Se o Node-RED não for atualizado, a 233 funciona como a 232 (espaço entre chaves de 500 ms).

## Janela de confirmação do lote (pedido do Reginaldo, 01/12/2026)
O lote conferia a leitura de volta em até **2 s**, a mesma espera de uma chave só. Um lote escreve vários bits e o PLC/ET200 pode demorar mais; passando de 2 s virava 504 e as chaves entravam em quarentena de 10 s, mesmo que o PLC fosse aplicar. Fluxos novos, gerados por `nodered/gerador/gerar_lote_janela_v0.1.py` (as versões anteriores ficam intactas): **chaves-56 v3.14, chaves-400 v3.13, chaves-550 v1.14, chaves-595 v1.14**.
- **Só a rota LOTE** passa a esperar `CONF_JANELA_LOTE_MS` (padrão **6000 ms**, variável nova da aba, editável no Node-RED). As outras rotas seguem com `CONF_JANELA_MS` = 2000 ms.
- **Limites:** tem que ficar abaixo do watchdog do fluxo (8 s: depois dele a resposta vira 503 "timeout") e do tempo limite do POST do medidor (10 s). O gerador confere e para se não for.
- Só mudam 2 nós por fluxo (a aba e o nó "confere leitura x escrita"). O medidor 1.10.233 **não precisa mudar**: funciona com v3.13/v3.12 e com v3.14/v3.13.
- **Provado** (`tests/integracao/fase4/zz_lote_janela.test.js`, 8 de 8; Node-RED real + PLC simulado lento): lote de 8 chaves com 4 s de escrita: fluxo antigo 504 aos 2000 ms, fluxo novo confirma (200) em ~4,1 s e liga todas; PLC ainda mais lento (12 s): 504 "em 6000 ms" (não o 503 do watchdog) e quarentena; a rota de uma chave não mudou (3 s de atraso ainda dá 504 em 2000 ms); a variável manda na janela (1500 => 504 em 1500 ms).
- **Telemetria Modbus/TCP (DSE):** NÃO foi mexida. Nos logs de 30/11 não há lentidão de leitura do DSE (o `GET /api/gerador` 503 era o DSE sem conexão no Demo + PLC). Se na bancada a leitura do DSE também mostrar atraso, o ajuste é um passo à parte, com o log em mãos.
- **Custo:** um lote que realmente não foi aplicado só é avisado depois de até 6 s (antes 2 s), e a tela mostra as chaves "em envio" nesse tempo. Se na bancada 6 s ainda for pouco ou demais, mude `CONF_JANELA_LOTE_MS` na aba (nunca acima de ~7 s por causa do watchdog de 8 s).
