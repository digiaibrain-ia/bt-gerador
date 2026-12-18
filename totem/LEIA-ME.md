# Totem BT2 (PC touch) — v1.6 — chaves com CB / SB / habilitar no PLC 1500 de ensaio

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

## PLC 1500 (TIA) — v0.4 (estrutura única em UDT)
Ordem de importação (pasta `plc\`): 1) `udt_TotemBanco_v0.4.udt` · 2) `db3950_TotemBC56_v0.4.db` e `db3960_TotemBC400_v0.4.db` (criados do UDT; acesso otimizado **desligado**) · 3) `fb950_totemEco_v0.4.scl` · 4) DBs de instância `db3955i_totemEco_BC56_v0.4.db` e `db3965i_totemEco_BC400_v0.4.db` · 5) as duas chamadas de `chamadas_totem_v0.4.scl` num OB cíclico (OB30, **linguagem SCL**) ou no OB1 · PUT/GET ligado · compilar e carregar.
**Atalho (recomendado):** importe **só** `plc\totem_tudo_v0.4.scl` (Fontes externas › adicionar › botão direito › Gerar blocos). Ele já traz UDT + DB3950 + DB3960 + FB950 + DBs de instância (3955i e 3965i) na ordem certa. **Depois de gerar, confira o número de cada DB** (botão direito > Propriedades > Geral > Número > Manual): 3950, 3960, 3955 e 3965 — o Node-RED usa o NÚMERO, não o nome.
**Erro `Could not find type "udt_TotemBanco"`:** o DB foi gerado antes do UDT existir. Gere **primeiro só o UDT** (`udt_TotemBanco_v0.4.udt`), confira em Tipos de dados PLC que ele apareceu e só então gere os DBs. Ou use o atalho acima.
**Monitorar:** os dados (cb, sb, setup) ficam no DB do banco (`db3950_TotemBC56`, `db3960_TotemBC400`). O DB de instância mostra só o que é do FB (tmr, iniciou). Se importou a versão 0.3 (DBs com STRUCT solta), apague os DBs 3950/3960 e a chamada antes: agora eles nascem do UDT.

## Se algo falhar
`pm2 logs node-red --lines 20 --nostream` · `pm2 logs totem-bt2 --lines 20 --nostream` · `Test-NetConnection <IP-PLC> -Port 102`. Tela mostra "sem leitura" = Node-RED sem PLC/nó S7/variável.
