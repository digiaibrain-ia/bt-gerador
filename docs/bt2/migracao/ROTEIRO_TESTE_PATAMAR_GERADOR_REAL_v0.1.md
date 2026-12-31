# Roteiro: Patamar com gerador de verdade — v0.1 (10/12/2026)

O que vai hoje: **só o medidor 1.10.249** (HTML). **Nenhuma mudança em PLC nem em fluxo Node-RED.** O FB108 v0.4 e o registro v0.12 não vão ao PC de produção.

## Antes
1. Backup do Node-RED exportado (como de costume). Guarde o `medidor_gerador_v1.10.248.html` atual: a 1.10.249 entra ao lado, a anterior não é apagada.
2. Confira no card Patamar → `Detalhes ⋯` → **Parâmetros do Patamar**: limite 110 %, excesso 2,5 pts, grupo 3, 1000 ms entre grupos. São fixos; se estiver diferente, pare.
3. Escolha o gerador em *Dados do ensaio* e **confira o kW a 100 %** (é a base de todas as contas). Se o catálogo mostrar alerta de kW/kVA, use o valor da placa.

## Primeira passada: carga DESACOPLADA
4. Com a potência desacoplada, rode os patamares 30 → 50 → 100 → 107 %. Em cada um: o card mostra a soma das chaves, o alvo e a diferença; a soma nunca pode passar do limite. Se uma chave ficar "sem retorno", pare e anote.
5. Confira que ninguém consegue editar os parâmetros do card (só leitura).

## Com gerador e carga acoplados (decisão do Reginaldo, no local)
6. Só depois da passada desacoplada sem falha. Aplique um patamar de cada vez e confirme visualmente antes do próximo. Mantenha **⛔ Abrir TODAS as chaves** à mão.

## O que guardar e mandar
- `bt2_logs_*.json` do gerenciador de logs, relatório do ensaio e uma foto da tela do card.
- Se houve falha: horário, banco, chaves e a mensagem.

## Registro de tempos v0.12 (notebook, depois)
Rode com **Carga DESACOPLADA** marcada. "Roteiros" leva cerca de 30 min para os dois bancos com os valores padrão; reduza grupos, sequências ou pausas se precisar de menos.
