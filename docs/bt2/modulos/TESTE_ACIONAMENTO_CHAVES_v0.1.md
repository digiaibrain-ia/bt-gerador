# Teste de acionamento das chaves (medidor 1.10.236) · 01/12/2026

> **RETIRADO na 1.10.246 (09/12/2026).** O botão 🧪 Teste de chaves e o módulo `41_teste_acionamento_chaves.js` saíram do medidor (código guardado em `dashboard/arquivo/41_teste_acionamento_chaves_v1.10.245.js`). A medição de tempo por etapa agora é do `registro_tempos_chaves` (notebook) com os blocos FB109/FB4/FB5. Este documento fica como histórico do diagnóstico de 01/12/2026.


Ideia do Reginaldo: um botão no Patamar, ligado às regras do **Demo + PLC**, que liga e desliga as chaves REAIS de forma individual e em grupos de 2, 3, 4, 5, muitas ou todas, para ele mandar o log e "descomplicar o problema das chaves".

## Como usar (bancada, carga de potência DESACOPLADA)
1. Botão **Demo**: marque o Demo tradicional e depois "Usar o PLC real" (modo DEMO + PLC). O botão **🧪 Teste de chaves** (cabeçalho do card Patamar) só habilita nesse modo.
2. Deixe o ensaio parado e o Patamar Guiado desligado. Em cada banco: "Ligar banco" acionado e seletora em Auto.
3. Abra a janela, escolha **bancos**, **tamanhos** (1 individual, 2, 3, 4, 5, 8 muitas, Todas), **modos** (Lote, Rajada, Um a um), repetições (2), tempo ligado (1500 ms) e pausa (3000 ms). Marque **"carga de potência DESACOPLADA"**. Iniciar teste.
4. No fim: **Exportar ▾** baixa o relatório (`.md`), os dados (`.json`) e a tabela (`.csv`). Mande o `.md` e o `.json`. Cada passo também vai para o log de desenvolvimento (card `bco.TST`), então o log de sempre também serve.

## O que ele mede em cada passo (ligar ou desligar um grupo)
| Coluna | Significa |
|---|---|
| **Cmd ms** | tempo até todas as respostas HTTP do Node-RED (200, 504...) |
| **PLC cb ms** | tempo até o 1515 mostrar o comando (`cbLigar`), lido a cada 200 ms |
| **ET200 ms** | tempo até o retorno das chaves (`ligada`) |
| **HTTP** | códigos recebidos (`200×3` = três respostas 200) |
| **Resultado** | ok ou o que faltou (comando, cb, retorno, leitura) |

Modos: **Lote** = 1 POST `/lote` por grupo; **Rajada** = 1 POST por chave, todos de uma vez (o comportamento antigo que gerava 504); **Um a um** = 1 POST por chave esperando cada resposta. O tamanho 1 (individual) roda uma vez por banco. A diferença cb x ET200 mostra se a demora está no Node-RED/1515 ou no ET200.

## Segurança
- Só no modo DEMO + PLC, ensaio parado, Patamar Guiado desligado e a caixa de carga desacoplada marcada.
- Antes de começar, por banco: precisa estar ligado e em Auto, sem falha de retorno/contator colado, e todas as chaves abertas (senão abre pela abertura urgente da 1.10.235 e confere; se não conseguir, **pula o banco**).
- Depois de qualquer falha (504 etc.) espera 12 s (quarentena do fluxo) e reabre tudo antes de seguir. No fim e em **Parar teste** abre tudo e confere.
- Não mexe em "Ligar banco" nem na seletora. A tela mostra o motivo quando o botão Iniciar está bloqueado.

## Provado (Node-RED real + PLC simulado; `tests/integracao/fase4/zz_teste_acionamento_chaves.test.js`, 4 de 4)
- Fora do Demo + PLC o botão fica desabilitado e a janela não inicia.
- Tamanhos 1 e 3, modos lote e rajada: 6 passos medidos, lote 3 confirma, relatórios `.md/.json/.csv` corretos, tudo aberto no fim. No simulador (100 ms por escrita, ET200 simulado com 150 ms): 3 chaves em **rajada ~1830 ms**, em **lote ~510 ms**, individual ~600 ms (só o simulador; a bancada diz os números reais).
- Parar teste no meio: termina "Interrompido" com tudo aberto. Banco fora de Auto: pulado sem nenhum comando de chave.
- Regressão: build, unitários/propriedades 84/84, e2e 17/17, integração 50/50 (só o TODO DR-1 antigo). Janela confere em 1536x694.

## Não provado
- PLC e ET200 reais (por isso o teste existe). O "retorno" do ET200 na bancada hoje é a própria saída (retorno provisório), então `ET200 ms` mede quando a saída mudou, não um contato auxiliar.
- Rajadas grandes (13 chaves) podem gerar vários 504 e quarentenas; é esperado e é o que se quer medir (o teste espera 12 s e reabre tudo).
- Uma "Todas" de 13 chaves em rajada ou um a um com 2 repetições leva vários minutos: reduza repetições se precisar.

## Estimativa de tempo
Passos = (individual + modos x tamanhos) x repetições x 2 (ligar e desligar) por banco; cada passo leva de 1 a 3 s mais tempo ligado e pausa. Os padrões (2 bancos, 7 tamanhos, lote + rajada, 2 repetições) dão cerca de 100 passos, uns 10 a 15 minutos.

## 1.10.239 (02/12/2026)
- Janela enxuta; **Bancos** sempre visiveis (valem para todos os tipos de teste; escolha lembrada no navegador).
- Novo tipo **Validacao**: o que o Patamar usa (lote; grupos de 1, 3 e 8; 10 repeticoes). A leitura rapida diz **APROVADO** (0 passos com falha, 0 erros 504, 0 perdidos) ou **REPROVADO**.
- Conta as **reescritas** do fluxo (`reescritas` na resposta; coluna Reesc. e frase na leitura rapida).
- **Painel visual animado**: Comando (HTTP) -> PLC 1515 (cb) -> ET200 (retorno) com os tempos, e as chaves acendendo (tracejada espera, ambar cb, verde ligada, vermelha faltou). Respeita "reduzir movimento".
- Teste: `tests/integracao/fase4/zz_teste_acionamento_chaves.test.js` T8.
