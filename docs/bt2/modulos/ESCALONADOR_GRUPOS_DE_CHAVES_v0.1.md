# Escalonador: entrada em grupos de 2 a 3 chaves (medidor 1.10.234) · 01/12/2026

Pedido do Reginaldo: "no Patamar não precisa entrar chave a chave; pode entrar de 2 a 3 chaves por vez, respeitando o tempo entre os agrupados". Substitui o campo "Espaço entre chaves" da 1.10.232/233.

## O que mudou (231 -> 232 -> 233 -> 234)
| | 231 | 232 | 233 | **234** |
|---|---|---|---|---|
| Como as chaves de um passo entram | todas juntas (rajada) | uma por vez, 500 ms | todas num POST `/lote` por banco | **em grupos de até 3 por banco, pausa de 1000 ms entre grupos** |
| Comando ao Node-RED | 1 POST por chave | 1 POST por chave | 1 POST por banco | **1 POST `/lote` por grupo** (sem a rota: cliques, no máximo 2 por grupo) |
| Pausa entre grupos | — | entre chaves (500 ms) | — | **depois que o PLC confirmou o grupo anterior** + 1000 ms |
| Campos (Detalhes do Patamar) | — | Espaço entre chaves | + Comando em lote | **Chaves por grupo (3)** e **Tempo entre grupos (1000 ms)** + Comando em lote |

Como o 100 % do teste de 30/11 ficaria: um passo de 9 chaves no BC56 sai em 3 grupos de 3, cada um ~1,6 s depois do anterior (0,6 s do PLC + 1,0 s de pausa), em vez de 9 comandos em fila.

## Regras
- Os **dois bancos andam em paralelo**; dentro de um banco os grupos andam **em fila, inclusive de um passo para o seguinte** (um passo só começa quando o anterior do mesmo banco terminou).
- **Com `/lote`** (fluxos chaves-56 >= v3.13 / chaves-400 >= v3.12): cada grupo é um comando só, tudo ou nada, desliga primeiro e liga depois. Se o lote falhar, a tela reverte as chaves do grupo.
- **Sem `/lote`** (fluxo antigo do PC, v3.7/v3.6) ou se uma guarda do clique falhar: o grupo vai por cliques, **no máximo 2 juntos** (a fila do fluxo antigo leva ~0,6 s por comando e a janela é de 2 s; 3 juntos ficam no limite), e o Patamar espera as chaves saírem do "em envio" antes de seguir.
- **Abrir TODAS / novo Aplicar** cancelam os grupos que faltam (um contador de geração invalida as cadeias antigas).
- A **duração estimada do plano** soma, por passo, `(grupos - 1) x (pausa + ~0,7 s)` (lote) ou `+ ~1,5 s` (clique); o cronômetro da etapa e o FB mãe esperam esse tempo.
- Já existia, e continua, o corte em **degraus** do plano (`Degrau máx. (kW)` e `pausa`, e os sub-degraus): isso decide **quais chaves** entram em cada passo. Os grupos decidem **como** as chaves de um mesmo passo entram. Passo pequeno (<= 3 chaves) = 1 grupo, como antes.
- `Chaves por grupo` aceita de 1 a 8 (1 = chave a chave). 3 e 1000 ms são **ASSUMIDOS**: confirmar na bancada.

## Provado
- **e2e em Demo local** (`tests/e2e/escalonador_grupos_de_chaves.js`, 7 de 7): padrão 3 por grupo = as 3 chaves do passo juntas; 2 por grupo e 700 ms = 2 juntas, pausa >= 650 ms, 1; 1 por grupo = cada intervalo >= 650 ms.
- **Integração com Node-RED real + PLC simulado** (`tests/integracao/fase4/zz_patamar_grupos_html.test.js`, 2 de 2, fluxo chaves-56 v3.14): o Aplicar de um passo de 9 chaves faz 3 POST `/lote` de 3 chaves (nenhum `/ligar`), saindo em 0, 1603 e 3205 ms; todas as 9 chaves chegam ao PLC; com "Chaves por grupo" = 2 saem 5 grupos (2,2,2,2,1).
- Regressão: build modular, `f10`/`f11`, `zz_patamar_lote_html` (lote e plano B para 404), `demo_x_real_setup`, `p_ciclo_demo_gravar`, `g_janelas_fecha_move` passam (só o TODO DR-1 antigo). O e2e do tracejado do Patamar passou em 8 de 9 execuções (1 falha isolada, sem identificar qual verificação, não reproduzida em 8 seguidas; a 233 passou em 2 de 2).

## NÃO provado
- PLC e ET200 **reais**; o tempo de 1000 ms e o tamanho 3 só a bancada confirma (efeito do degrau de carga no gerador, e se o ET200 aguenta 3 chaves por vez).
- O Patamar **com ensaio em andamento e sub-degraus** em modo Node-RED real não foi rodado em teste automático (o teste real usou um passo só; os sub-degraus foram cobertos só em Demo local).
- A janela de 6 s do lote exige os fluxos v3.14/v3.13 (ver `ESCALONADOR_COMANDO_EM_LOTE_v0.1.md`); com v3.13/v3.12 vale a de 2 s.
- Continua aberto, sem OK: nova tentativa após 504 (BK-PLC-04) e rearme do FB mãe em FALHA (BK-FBV-01).

## Atualizar a bancada
Igual ao da 233 (backup, fluxos BC56 v3.14 e BC400 v3.13, `.html` novo em `.node-red/public/html`, OK do Reginaldo, carga DESACOPLADA). Só o `.html` muda em relação à 233.
