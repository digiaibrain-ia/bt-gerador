# DEIF AGC 150 · teste de comunicação pelo Node-RED (v0.1 · 09/12/2026)

**Só lê.** Fluxo: `nodered/flows/deif-teste-comunicacao-v0.1.json` (gerado por `nodered/gerador/gerar_deif_teste_v0.1.js`).

1. Backup do Node-RED (exportar tudo) antes de importar.
2. Precisa do pacote `node-red-contrib-modbus` (Menu → Gerenciar paleta).
3. Importar em **aba nova** ("DEIF AGC150 · teste de comunicação"). Não ligar a nenhum fluxo do BT2.
4. Abrir o nó **AGC150 (Modbus TCP)** e conferir: IP `192.168.0.10`, porta `502`, ID do escravo `1` (o ID não foi informado: ajuste se for outro). Deploy.
5. Clicar em **Ler 1x**. Resultado na barra de Debug e no status do nó.
   - `bateriaV` ~ 24 (ou ~12) e `latenciaMs` = comunicação OK (a latência é do Node-RED até o AGC150 e volta).
   - "sem resposta": conferir IP/rede, Modbus TCP habilitado no AGC 150 (porta/ID) e o cabo.
6. O botão "Ler a cada 5 s" vem desativado; ative só para acompanhar.

**Endereço lido:** FC04, 22315 = parâmetro 4960 (Address 315) + faixa *Actual values* (22000), escala 1 (registrador/10 = V). É o único endereço completo que a skill `deif-agc150-modbus` traz. Para qualquer outro valor (frequência, tensão, potência) é preciso a planilha oficial `agc-150-modbus-server-tables` da DEIF: não inventar endereço.

**Prova:** só o JSON e a regra "só leitura" (`tests/deif_teste_comunicacao.test.js`). A comunicação real com o AGC 150 depende da bancada.
