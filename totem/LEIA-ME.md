# Totem BT2 (PC touch) — v1.8 — chaves com CB / SB / habilitar no PLC 1500 de ensaio

Tela feita para 1024×768 e fluida (preenche a janela/zoom). Duas rotas dos sinais, pela chave **SIMULAÇÃO | PLC** na barra do banco: **Simulação** (só animação) e **PLC 1500 de ensaio** (DB3950 BC56 · DB3960 BC400). **Para usar o PLC, abra `http://127.0.0.1:8088`** (servidor do totem); abrindo o `index.html` direto do arquivo a chave PLC fica só em pré-visualização. A versão da UI aparece no canto inferior esquerdo.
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
Pasta `plc\`. Importe **nesta ordem** (Fontes externas › adicionar › botão direito › Gerar blocos a partir da fonte):
1) `udt_TotemBanco_v0.4.udt` · 2) `db3950_TotemBC56_v0.4.db` e `db3960_TotemBC400_v0.4.db` · 3) `fb950_totemEco_v0.4.scl` · 4) `db3955i_totemEco_BC56_v0.4.db` e `db3965i_totemEco_BC400_v0.4.db` (instâncias) · 5) `ob30_totem_v0.4.scl` (OB30 cíclico 100 ms com as 2 chamadas; se o OB30 "CyclicInterrupt" já existe, pode substituir).
Depois: **confira o número de cada DB** (botão direito › Propriedades › Geral › Número › Manual): 3950, 3960, 3955 e 3965 — o Node-RED usa o NÚMERO, não o nome. PUT/GET ligado na CPU, acesso otimizado dos DBs 3950/3960 desligado. Compilar (FB950 primeiro) e carregar.
**Erro `Could not find type "udt_TotemBanco"`:** o DB foi gerado antes do UDT. Gere o UDT sozinho primeiro, confira em Tipos de dados PLC e só então os DBs.
**Monitorar:** os dados (cb, sb, setup) ficam no DB do banco (`db3950_TotemBC56`, `db3960_TotemBC400`). O DB de instância mostra só o que é do FB (tmr, iniciou). Se importou a versão 0.3, apague os DBs 3950/3960 e a chamada antes.

## Ponte para o banco principal — v0.5 (COMANDA O BANCO REAL)
O `fb951_totemPonte` copia o pedido do totem (`db3950_TotemBC56.cb.ligar[i]`, `db3960_TotemBC400.cb.ligar[i]`) para o CB do banco principal (`db3000_BC56_Chaves`, `db3100_BC400_Chaves`), para todas as chaves, e devolve o **SB real** ao totem. **Carga de potência DESACOPLADA no teste.**
Importe depois da v0.4 (pasta `plc\`): `fb951_totemPonte_v0.5.scl` · `db3956i_totemPonte_BC56_v0.5.db` e `db3966i_totemPonte_BC400_v0.5.db` (instâncias; número manual 3956 e 3966) · `ob30_totem_ponte_v0.5.scl` (**substitui** o OB30 do eco; o FB950 deixa de ser chamado).
Só liga se: banco ligado (Liga Comando), seletora em automático, ET200 com comunicação, sem Setup em andamento, chave habilitada no principal e sem contator colado. Se alguma falhar, o pedido do totem é apagado e o POST responde 504. Desligar é sempre permitido. Se o principal derrubar o comando, o pedido do totem cai e não religa sozinho.
Atenção: o vigia "HTML sumiu" (30 s) do fluxo do PC BT2 zera o CB se o medidor estiver fechado — mantenha o medidor aberto no teste.

## Se algo falhar
`pm2 logs node-red --lines 20 --nostream` · `pm2 logs totem-bt2 --lines 20 --nostream` · `Test-NetConnection <IP-PLC> -Port 102`. Tela mostra "sem leitura" = Node-RED sem PLC/nó S7/variável.
