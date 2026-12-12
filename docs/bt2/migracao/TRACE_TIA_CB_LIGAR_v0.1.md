# Trace do TIA Portal para ver o CbLigar (01/12/2026)

**Para que serve:** gravar, ciclo a ciclo, o valor de `cb.ligar[n]` e `sb.ligada[n]` dentro do 1515 e ver se o bit **sobe e cai** ou **nunca sobe** quando um comando "nao pega". E leitura: nao altera o programa nem os sinais. O nome exato dos menus pode variar um pouco com a versao do TIA (V17/V18/V19); a ideia e a mesma.

## Onde fica
Arvore do projeto (a esquerda) > `PLC_1 [CPU 1515F-2 PN]` > **Traces** (pasta logo abaixo de *Watch and force tables*; perto de *Online backups*). Se nao aparecer, expanda o PLC_1 ate o fim da arvore. Dentro dela: **Add new trace**.

## Montar
1. **Add new trace**, nome `Trace_cbLigar_BC56`.
2. Aba **Signals**: adicione (clicando em `<Add new>`) `"db3000_BC56_Chaves".cb.ligar[1]` ... `[8]` e `"db3000_BC56_Chaves".sb.ligada[1]` ... `[8]`. Opcional: `"db3000_BC56_Chaves".cbBanco.ligar`. (Use 8 a 12 sinais; o Trace tem memoria limitada.)
3. Aba **Configuration**:
   - *Recording condition* / *Trigger*: **Trigger on tag**, sinal `cb.ligar[3]` (ou a chave que vai testar), condicao **Rising edge** (subida). Pre-trigger (antes do gatilho): 20 a 50 pontos.
   - *Recording duration*/*Sampling*: gravar a cada ciclo do OB1 (**Cycle OB: OB1**, a cada 1 ciclo), duracao ate preencher a memoria (alguns segundos).
4. **Download the trace configuration to the device** (icone de download na barra) e depois **Activate recording** (icone "play" do Trace). A configuracao precisa estar *online*.
5. Faca um comando de **ligar a chave 3** (pelo medidor, preset Rapido so no BC56, ou pelo botao da chave com a carga **desacoplada**). O Trace dispara na subida e grava.
6. Quando terminar, abra **Measurements** do trace (aparece quando termina) e veja o grafico: marque os sinais, aumente o zoom ate ver os ciclos.

## Como ler
- `cb.ligar[3]` **sobe e fica**: o comando chegou e foi mantido.
- `cb.ligar[3]` **sobe e cai em seguida** (sem voce ter mandado desligar): algo derrubou. Compare com o `fb102_diagCb` (queda interna x externa).
- O Trace so grava **depois** do gatilho (subida). Se o bit **nunca sobe** o Trace nem dispara: use gatilho por **tempo/manual** ("Trigger: immediately" / disparo manual) e grave durante todo o teste.
- Para pegar o comando que se perde, o melhor e gravar **sem gatilho de subida** (gravacao imediata, 30 a 60 s com 8 sinais) enquanto roda o preset Rapido no BC56, e ver no grafico as chaves que o log do Node-RED marcou com `reescritas=1`: o instante UTC no log bate com o eixo de tempo do Trace.

## Cuidados
- O 1515F e F-CPU: Trace nao afeta a parte de seguranca, mas **carregue so a configuracao do Trace**, sem recarregar o programa.
- Carga de potencia **desacoplada** durante o teste.
- Resolucao: um ciclo do OB1. Pulso mais curto que o ciclo nao aparece.
- Nao deixe o Trace gravando indefinidamente.
