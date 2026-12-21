# Exportar ▾ e Gerenciador de logs: como o medidor faz (referência para o TOTEM)

Escrito em 21/12/2026 para a sessão do TOTEM. **Não reescreva estas telas.** Use o que está aqui e gere pelo script.
Só observa: nada disto comanda chave, gerador, ensaio ou PLC.

## 1. Regra do botão "Exportar ▾"
- **Um botão só**, com um menu embaixo dele. Nada de botões soltos "Imprimir", "Baixar TXT", etc.
- Itens por tela: **Texto (.txt)**, **Markdown (.md)**, **PDF (imprimir)**; JSON só onde for formato de máquina (o log).
- Cada item tem um título e uma linha pequena ("dica") explicando o que é.
- Nome do arquivo: `nome_AAAAMMDD_HHMMSS.ext`, hora local. O medidor usa `nomeArq()` (módulo `27_grandezas_motor_e_impressao.js`); o log usa `totem_logs_AAAAMMDD_HHMMSS.json|md`.
- TXT e MD levam a linha de cabeçalho com "Gerado em …" e a versão. Arquivo de texto começa com BOM (`\ufeff`) para abrir com acento no Windows.
- PDF = abre a impressão do navegador ("Salvar como PDF") com o título do documento trocado para o nome do arquivo; volta ao normal no `afterprint`.

## 2. Como o menu é feito (medidor: `dashboard/src/js/principal/35_exportar_e_logs.js`, objeto `EXPO`)
- `EXPO.menu(botao, itens)`: `itens = [{rot, dica, fn}, …]`; `'-'` vira separador.
- O menu é um `<div class="expmenu" popover="manual">` aberto com `showPopover()`: assim fica na **camada de cima** do navegador, **acima de qualquer `<dialog>` aberto com showModal()**. Um div comum com z-index alto fica atrás. Sem suporte a popover (Chrome < 114) cai num div fixo.
- Posição: embaixo do botão, preso às bordas da janela. Fecha com Esc ou clique fora. O primeiro item recebe o foco. Erro no `fn` é capturado e mostrado em mensagem, nunca derruba a tela.
- Ajudantes: `tabTxt`, `tabMd` (tabela alinhada / tabela com barras), `lerTabela(<table>)` (só as linhas visíveis), `itensTabela(titulo, base, dados, pdf)` (monta TXT+MD+PDF de uma vez).
- Para telas fora do medidor existe a versão avulsa `EXPMENU` + `PDFMIN` (PDF A4 sem biblioteca, offline), no final de `dashboard/ferramentas/gerenciador_logs_v1.10.html`.

## 3. Formato do evento (igual para todos os HTML)
```
{ sessao, n, t:'ISO', app:'totem', card, tipo, acao, res:'ok|info|aviso|falha', det:{...}|null, v:'versao da tela', modo }
```
- `sessao`+`n` identificam o evento (dedupe). `res` define a cor: ok verde, info cinza, aviso âmbar, falha vermelho.
- Canal entre telas do **mesmo navegador**: `BroadcastChannel('bt2-dev-obs')`. Mensagens: `{k:'ev', e}`, `{k:'backlog', eventos:[…]}`, `{k:'pede'}` (o gerenciador pede o histórico ao abrir).
- Cópia local: o totem guarda em `localStorage['totem.log.v1']` (`{v:1, ev:[…]}`); sobrevive a F5 e a travada. É o que o `js/03_log.js` já faz: **não mude esse formato**.

## 4. O que o gerenciador tem (e o totem herda)
- Linha do tempo com Δ entre eventos, filtros (Card, Tipo, Resultado, Buscar), **agrupar repetidos** (3 ou mais iguais viram uma linha ×N), rolar para o fim, **pausar tela**.
- **📍 Marcar instante** + seletor **Mostrar: tudo | só desde a marca**: vale para tabela, resumo e exportações; o JSON leva `filtro:{escopo, marcaEm}`. **➕ Anotação** entra na linha do tempo. **📂 Abrir JSON** traz um arquivo exportado sem duplicar. **Limpar tela**.
- **Resumo** (por resultado, tipo, Card, período, versões, falhas/avisos mais repetidos), **Legenda** das siglas, painel de **detalhe** do evento (abre/fecha, divisória arrastável).
- **Exportar ▾**: JSON (`formato:'bt2-dev-obs/1'`, é o arquivo para mandar de volta ao Claude), Markdown (resumo com repetidos agrupados) e PDF (tabela + resumo).
- Chips de estado no topo. Tooltips (`data-tip`) em tudo, que funcionam também por toque.

## 5. O que fazer no totem (decisão do Reginaldo: o log do totem fica igual ao do medidor)
1. O gerenciador do totem é **`totem/public/logs_v1.2.html`**, **gerado** por `totem/gerador/gerar_logs_totem_v1.2_v0.1.py` a partir de `dashboard/ferramentas/gerenciador_logs_v1.10.html`. Mudanças em relação ao do medidor: aba única "Totem", sem campos do Node-RED (Servidor, Zerar), lê o canal e a cópia `totem.log.v1`, legenda com os tipos do totem (toque, comando, http, travada, tarefa-longa, comunicacao, bloqueio, sessao, pulso, marca), arquivos `totem_logs_*`.
2. Abra em **outra aba do mesmo navegador** do totem: `http://127.0.0.1:8088/logs_v1.2.html` (o servidor do totem já serve `public/`). Em outro navegador só vale a cópia `totem.log.v1` se for a mesma origem.
3. O `logs.html` v1.1 que a sessão do totem fez **fica como está** (não apagar). Aponte o link/atalho para `logs_v1.2.html` e, quando o Reginaldo confirmar, tire o v1.1 do menu.
4. Qualquer ajuste novo: **mude o gerador** (versão nova, `…_v0.2.py`), não edite o HTML gerado. Se algo é do gerenciador do medidor (ex.: novo botão), a mudança vai no medidor primeiro.
5. O que o `js/03_log.js` registra (toques com tempo de reação, POST/GET, travadas, tarefas longas, erro de JS, rede, aba, "sessão anterior não fechou", pulso de 30 s) já bate com a legenda. Eventos novos: use `TOTEM.log.reg(card, tipo, acao, res, det)` e acrescente o tipo na legenda do gerador.
6. A tela do totem **não** ganha botão de log nem de exportar na área do operador: é só desenvolvedor.

## 6. Provado e não provado
- Provado: o HTML gerado abre sem erro de script, lê eventos da cópia `totem.log.v1` (8 de 8 na tabela), mostra a aba Totem e abre o menu Exportar com JSON, Markdown e PDF.
- Não provado: uso no PC touch com o Edge, recebimento pelo canal com o totem aberto ao lado, e a impressão em PDF nessa máquina.
