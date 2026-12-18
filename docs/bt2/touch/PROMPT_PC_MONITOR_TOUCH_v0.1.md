# TOTEM MODE (PC Monitor Touch) — pedido e prompt da nova sessão — v0.1 (14/12/2026)

> **IP do PC touch: NÃO está neste arquivo (regra do projeto).** O Reginaldo informa na sessão; vai para variável de ambiente do PM2/arquivo local (`BT2_ORIGENS_OK`, modelo em `nodered/config/pc-bt2.env.example`), nunca para o Git.
> Antes: ler `CLAUDE.md` e `docs/bt2/passagem/PASSAGEM_SESSAO_2026-12-14_v0.1.md`. Já existe um plano de 11/12 (`docs/bt2/migracao/PLANO_ESTACAO_TOUCH_BC56_BC400_v0.1.md`, só plano, aguardando OK) — **partir dele**.

## Prompt (copiar para a sessão nova)
```
Você vai atuar no projeto Banco Cargas (CLP Siemens S7-1500 + camada web HTML e JSON), repositório bt-gerador. Leia CLAUDE.md e docs/bt2/passagem/PASSAGEM_SESSAO_2026-12-14_v0.1.md.
Trabalhe em ETAPAS INCREMENTAIS, sem gerar tudo de uma vez; peça confirmação entre as entregas. Respostas curtas, em português. PLC e Node-RED ficam como estão (só HTML novo nesta fase; qualquer mudança neles = versão nova, plano, backup e OK).

OBJETIVO: nova tela dedicada ao PC Monitor Touch (HTML novo + JSON novo de configuração/mapeamento de tags), no mesmo S7-1500 (1515) já existente, sem quebrar nem misturar o HTML principal. O IP do PC touch é parâmetro (variável), nunca no Git.

ESCOPO reaproveitado: só o bloco funcional do banco de cargas (BC56 e BC400). Sem Patamar, sem registro de ensaio, sem gráfico, sem DEV, sem simulador.
REGRA: todo comando ao PLC só vale como ativo/confirmado quando o RETORNO (feedback) do PLC confirmar.

LAYOUT
1. Coluna esquerda (mais estreita, de cima para baixo): cronômetro (do projeto atual); barra de identificação da carga + área de ensaios (do projeto atual); NOVO card "Solicitação de tensão": 3 botões (220/380/440 V) que solicitam ao PLC, mostrando a tensão efetivamente selecionada/confirmada pelo retorno (sem pedido: cinza; pedido e ainda sem troca: pisca; confirmada: verde).
2. Área principal (ampliada para toque): chaves liga/desliga das resistências em layout grande; indicadores "Seletora em Automático" e "Liga Comando"; chip/botão "Chaves" mantendo habilita/desabilita.

ETAPA 1 (agora): analisar a estrutura atual (dashboard/src, nodered/flows/bt2/chaves-56|400-api-v3.19, tags do 1515 que o Reginaldo enviar), mapear o que reaproveitar e o que descartar, e propor o ESQUELETO do novo JSON + PLANO DE ETAPAS. Sem código final ainda.
Etapas seguintes (uma por vez): estrutura base + JSON → coluna esquerda/tensões → grid touch de chaves e estados → testes de comunicação/intertravamento.
Aguarde o Reginaldo colar trechos do HTML, JSON e tags.
```


## Decisões do Reginaldo (14/12/2026) — valem para a sessão nova
1. **Tensão:** usar a rota que já existe (`POST /api/chaves/{56|400}/tensao`, escreve `TensaoSel` no DB3002/3102). **Sem sinais novos, sem mudar PLC nem Node-RED.** Consequência a deixar clara na tela e no relatório: o retorno é a **releitura** de `tensaoSel` no GET; não existe sinal "tensão realmente trocada" vindo do banco (isso só nasce com `tensaoAtual`, mudança de PLC, fora desta fase).
2. **Separado e independente:** o HTML roda em **outro PC** (o touch) e o quiosque funciona **em paralelo e sem depender** do PC BT2 para abrir a tela. Tudo do touch fica separado (HTML próprio, JSON próprio, nada compartilhado em runtime com o medidor principal).

### O que isso muda (a decidir na Etapa 1 — nada foi alterado)
Hoje o Node-RED do PC BT2 só aceita comando (POST) quando o `Origin`/`Referer` é o mesmo host da página ou está em `BT2_ORIGENS_OK` (variável da aba); e **não envia cabeçalhos CORS**. Logo, uma página servida pelo PC touch **não consegue** chamar o Node-RED do PC BT2 diretamente. Três caminhos:
| Caminho | Como | Mexe em produção? |
|---|---|---|
| **A (recomendado)** | PC touch roda um servidor local mínimo (estático + proxy `/api/*` para o PC BT2, reescrevendo `Origin`/`Host` para o do PC BT2). O navegador só fala com o próprio touch | **Não**: só o PC touch muda. O IP do PC BT2 fica em arquivo de ambiente local do touch, fora do Git |
| B | Habilitar CORS no Node-RED do PC BT2 + pôr a origem do touch em `BT2_ORIGENS_OK` | **Sim** (settings/aba do PC de produção): backup + OK explícito |
| C | Quiosque abre direto a página servida pelo PC BT2 (plano de 11/12) | Não, mas **não é independente** (some se o PC BT2 cair) |
**Decidido (14/12): caminho A.** O Reginaldo vai instalar **Node.js** no PC touch (ao menos para testar e validar); o servidor local do totem é um script Node.js simples (sem pacotes extras se possível). A comunicação é pelos fluxos `chaves-56/400-api-v3.19` e pelos DB3000 e DB3100 que já existem.

## Mapa preliminar (feito nesta sessão, só leitura — a conferir na Etapa 1)
| Peça | Onde está hoje | Reaproveitar? |
|---|---|---|
| Cronômetro | `dashboard/src/js/principal/01_ensaio_etapas_e_cronometro.js`; CSS `02_estrutura_gerador_cronometro.css` | sim (módulo) |
| Barra de identificação da carga / área de ensaios | `03_dados_do_ensaio_e_etapas.js`, `25_dados_do_ensaio_e_resultado.js` | sim, parcial (só a barra) |
| Card Banco de cargas / chaves | `11_bancos_e_chaves_modelo.js`, `13_desenho_bancos_e_gerador.js`, `31_chaves_e_bancos_painel.js` | sim, com grid touch novo |
| Habilitar/desabilitar chaves (chip "Chaves") | `31_chaves_e_bancos_painel.js` (dlgChHD) | sim |
| Seletora Auto / Ligar banco | campos `LigarBanco`, `seletoraAuto` das rotas `GET /api/chaves/{56\|400}` | sim (só leitura de Seletora) |
| Servidor/URL | `20_servidor_e_url.js` | sim (origem parametrizada) |
| Patamar, Conferência, registro, gráfico, DEV, robô, demo, SAP/OCR | módulos 02, 04, 06, 08, 12, 22, 24, 26, 30, 32–42 | **não** |

**Já existe rota de tensão:** `POST /api/chaves/{56|400}/tensao {tensao:220|380|440}` escreve `TensaoSel` (1/2/3) no DB3002/3102 ("Setup por tensão", chaveamento de calibração) e o GET devolve `tensaoSel`. O plano de 11/12 propõe **sinais novos** `tensaoSolic`/`tensaoAtual` (DBs v0.4 + FC de simulação + rota nova) — **isso é mudança de PLC e Node-RED**: decidir na Etapa 1 se o card usa a rota existente (só HTML, sem retorno real) ou os sinais novos (versão nova, backup, OK).

## Perguntas para a Etapa 1
1. ~~Tensão: rota existente ou sinais novos?~~ **Decidido: rota existente.**
2. Qual tag é o retorno da tensão efetivamente selecionada (hoje não existe; no plano é `tensaoAtual` lida do banco)?
3. ~~Caminho A, B ou C?~~ **Decidido: A.** As duas estações (PC BT2 e touch) comandando o mesmo banco: vale "último comando" (risco aceito no plano de 11/12) ou o touch só opera com o PC BT2 sem ensaio?
4. O touch fica só BC56/BC400 ou também BC550/BC595?
5. "Liga Comando" = `LigarBanco` (cbBanco.ligar) ou outro sinal?
