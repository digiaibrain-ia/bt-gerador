# Totem BT2 (PC touch) — v0.3 (Etapa 3: coluna esquerda; etapa só avança por toque)

Servidor local Node.js (tela + proxy para o Node-RED do PC BT2). **Não altera PC BT2, PLC nem Node-RED.** A tela tem a coluna esquerda (etapas, dados do ensaio, tensão). O painel de chaves vem na Etapa 4. Atualização por cima: pare `pm2 stop totem-bt2`, copie os arquivos novos sobre `C:\BT2\totem` (mantenha o `totem.env`) e `pm2 restart totem-bt2`.

## Instalar no PC touch (PowerShell, como administrador)
1. Node.js LTS: `winget install OpenJS.NodeJS.LTS` (feche e abra o PowerShell). Conferir: `node -v`
2. PM2: `npm install -g pm2`
3. Descompacte o pacote em `C:\BT2\totem` (devem existir `C:\BT2\totem\servidor\totem-server.js` e `C:\BT2\totem\public\index.html`).
4. Config local (o endereço do PC BT2 só existe neste arquivo):
   `Copy-Item C:\BT2\totem\config\totem.env.example C:\BT2\totem\totem.env`
   `notepad C:\BT2\totem\totem.env`  → troque `<preencher>` pelo IP do PC BT2 (ex.: `http://IP:1880`). Salve.
5. Subir: `cd C:\BT2\totem` e `pm2 start pm2\ecosystem.totem.config.js` · conferir `pm2 status` e `pm2 logs totem-bt2 --lines 20`
6. Teste no navegador do touch: `http://127.0.0.1:8088` → as duas linhas (BC 56 / BC 400) devem mostrar "lendo o PLC".
7. Iniciar com o Windows: `pm2 save` e `schtasks /Create /TN "TotemPM2" /TR "cmd /c pm2 resurrect" /SC ONLOGON /RL HIGHEST`

## Quiosque (quando a tela final estiver pronta)
`"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --kiosk http://127.0.0.1:8088 --edge-kiosk-type=fullscreen` (atalho em `shell:startup`).

## Se algo falhar
- "sem resposta" / 502: PC BT2 desligado, IP errado em `totem.env` ou rede. Depois de editar o `totem.env`: `pm2 restart totem-bt2`.
- A tela abre mesmo com o PC BT2 fora do ar (é o esperado).
- Carga de potência sempre DESACOPLADA em teste.
