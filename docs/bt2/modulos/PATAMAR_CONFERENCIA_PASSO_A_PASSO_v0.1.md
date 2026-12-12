# Conferência passo a passo do Patamar (medidor 1.10.250)

Para conferir o cálculo das chaves **com o operador, sem gerador**, no mesmo ciclo que roda no ensaio.
Fica no card do Patamar, bloco **🔍 Conferência do cálculo**.

## Como usar (3 passos)
1. Em **Dados do ensaio**, escolha o modelo (ou digite a Potência kW). Marque os bancos que vai usar.
2. Clique **Conferir passo a passo (só calcula)**. Nada é comandado: o estado das chaves é virtual.
3. Em cada passo a tela mostra: o que **liga**, o que **desliga**, a **carga depois do passo**, o **alvo do trecho**, o **limite de segurança** e as chaves de cada banco (verde = liga neste passo, vermelho = desliga, cheia = ligada). Clique **✓ Confere** ou **✗ Não confere** (observação é opcional). No fim de cada patamar (30 / 50 / 100 / 107 %) clique **Próximo patamar**.

Ao concluir, o resultado (OK / OK COM AVISO / DIVERGE / INTERROMPIDA) fica **guardado no navegador** com modelo, kW a 100 %, modo e data. **Exportar JSON / CSV** leva tudo para o computador.

## O que reprova e o que não reprova
- Diferença de até **0,05 kW** é arredondamento: **não reprova**.
- **Erro** = a carga passou do limite de segurança (110 %).
- **Aviso** = no fim do trecho a carga ficou fora da faixa do alvo (ex.: 107 % sem combinação de chaves dentro do excesso de 2,5 pts; ou os bancos marcados não têm kW suficiente). Aviso não é falha de conta: mostra um limite físico dos bancos.

## Dois modos
- **Só calcula**: usa os mesmos `sugere()` e `planoDe()` do Patamar com o estado das chaves virtual. Não envia nada ao Node-RED nem ao PLC.
- **Comandando as chaves**: cada passo conferido (“Confere”) é executado de verdade, pelo mesmo `executaPasso` do botão Aplicar. **Só com a carga de potência DESACOPLADA.** Pede confirmação antes de começar, só libera o próximo passo quando as chaves do passo terminaram, e “Não confere” **não comanda** e interrompe. Há o botão **Abrir TODAS as chaves** no fim.

## Revalidar catálogo
Roda o ciclo (só calcula) em **todos** os modelos do catálogo, com os bancos marcados agora (a restrição de tensão por banco usa o modelo escolhido), e lista os modelos com aviso ou erro. Em 10/12/2026, no catálogo de 1663 modelos: 0 erros (nenhum passo acima do limite); 150 avisos, todos de 107 % por limite físico dos bancos (29,1 kW; 16; 11,3; 18 kW sem combinação dentro do excesso; 436 e 454,5 kW acima da capacidade BC56+BC400 de 456 kW).

## O que está provado e o que não está
- Provado em teste automático (`tests/e2e/patamar_conferencia.js`): ciclo completo em 3 potências, “Não confere”, memória e exportação, catálogo inteiro, modo comandando no Demo local (1.º patamar), recusa com ensaio em curso, sem erro de script.
- **Não** provado: modo comandando com PLC real, e qualquer gerador real. O kW a 100 % continua vindo do catálogo (BK-CAT-01).
