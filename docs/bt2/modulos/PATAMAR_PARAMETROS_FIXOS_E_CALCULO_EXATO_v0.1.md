# Patamar: parâmetros fixos, cálculo exato e roteiros de tempo — v0.1 (10/12/2026)

Pedido do Reginaldo (10/12/2026): o Patamar tem que funcionar hoje com gerador de verdade; a área de parâmetros do card não é mais alterável à mão; as contas dos degraus não podem errar; o registro de tempos ganha vários testes (grupos, tempos, sequências); as soluções entram nos FB.

## O que mudou
| Item | Arquivo | O que é |
|---|---|---|
| Medidor 1.10.249 | `dashboard/ferramentas/medidor_gerador_v1.10.249.html` (fonte em `dashboard/src`) | Card **Parâmetros do Patamar** somente leitura (Segurança, Entrada das chaves, Sub-degraus). Nada vem nem vai para o navegador: limite 110 %, excesso 2,5 pts, degrau teórico 30 %, pausa 5 s, DSE 5 s, grupo 3, 1000 ms entre grupos, janela 1 s, passos 5 / 10 / 3 e 4 pts, sobreposição 5 pts. Só o combustível continua sendo escolha do operador. |
| Cálculo exato | `dashboard/modulos-fonte/rodizio_chaves_v0.7.js` | `alvoKw(kw100, pct)` e `subDegraus(de, ate, passos)` em inteiros (milésimos de kW, centésimos de ponto %). Substituem as contas em decimal que ficavam dentro do medidor. O resto do módulo é igual à v0.6. |
| Registro de tempos v0.12 | `dashboard/ferramentas/registro_tempos_chaves_v0.12.html` (gerado por `scripts/pacote/gerar_registro_tempos_v0.12.py`) | Novo teste **Roteiros**: grupo (1, 2, 3, 5, 8) × sequência (crescente, decrescente, alternada, embaralhada com semente fixa, maior kW primeiro) × pausa (200 e 1000 ms), sobe ligando e desce desligando em ordem inversa. Resumo, relatório, CSV e JSON separam por roteiro. |
| FB108 v0.4 (rascunho) | `plc/bt2/patamar_plc_v0.4/` | Contas de kW em inteiros (DInt, milésimos); grupo/espaço/confirmação/histerese viram constantes (3, 1000, 3000, 2000) e o valor escrito no pedido é ignorado. Mesmos offsets do UDT. |

## O que foi achado
- O motor de sugestão (`sugere`) já estava correto: 135 potências do catálogo × 30/50/100/107 % = 540 casos, todos iguais a uma conta exata em inteiros (menor erro possível, nunca acima do alvo). Isso virou teste permanente (`tests/fb/degraus_exatos.test.js`).
- **Risco real no SCL v0.3 do FB108:** somas e limites de kW eram em REAL de 32 bits sem tolerância. Em REAL32, 7 × 0,1 kW passa de 0,7 e bloquearia a 7ª chave. O modelo em JavaScript escondia isso (+1e-9). Com as chaves atuais (múltiplos de 0,5 kW) não aparecia; com kW real do Setup (ex.: 4,1) apareceria. Corrigido na v0.4.
- A potência a 100 % vem do catálogo (`kW_xml` do .dse ou da Tabela 60 Hz). O próprio catálogo marca alertas (ex.: "kW/kVA=1.00 fora de 0,7–0,9"). **A conta está exata, mas só vale se o kW a 100 % do modelo escolhido estiver certo.** Conferir o kW a 100 % na tela antes de aplicar.

## Provado e não provado
- **Provado (simulado):** contas e sub-degraus (`tests/fb/degraus_exatos.test.js`, 5), card fixo e localStorage ignorado (`tests/e2e/patamar_parametros_fixos.js`), Patamar em grupos/lote com Node-RED real e PLC simulado (`zz_patamar_grupos_html`, `zz_patamar_lote_html`), roteiros do registro (`tests/e2e/registro_tempos_chaves.js` R18, R19), modelo do FB108 v0.4 (`tests/fb/patamar_plc_v04.test.js`, 6, e os 11 cenários A1 a A11).
- **Não provado (depende de bancada):** SCL do FB108 v0.4 (não compilado no TIA, não rodou no 1515); qualquer comportamento com gerador real.
- **Fora desta entrega:** o fluxo `patamar-plc-api` v0.2 e o painel "Patamar no PLC" (escondido) continuam como estavam; com o FB v0.4 os campos grupo/espaço/confirmação/histerese do pedido viram só eco. O Patamar Guiado (Node-RED) é o caminho que roda hoje. O escalonador de sub-degraus continua no medidor (não foi para o PLC).
