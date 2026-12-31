# TOTEM MODE — Etapa 1: análise, esqueleto do JSON e plano — v0.1 (14/12/2026)

**Estado: SÓ ANÁLISE E PLANO. Nada foi alterado em PLC, Node-RED, PC BT2 nem em `dashboard/src`.** Aguarda OK do Reginaldo para a Etapa 2.
Lido: `CLAUDE.md`, passagem de 14/12, pedido do touch, plano de 11/12, contrato HTTP das chaves, fluxos `chaves-56-api-v3.19` e `chaves-400-api-v3.19`, módulos 01, 03, 11, 13, 20, 25, 31.

## 1. O que a leitura confirmou

| # | Achado | Efeito no totem |
|---|---|---|
| 1 | **Guarda D3** (nó `chv56_in_hab_d3`): todo POST exige `Origin` (ou `Referer`) com o mesmo host do cabeçalho `Host`, ou item de `BT2_ORIGENS_OK`, **e** `Content-Type: application/json`. GET não tem guarda. Sem CORS. | Caminho A funciona: o proxy reescreve `Host` e `Origin` para os do PC BT2 e mantém o JSON. **`BT2_ORIGENS_OK` fica sem uso** (nada muda no PC BT2). |
| 2 | O proxy, por desenho, contorna a proteção D3 (ela existe para barrar página de terceiros). | Compensação no servidor do totem: **só escuta em `127.0.0.1`** e só repassa **lista fechada de rotas** (item 8). |
| 3 | Rota de tensão existe nos dois fluxos: `POST /api/chaves/{56\|400}/tensao {tensao:0\|220\|380\|440}` → escreve `TensaoSel` (INT) em **DB3002 (BC56) / DB3102 (BC400)**, offset 1356, e confere a releitura. Erros: 400 valor inválido, **409 se há chave selecionada no Setup**, 503 leitura velha, **504 `incerto`** se a releitura não bate. | É o único comando de tensão. Sem sinal novo. |
| 4 | **Retorno da tensão** = campo `tensaoSel` do `GET /api/chaves/{banco}` (0 = nada, 1/2/3 = 220/380/440; `null` = DB3002/3102 sem leitura). É a **releitura do que o PLC guardou**, não prova de que o contator físico trocou. | Verde = "o PLC confirma que recebeu e guardou". Texto na tela e no relatório deixa isso claro. |
| 5 | **BC400 só atende 220 e 380 V** (`tensoes:[220,380]` em `11_bancos_e_chaves_modelo.js`). O fluxo do BC400 **aceita** 440 mesmo assim. | O totem deve **bloquear o 440 no BC400** (a tela, não o fluxo). Pergunta 2. |
| 6 | `tensAuto()` (módulo 31) grava a tensão sozinho, a cada 2 s, a partir dos Dados do ensaio — **só enquanto a janela Setup do PC BT2 está aberta**. | Se o Setup estiver aberto no PC BT2, ele pode sobrescrever o pedido do touch. Risco já coberto pelo "último comando vale" (plano de 11/12); o totem avisa quando o `tensaoSel` mudar sem pedido dele. |
| 7 | Vigia "HTML sumiu" (`WD_HTML_S`, 30 s): qualquer GET/POST conta como "tela viva". | O totem faz polling de 1 s, então **conta como tela viva**: com o totem aberto, o vigia não derruba o banco se o medidor do PC BT2 for fechado. Ao fechar o totem, o vigia volta a valer. Anotar no relatório. |
| 8 | Rotas que o totem precisa (todas existem na v3.19): `GET /api/chaves/{b}`, `POST …/ligar`, `POST …/lote`, `POST …/banco`, `POST …/habilitar`, `POST …/tensao`. **Não precisa:** `selecionar`, `salvar`, `usarKwReal`, `limpar`, `/api/patamar/*`, `/api/logs/*`, `/api/ensaio/*`, `/api/gerador`. | Lista fechada no proxy; o resto responde 403 local. |
| 9 | Intertravamentos do PLC/fluxo que o totem herda sem copiar: banco desligado (409), seletora Manual/`ComEt200Ok` falso (409), chave desabilitada (400), contator colado, eco/`HabResp` não confirmado, Setup em andamento, Patamar no PLC (409). | A tela só **mostra** o motivo devolvido pelo fluxo (`erro`/`codigo`); a regra continua no PLC/Node-RED. |
| 10 | O pedido cita `nodered/config/pc-bt2.env.example`; o arquivo real está em **`config/pc-bt2.env.example`** (raiz). | O modelo novo do totem vai em `config/totem.env.example` (sem IP). |

## 2. Mapa de reaproveitamento (confirmado)

| Peça | Fonte | Decisão |
|---|---|---|
| Cronômetro | `01_ensaio_etapas_e_cronometro.js` (`T`, `passo`, `desenha`, `iniciaCron`) + CSS `02_…` | **Reaproveitar a lógica e o visual**. Mas o estado é local do navegador: no touch o cronômetro **é do touch** (não enxerga o ensaio do PC BT2). Pergunta 4. |
| Barra de identificação da carga / área de ensaios | `03_dados_do_ensaio_e_etapas.js`, `25_dados_do_ensaio_e_resultado.js` | **Só a barra** (identificação). Sem etapas, sem PDF, sem resultado, sem registro. |
| Cadastro dos bancos (kW por chave, tensões) | `11_bancos_e_chaves_modelo.js` | **Copiar os dados** (BC56 e BC400) para o JSON do totem; não importar o módulo (arrasta BC59,5, BC550, Demo, Patamar). |
| Desenho do card de chaves | `13_desenho_bancos_e_gerador.js` | **Só o conceito**; o grid touch é novo. |
| Painel de chaves, polling, `chFetch`, timeouts, habilitar | `31_chaves_e_bancos_painel.js` (827 linhas, misturado com Setup, Patamar, DEV) | **Reescrever pequeno**, copiando as regras (timeout GET 6 s / POST 10 s, bloqueio com leitura > 2,5 s, ErroCh). Não importar o módulo. |
| URL do servidor | `20_servidor_e_url.js` | **Não**: no totem a base é sempre a própria origem (`/api/...` → proxy local). |
| Patamar, Conferência, registro, gráfico, DEV, robô, demo, simulador, SAP/OCR | demais módulos | **Fora**. |

Regra de runtime: **nada compartilhado com o medidor principal** (HTML próprio, JSON próprio). `dashboard/src` não é editado.

## 3. Esqueleto do JSON do totem (proposta)

Arquivo: `totem/public/totem.config.json` (sem IP, sem senha). O que varia por máquina vem de variável de ambiente (item 4).

```jsonc
{
  "versao": "0.1",
  "bancos": [                                   // só BC56 e BC400
    { "id": "56",  "nome": "BC 56 kW",  "rota": "56",
      "chavesKw": [5,5,5,5,5,4,4,4,4,4,4,4,3], "tensoes": [220,380,440],
      "dbComando": 3000, "dbTensao": 3002 },
    { "id": "400", "nome": "BC 400 kW", "rota": "400",
      "chavesKw": [5,5,10,10,10,10,50,50,50,50,50,50,50], "tensoes": [220,380],
      "dbComando": 3100, "dbTensao": 3102 }
  ],
  "tags": {                                     // campo do GET -> uso na tela (rastreio PLC <-> tela)
    "ligada[n]":        { "db": "DBx000 X2.n",   "uso": "retorno da chave (verde só se o PLC confirma)" },
    "cbLigar[n]":       { "db": "DBx000 X0.n",   "uso": "comando enviado (aguardando retorno)" },
    "habilitada[n]":    { "db": "DBx000 X4.n",   "uso": "chip/botão Chaves (habilita/desabilita)" },
    "habResp[n]":       { "db": "DBx000 X464.n", "uso": "PLC do banco confirmou a habilitação" },
    "falhaRetorno[n]":  { "db": "DBx000 X466.n", "uso": "alerta na chave" },
    "contatorColado[n]":{ "db": "DBx000 X468.n", "uso": "alerta na chave" },
    "bancoLigado":      { "db": "DBx000 X460.0", "uso": "indicador 'Liga Comando' (a confirmar, pergunta 1)" },
    "seletora":         { "db": "DBx000 X462.0/.1", "uso": "indicador 'Seletora em Automático' (auto|manual|null)" },
    "comEt200Ok":       { "db": "DBx000 X462.1", "uso": "bloqueia comando se falso" },
    "respEcoOk":        { "db": "DBx000 X470.0", "uso": "bloqueia ligar se falso" },
    "chaveSel":         { "db": "DBx000 INT456", "uso": "só leitura: avisa 'Setup em andamento no PC BT2'" },
    "tensaoSel":        { "db": "DBx002 INT1356","uso": "RETORNO da tensão: 0 cinza · 1/2/3 = 220/380/440 verde" }
  },
  "rotas": {
    "ler":      { "m": "GET",  "p": "/api/chaves/{rota}" },
    "ligar":    { "m": "POST", "p": "/api/chaves/{rota}/ligar",   "corpo": { "indice": "1..13", "ligar": "bool" } },
    "lote":     { "m": "POST", "p": "/api/chaves/{rota}/lote",    "corpo": { "ligar": "[idx]", "desligar": "[idx]" } },
    "banco":    { "m": "POST", "p": "/api/chaves/{rota}/banco",   "corpo": { "ligar": "bool" } },
    "habilitar":{ "m": "POST", "p": "/api/chaves/{rota}/habilitar","corpo": { "indice": "1..13", "habilitada": "bool" } },
    "tensao":   { "m": "POST", "p": "/api/chaves/{rota}/tensao",  "corpo": { "tensao": "220|380|440" } }
  },
  "parametros": {                               // todos ajustáveis, nenhum fixo no código
    "pollMs": 1000, "leituraVelhaMs": 2500,
    "timeoutGetMs": 6000, "timeoutPostMs": 10000,
    "tensaoPiscaMaxMs": 8000,                   // pedido sem confirmação além disso vira aviso (não verde)
    "toqueConfirmaDesligarBanco": false
  },
  "tensaoCores": { "semPedido": "cinza", "pedidoSemTroca": "pisca", "confirmada": "verde" },
  "regras": {
    "verdeSoComRetorno": true,                  // nenhum estado ativo sem o retorno do PLC
    "bloquearComandoSemLeitura": true,
    "tensaoNaoAtendidaDesabilita": true         // ex.: 440 V no BC400
  }
}
```

Estados da tensão: **cinza** = `tensaoSel` ≠ botão e sem pedido · **pisca** = POST feito (ou 504/`incerto`) e `tensaoSel` ainda ≠ pedido, até `tensaoPiscaMaxMs` · **verde** = `tensaoSel` do GET == botão (vale também para valor que já estava no PLC ao abrir a tela) · **âmbar/erro** = 409/503/400 com o texto devolvido pelo fluxo.

## 4. O que fica fora do Git (variáveis do PC touch)

Modelo `config/totem.env.example` (a criar na Etapa 2, só com `<preencher>`):

| Variável | Para quê | Padrão |
|---|---|---|
| `BT2_ALVO` | endereço do Node-RED do PC BT2 (`http://<host>:<porta>`) — **só em arquivo local** | sem padrão |
| `TOTEM_PORTA` | porta local do totem | `8088` (a confirmar) |
| `TOTEM_BIND` | interface | `127.0.0.1` |
| `TOTEM_TIMEOUT_PROXY_MS` | espera máxima do proxy | `12000` |

## 5. Servidor Node.js do totem (Caminho A)

- `totem/servidor/totem-server.js`: só módulos nativos (`http`, `fs`, `path`), sem `npm install`.
- Serve `totem/public/` (estático, a tela abre **mesmo com o PC BT2 desligado** e mostra "PC BT2 sem resposta").
- Proxy `/api/*` → `BT2_ALVO`, reescrevendo `Host`, `Origin`, `Referer`; **lista fechada** (item 8 da seção 1); método e rota fora da lista → 403 local, nem chega ao PC BT2.
- Não grava corpo/IP em log; registra só método, rota, status e ms.
- Modo quiosque (PC touch): `msedge.exe --kiosk http://127.0.0.1:<porta> --edge-kiosk-type=fullscreen` (ou Chrome `--kiosk`); atalho em `shell:startup`; servidor iniciado pelo Agendador de Tarefas (ou PM2 se o Reginaldo preferir). Passos Windows com caminho exato vão na Etapa 2.

## 6. Plano de etapas (uma por vez, com OK entre elas)

| Etapa | Entrega | Prova |
|---|---|---|
| **2** Base | `totem/` (servidor, `totem.config.json`, `config/totem.env.example`, página mínima "sem conexão"), `.zip` + passos PowerShell para Node.js | Teste automático do proxy contra um **Node-RED falso** (Origin/Host reescritos, lista fechada, PC BT2 fora do ar). PLC simulado. |
| **3** Coluna esquerda | cronômetro, barra de identificação, card **Solicitação de tensão** (3 botões, 3 estados) | Playwright contra o fluxo v3.19 simulado: cinza → pisca → verde só com `tensaoSel`; 409/503/504; 440 bloqueado no BC400 |
| **4** Grid touch | chaves grandes liga/desliga, "Seletora em Automático", "Liga Comando", chip Chaves (habilita/desabilita), alertas por chave | Playwright: chave só "ligada" com `ligada[n]`; banco desligado / seletora Manual / leitura velha bloqueiam |
| **5** Comunicação e intertravamento | roteiro de testes + **checklist de bancada com carga de potência DESACOPLADA** + pacote final `.zip` e relatório | Suíte integrada (PLC simulado) registrada; falha vira `todo` com ID e gravidade. O que só a bancada prova fica listado como pendente. |

## 7. Limites honestos

- Tudo acima de "provado" será com **PLC simulado**. Que o contator trocou a tensão, que o proxy funciona na rede real e que o quiosque sobe no Windows do touch **dependem da bancada/TI**.
- "Tensão confirmada" = o PLC guardou o `TensaoSel`. Não existe sinal de tensão realmente trocada (só nasce com `tensaoAtual`, mudança de PLC, fora desta fase).
- Duas estações no mesmo banco: vale o último comando (risco aceito em 11/12); as travas do PLC continuam valendo.
