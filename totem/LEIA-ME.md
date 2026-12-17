# Totem BT2 (PC touch) — v1.3 — chaves com CB / SB / habilitar no PLC 1500 de ensaio

Tela fixa 1024×768. Duas rotas dos sinais (⚙ Chaves › Rota dos sinais): **Simulação** (só animação) e **PLC 1500 de ensaio** (DB3950 BC56 · DB3960 BC400).
Carga de potência sempre DESACOPLADA em teste.

## Pastas (em `C:\BT2\totem`)
`servidor\` servidor Node.js da tela · `public\` tela (+ `bancos\bc56.json`, `bc400.json`) · `pm2\` arranque · `nodered\totem-1500-flow.json` fluxo do Node-RED · `plc\` DBs, FB950 e chamadas para o TIA.

## Instalar (PowerShell, Node.js e Node-RED já instalados; Node-RED na porta 1881)
1. Extrair o zip em `C:\BT2` (fica `C:\BT2\totem\servidor\totem-server.js`).
2. `Copy-Item C:\BT2\totem\totem.env.example C:\BT2\totem\totem.env` e `notepad C:\BT2\totem\totem.env` → troque `<preencher>` de `PLC_TOTEM_IP` pelo IP do PLC 1500. Salve.
3. Nó S7 no Node-RED: `cd $env:USERPROFILE\.node-red` e `npm install node-red-contrib-s7@3.1.3`.
4. Fluxo (faz cópia do atual): `Copy-Item $env:USERPROFILE\.node-red\flows.json $env:USERPROFILE\.node-red\flows.bak.json -ErrorAction SilentlyContinue` e `Copy-Item C:\BT2\totem\nodered\totem-1500-flow.json $env:USERPROFILE\.node-red\flows.json`
   (ou, no editor `http://127.0.0.1:1881`: Menu › Importar › colar o conteúdo do arquivo).
5. PM2: `pm2 delete node-red` · `pm2 start C:\BT2\totem\pm2\ecosystem.totem.config.js` · `pm2 save` · `pm2 status` (totem-bt2 e node-red `online`).
6. Edge: `http://127.0.0.1:8088`. Quiosque: `msedge --kiosk http://127.0.0.1:8088 --edge-kiosk-type=fullscreen`.

## PLC 1500 (TIA)
Importar `plc\db3950_TotemBC56_v0.3.db`, `plc\db3960_TotemBC400_v0.3.db` (acesso otimizado **desligado**) e `plc\fb950_totemEco_v0.3.scl`; criar os DBs de instância `db3955i_totemEco_BC56` e `db3965i_totemEco_BC400`; chamar como em `plc\chamadas_totem_v0.3.scl`; PUT/GET ligado; compilar e carregar. (Se importou a versão 0.2 dos DBs, apague-os antes: o layout mudou.)

## Se algo falhar
`pm2 logs node-red --lines 20 --nostream` · `pm2 logs totem-bt2 --lines 20 --nostream` · `Test-NetConnection <IP-PLC> -Port 102`. Tela mostra "sem leitura" = Node-RED sem PLC/nó S7/variável.
