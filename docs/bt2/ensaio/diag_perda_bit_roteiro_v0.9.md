# Diagnóstico da perda de ~7 % do 1º envio de um bit — roteiro v0.9 (03/12/2026)

**Onde roda:** no PC BT2 (a bancada), com o 1515 e o ET200 reais, **gerador virtual**, banco **sem uso** (sem ensaio) e carga de potência **DESACOPLADA**. (v0.1 dizia "não usar no PC de produção": estava errado; a bancada é o PC BT2.)
O que eu **não** faço é alterar o PC, o PLC ou o DSE a partir desta sessão: quem importa e roda é o Reginaldo, com backup e OK dele.

## O que se quer descobrir
O Node-RED escreve 1 bit; em ~7 % das vezes (o FB107 cita ~14 %: **nenhum dos dois foi medido por bit**) o bit não fica. A reescrita (800 ms) resolve, mas a causa é desconhecida. A rodada mede a taxa **por escrita**.

## Hipóteses e o que as separa
| H | Hipótese | Rodada que decide | Sinal |
|---|---|---|---|
| H1 | O programa do 1515 sobrescreve o bit | `scratch-unica` x `real-unica` | scratch ≈ 0 % e real > 0 % → H1. Iguais → H1 descartada |
| H2 | Leitura antiga: o bit chegou, o `s7 in` mostrou o valor velho | qualquer | `perdida = 0` e `ok_tarde` alto → é atraso, não perda |
| H3 | Colisão de pedidos na mesma conexão S7 | `scratch-unica` x `scratch-separada` | unica > 0 % e separada ≈ 0 % → H3 |
| H4 | Bits do mesmo byte (ler-modificar-escrever) | `mesmobyte` x `bytesdif` (rodadas 2 e 3) | perda maior no mesmo byte → H4 |

Classes do CSV: `ok_1a`, `ok_tarde`, `perdida`, `voltou`, `erro_escrita`, `sem_leitura`.

## Sessão das 15h (≈ 1 h): ordem e o que fazer
**Antes (10 min):**
1. Backup do Node-RED (exportar tudo) e do projeto TIA.
2. Importar no 1515 o `db3999_diagBit_v0.1.db` (acesso otimizado **desligado**, PUT/GET ligado; **nenhum OB chama**). O número 3999 é provisório; se a planilha disser outro, avisar e eu gero de novo (`--db-scratch`). **Sem este DB, as 3 primeiras rodadas (scratch) não funcionam**; se não puder mexer no PLC hoje, rode só `-So real-unica,real-separada`.
3. Extrair o zip em `C:\bt2_pacote\` e abrir o PowerShell em `C:\bt2_pacote\entrega_implantacao_bt2\07_diagnostico\diag_perda_bit`.

**Rodar (≈ 40 min) — pela PÁGINA (v0.6: UM arquivo só):**
1. Node-RED → Menu → Importar → `diag-perda-bit-todas-v0.9.json` → Deploy. Ele traz as 4 abas; **só a 1ª (scratch, unica) vem ativa**, as outras vêm **desativadas** (aba desativada não lê o PLC, então não atrapalha a medida).
2. No navegador do PC BT2: `http://localhost:1880/api/diag/perda-bit/scratch-unica/pagina` (troque o endereço se o seu Node-RED não é `localhost:1880`).
3. A página tem um **trace ao vivo** (como o Trace do TIA): comando do Node-RED (azul), leituras do PLC (verde, um ponto por leitura), faixa de espera e **X vermelho** quando a escrita se perdeu; contadores, p50/p95 e histograma. Em "Resultados", **▶ ver trace** repete qualquer rodada guardada.
4. Preencha o contexto (OB1, TIA online, ligação PC→1515), **marque "Modo automático"**, marque as 4 confirmações (carga desacoplada, seletora Auto e banco ligado, chaves 1–8 habilitadas, ninguém comandando as chaves) e clique **Iniciar rodadas**.
5. **Modo automático (v0.9):** ao terminar cada aba, a página **desativa a aba e ativa a próxima sozinha** (pela API de administração do Node-RED; só mexe nas 4 abas `Diag perda de bit`, nunca nas de produção), troca para a página da próxima e **inicia sozinha**, até a última (`scratch, unica` → `scratch, separada` → `real, unica` → `real, separada`). Você só acompanha. **Parar** interrompe a corrente.
   *Se o Node-RED do PC BT2 tiver login (adminAuth) ou a administração em outra raiz*, a página avisa "Não consegui trocar sozinho" e mostra o passo manual (duplo clique na aba → Desativada → Concluído; ativar a próxima; Deploy; abrir a página dela).
6. No fim clique **Baixar arquivo para me mandar (.json)**: reúne **todas** as rodadas (use sempre o mesmo navegador). Mande esse `.json`. Depois, se quiser, apague as abas de diagnóstico.
A aba `scratch-unica` faz 3 rodadas seguidas (1 bit, mesmo byte, bytes diferentes); as outras fazem 1 rodada cada. O PowerShell (`rodar_diag_perda_bit_v0.2.ps1`) continua no pacote como alternativa, mas não é preciso.

**Cuidados:** o `s7 in` de cada aba lê o PLC o tempo todo → só a aba da rodada importada; não deixe medidor ou outro teste comandando chaves durante a rodada; a variante `separada` abre 1 conexão S7 a mais (anote se o 1515 recusar). Terminou, apague a aba.

## Se sobrar tempo (opcional, só com seu OK)
- **Teste maior de movimentação de chaves** com os fluxos v3.19: no medidor, rodar a Validação do Teste de acionamento (120 passos) 2 a 3 vezes seguidas e exportar o JSON e os CSV dos DBs como já faz. Dá mais amostra de reescrita real (quantas das chaves precisaram de reescrita) e mostra se a taxa muda com o tempo.
- **FB107 compilado** (`plc/bt2/diagnostico_cb_v0.1/fb107_diagCb_v0.4.scl`, ainda **não compilado no TIA**): importar, criar instância e as duas chamadas no OB1 (arquivo `chamadas_diagCb_v0.3.scl`). É mudança no PLC: backup e OK. Com ele, rodando a Validação, o PLC conta as subidas que viu: 1 subida para uma escrita reescrita = a 1ª não chegou; subida + queda interna = o programa derrubou. Só vê o que dura ≥ 1 ciclo do OB1.

## O que eu faço depois (segunda-feira)
Com o zip: `analisa_perda_bit_v0.1.py` (já no pacote) cruza taxa com intervalo de confiança, por bit/byte/alvo, rajada, fase do ciclo e dá a leitura da matriz acima; eu comparo com o log de reescritas dos fluxos e com os DBs.

## Limites honestos
- Instrumento provado só no PLC simulado (`zz_diag_perda_bit.test.js`, 7/7). **Não prova a causa no PLC real**; a rodada é que prova.
- Relógio é o do PC; a "fase do ciclo" é só indicativa.
- Com ~120 escritas por rodada: 7 % verdadeiro aparece entre ~3 e ~13 %; **zero perdas só permite dizer "abaixo de ~3 %"**. Duas rodadas só diferem de forma clara se a diferença for grande (ex.: 0 % x 7 %). Se der parecido, repetimos com mais escritas.
- Só o BC56 (DB3000) na parte `real`; os outros bancos têm outro DB.

## Novidades da v0.9
- Tela compacta: todos os cards cabem na tela (testado em 1590x810); trace usa a altura que sobra.
- Abas `real`: alem do bit CbLigarN (DB3000 bytes 0-1), a rodada le o retorno do contator `Ligada` (bytes 2-3) e mede o tempo ate ele acompanhar o comando (coluna `sbMs` do CSV, card "contator confirmou", linha laranja no trace). Pre-requisito: banco ligado, seletora em Auto, chaves 1 a 8 habilitadas.
- `scratch` = rascunho: DB3999 isolado, sem logica do PLC; serve para medir so a comunicacao.
- Provado so no PLC simulado; o comportamento real do contator depende da bancada.

## Novidades da v0.9
- Histograma da pagina redesenhado: barras em caixa propria, numero acima do rotulo e legenda explicando (antes o texto ficava por cima das barras).
- Nenhuma mudanca de logica: os dados e o `.json` baixado sao os mesmos da v0.8.
- Se o modo automatico der 404 ao trocar de aba, o Node-RED trocou o id na importacao: use o passo manual (aba > Desativada > Deploy).
