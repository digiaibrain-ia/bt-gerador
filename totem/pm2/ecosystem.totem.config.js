// PM2 do TOTEM (PC touch). Nao contem enderecos: o BT2_ALVO vem de totem.env (fora do Git).
// Instalacao offline: se existir C:\BT2\totem\node\node.exe (Node portatil do pacote), o PM2 usa esse Node; senao usa o "node" do PATH.
// Uso (PowerShell, na pasta C:\BT2\totem):  pm2 start pm2\ecosystem.totem.config.js   (ou o atalho iniciar-totem.cmd)
const path = require('path'), fs = require('fs');
const raiz = path.join(__dirname, '..');
const nodeLocal = path.join(raiz, 'node', 'node.exe');
const app = {
  name: 'totem-bt2',
  script: path.join(raiz, 'servidor', 'totem-server.js'),
  cwd: raiz,
  autorestart: true,
  max_restarts: 50,
  restart_delay: 2000,
  env: { TOTEM_ENV_FILE: path.join(raiz, 'totem.env') }
};
if (fs.existsSync(nodeLocal)) app.interpreter = nodeLocal;
module.exports = { apps: [app] };
