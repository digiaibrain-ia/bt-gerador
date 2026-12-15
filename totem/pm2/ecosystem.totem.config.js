// PM2 do TOTEM (PC touch). Nao contem enderecos: o BT2_ALVO vem de totem.env (fora do Git).
// Uso (PowerShell, na pasta C:\BT2\totem):  pm2 start pm2\ecosystem.totem.config.js
const path = require('path');
module.exports = {
  apps: [{
    name: 'totem-bt2',
    script: path.join(__dirname, '..', 'servidor', 'totem-server.js'),
    cwd: path.join(__dirname, '..'),
    autorestart: true,
    max_restarts: 50,
    restart_delay: 2000,
    env: { TOTEM_ENV_FILE: path.join(__dirname, '..', 'totem.env') }
  }]
};
