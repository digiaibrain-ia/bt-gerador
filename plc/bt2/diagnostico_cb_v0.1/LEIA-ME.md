# Diagnostico "quem derrubou o CbLigar?" (fb102_diagCb v0.1) — 01/12/2026

**Status: RASCUNHO. Nao foi compilado no TIA nem testado no 1515.** So a logica foi provada em modelo JavaScript (`tests/fb/diag_cb.test.js`, 6 de 6).
**Somente leitura:** o bloco nunca escreve em CbLigar, LigarBanco, Habilitada nem em sinal de comando. Nao altera o FB100 nem o FB101. Pode ser removido.

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `udt_diagCbEvento_v0.1.udt` | tipo do registro de evento |
| `fb102_diagCb_v0.1.scl` | o diagnostico (FB102) |
| `chamadas_diagCb_v0.1.scl` | as duas chamadas por banco no OB1 (BC56 e BC400) |

## O que ele responde
Na bancada ~14 % dos comandos nao "pegam" na 1a escrita (a reescrita pega). O bloco diz se o bit **chegou ao PLC e foi derrubado** (e por quem) ou **nem chegou**.

## Instalar (regra do projeto: backup antes e OK explicito do Reginaldo)
1. **Backup**: projeto TIA (arquivar) e backup online do 1515. So depois mexer.
2. TIA: *External source files* > adicionar os 2 arquivos (`.udt` primeiro, depois o `.scl`) > clicar com o botao direito > *Generate blocks from source*. Corrigir o que o compilador apontar (nao foi compilado antes).
3. Criar os DBs de instancia: `db3010i_BC56_DiagCb` e `db3110i_BC400_DiagCb` (confira se 3010 e 3110 estao livres).
4. No **OB1** (nao dentro do FC100): **A** no inicio, antes da primeira chamada do fb101; **B** na Network 6, logo depois do `fc100_cardBancoCargas_BT2` (o FB100 de cada banco esta dentro do FC100). Ordem: A -> fb101 -> FC100(fb100) -> B.
5. Carregar so o bloco/OB1 no 1515 (Download to device). Nao precisa mexer no 1200/ET200 nem no Node-RED.

## Usar no teste
1. Tabela de observacao (Watch table) online. Escreva **TRUE** em `"db3010i_BC56_DiagCb".zera` (Modify > TRUE, uma vez): o bloco limpa contadores e lista e volta a FALSE.
2. Rode o preset Rapido (carga DESACOPLADA) e, no Gerenciador de logs, clique **Marcar instante** antes.
3. Leia (por chave 1..16): `nSubidas`, `nQuedaInterna`, `nQuedaExterna`, e a `lista[0..63]` (evento mais novo = maior `n`; `hora` em UTC, igual ao log do Node-RED).

## Como interpretar (junto com o log do Node-RED: `reescritas=N` e horario UTC)
| O que o 1515 viu | Conclusao |
|---|---|
| comando reescrito e **so UMA subida** | a 1a escrita **nao chegou** ao PLC (perdida antes: Node-RED/driver/rede) |
| subida + **queda interna** (tipo 2) | o **programa do 1515** derrubou; `motivo` diz o provavel: 1 banco desligado, 2 seletora fora de Auto/sem comunicacao, 3 chave desabilitada, 4 falha de retorno/contator colado, 5 troca de chaveSel, **0 nao identificada** |
| subida + **queda externa** (tipo 3) sem comando de desligar | alguem **de fora** escreveu FALSE no meio (Node-RED/outro cliente S7) |
Cuidado: todo "desligar" do teste tambem e queda externa; compare os horarios com o log.

## Limites
- So ve o que dura pelo menos 1 ciclo do OB1 (pulso mais curto passa).
- Nao diz *quem* escreveu de fora: para isso use o Trace (`docs/bt2/migracao/TRACE_TIA_CB_LIGAR_v0.1.md`).
- A lista guarda os ultimos 64 eventos.

## Remover
Apagar as 4 chamadas do OB1, os 2 DBs de instancia, o FB102 e o UDT, e recarregar o OB1. Nada mais depende deles.

## v0.2 (02/12/2026) e como ler os valores sem perder nenhum
- **FB102 v0.2** (`fb102_diagCb_v0.2.scl`): a lista passa a guardar **so quedas internas**. Na v0.1 cada "desligar" legitimo (queda externa) entrava na lista de 64 posicoes e, numa Validacao, apagava o evento que interessa. As quedas externas continuam nos contadores. Reimportar o `.scl` (substitui o FB; atualizar a interface das instancias) e escrever TRUE em `zera` antes do teste.
- **Leitura**: o editor de DB so monitora as linhas VISIVEIS na tela; o resto sai em branco ao copiar. Use uma **tabela de observacao**: cole nela a lista de nomes de `nomes_tabela_observacao_BC56_v0.1.txt` (e `..._BC400_...`) com Ctrl+V na coluna Name, ligue o monitoramento e copie (Ctrl+C) a tabela inteira.

## v0.3 (02/12/2026) — numeracao conforme o plano (Excel v7.4)
- O FB do diagnostico passa de **FB102 para FB105** (`fb105_diagCb_v0.3.scl`, mesma logica da v0.2): FB102 e FB103 sao reservados ao BC59,5 (32 chaves).
- As instancias **ja estao certas** (base do banco + 10): `db3010i_BC56_DiagCb` e `db3110i_BC400_DiagCb`.
- No TIA, para quem ja instalou a v0.2: abra as propriedades do FB `fb102_diagCb` > Numero (manual) = 105 e renomeie para `fb105_diagCb` (as chamadas no OB1 acompanham). Ou importe o `.scl` novo.

## v0.4 (02/12/2026) — numeracao corrigida: FB107 (NAO FB105)
- O diagnostico passa a **FB107** (`fb107_diagCb_v0.4.scl`, mesma logica). Motivo: FB105 e FB106 ja sao usados pelos rascunhos `fb105_loteMascara` e `fb106_loteMascara32` (Passo 10, `plc/bt2/entrega_lote_v0.1`) e FB102/FB103 sao reservados ao BC59,5. A v0.3 (FB105) foi um erro de numeracao e esta SUBSTITUIDA.
- No TIA (quem instalou a v0.2 como FB102): propriedades do FB > Numero = **107**, nome `fb107_diagCb`. As instancias DB3010 e DB3110 seguem iguais. Fazer DEPOIS do teste da tarde.
