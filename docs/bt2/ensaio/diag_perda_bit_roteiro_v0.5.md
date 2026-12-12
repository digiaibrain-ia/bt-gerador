# Diagnóstico da perda de ~7 % do 1º envio de um bit — roteiro v0.5 (03/12/2026)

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

**Rodar (≈ 40 min) — pela PÁGINA, sem PowerShell:** (v0.3)
1. No Node-RED do PC BT2: Menu → Importar → `diag-perda-bit-scratch-unica-v0.5.json` → Deploy. **Só esta aba.**
2. No navegador do PC BT2, abra `http://localhost:1880/api/diag/perda-bit/scratch-unica/pagina` (troque o endereço se o seu Node-RED não é `localhost:1880`).
3. A página tem um **trace ao vivo** (como o Trace do TIA): em cada linha, o comando do Node-RED (azul), as leituras do PLC (verde, com um ponto por leitura), a faixa de espera até o bit aparecer, e um **X vermelho** quando a escrita se perdeu. Contadores, tempo p50/p95 e histograma atualizam sozinhos. Depois, em "Resultados", **▶ ver trace** repete qualquer rodada guardada e dá para arrastar a posição.
3b. Preencha o contexto (OB1, TIA online, ligação PC→1515, outras conexões S7), marque as confirmações se for rodada `real`, e clique **Iniciar rodadas**. A página mostra o progresso e guarda o resultado.
4. Terminou: a página diz o que fazer. **Apague a aba e dê Deploy**, importe a próxima (`scratch-separada` → `real-unica` → `real-separada`, sempre `-v0.5.json`), abra a página dela (troque o nome da variante no endereço) e repita o passo 3.
5. No fim clique **Baixar arquivo para me mandar (.json)**: ele reúne **todas** as abas já rodadas neste PC (a página guarda no navegador entre uma aba e outra — use sempre o mesmo navegador). Mande esse `.json`.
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
