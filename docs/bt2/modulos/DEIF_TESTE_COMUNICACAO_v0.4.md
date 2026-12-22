# Teste de comunicacao Node-RED -> DEIF AGC 150 (v0.4)

Fluxo: `nodered/flows/deif-teste-comunicacao-v0.4.json` (gerado por `nodered/gerador/gerar_deif_teste_v0.4.js`). **So leitura** (FC04). A v0.1 continua no repositorio.

## Fontes (conferidas nesta sessao)
- Planilha `agc-150-modbus-server-tables-4189341212-uk.xlsx` (Rev. Y, software 1.38.0), aba "Input register (04)".
- Manual `agc-150-modbus-server-user-manual-4189341435-B` (item 4.3.1: bateria = Address 315 + 22000 = 22315, escala 1).

## Dados reais do controlador (USW 10/12/2026)
- AGC 150 Genset, software 1.39.0, ligado ao USW por COM8 (ID 1, serial/USB).
- Ethernet: IP **192.168.1.100**, mascara 255.255.255.0, gateway 192.168.2.1. O PC do BT2 precisa estar na rede 192.168.2.x (ou ter rota) para o Node-RED alcancar.
- Aba Modbus TCP/IP do USW: Server IP 192.168.2.5, TCP, Use Tx min. interval = False (significado exato do campo a confirmar no manual; nao mexer).
- Alarme ativo no controlador: "FALHA CARREG. BAT." (nao reconhecido). Pode afetar a leitura da bateria; nao reconhecer por este teste.

## Confirmado na bancada (10/12/2026)
- A partir do PC BT2: ping 192.168.1.100 responde (33 ms) e `Test-NetConnection 192.168.1.100 -Port 502` = True. O IP **192.168.1.100** e o do AGC 150 (so PC e DEIF na rede). O IP 192.168.2.2 mostrado no USW nao era o ativo (causa nao investigada).
- O IP extra 192.168.2.10 criado no PC para o teste nao e mais necessario: `Remove-NetIPAddress -InterfaceAlias "Ethernet 2" -IPAddress 192.168.2.10`.

## O que le
| Bloco | Endereco FC04 | Conteudo | Escala |
|---|---|---|---|
| A | 501-527, 538 | tensoes (501-506), frequencias (507-509), correntes (513-515), kW/kVAr/kVA, FP (538) | freq 2, FP 2, demais 0 |
| B | 558-576 | alarmes (558-560), tentativas de partida (566), bateria (567), RPM (576) | bateria 1 |
| C | 1018-1019 | bits: motor rodando (1018.6), GB ligado (.4) / desligado (.11), MB ligado (.1) / desligado (.12); modos BLOCK/MANUAL/AUTO/TEST (1019.0/.2/.3/.4) | bit |
| D | 22315 | bateria pelo metodo Address+22000 (deve bater com 567) | 1 |

Real = registrador x 10^(-escala). Valores de motor via ECU (593-595: rpm, temperatura, pressao do oleo) so existem se o AGC 150 estiver ligado a uma ECU/J1939.

## Como usar
1. Backup do Node-RED. Importar em **aba nova**. Pacote `node-red-contrib-modbus` instalado.
2. Cliente "AGC150 (Modbus TCP)": 192.168.1.100, porta 502, ID do escravo 1. Se nao responder, tentar 0 (a variavel `DEIF_UNIT` ao gerar, ou editar no no).
3. Deploy, clicar **Ler tudo 1x**; ver a aba Debug.
4. Conferir: bloco B bateriaV == bloco D bateriaV; frequencia/tensao plausiveis; modo igual ao do display.

## Limites (honestidade)
- Provado em simulado: interpretacao de escala, sinal e bits (teste `tests/deif_teste_comunicacao_v02.test.js`).
- **Nao provado:** comunicacao real com o AGC 150, ID do escravo e numeracao dos bits (bit 0 = menos significativo, a conferir contra o display).
- Nao escreve nada (sem FC 05/06/15/16). Comandos (partida, disjuntores) ficam fora deste teste.
