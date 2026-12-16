// PM2 do TOTEM (PC touch). Nao contem enderecos: tudo vem de totem.env (fora do Git).
// Apps: "totem-bt2" (servidor da tela + proxy) e, se o Node-RED do totem foi instalado, "totem-nodered" (rota "DB de teste").
// Instalacao offline: se existir C:\BT2\totem\node\node.exe (Node portatil do pacote), o PM2 usa esse Node; senao usa o "node" do PATH.
// Uso (PowerShell, na pasta C:\BT2\totem):  pm2 start pm2\ecosystem.totem.config.js   (ou o atalho iniciar-totem.cmd)
const path = require('path'), fs = require('fs');
const raiz = path.join(__dirname, '..');
const nodeLocal = path.join(raiz, 'node', 'node.exe');
const interp = fs.existsSync(nodeLocal) ? { interpreter: nodeLocal } : {};
// le CHAVE=valor do totem.env (so para repassar variaveis ao processo do Node-RED)
const lerEnv = () => { const o = {}; try { for (const l of fs.readFileSync(path.join(raiz, 'totem.env'), 'utf8').split(/\r?\n/)) { const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m && !l.trim().startsWith('#')) o[m[1]] = m[2]; } } catch (e) { /* sem totem.env */ } return o; };
const e = lerEnv();
const apps = [Object.assign({
  name: 'totem-bt2',
  script: path.join(raiz, 'servidor', 'totem-server.js'),
  cwd: raiz, autorestart: true, max_restarts: 50, restart_delay: 2000,
  env: { TOTEM_ENV_FILE: path.join(raiz, 'totem.env') }
}, interp)];
const redJs = path.join(raiz, 'nodered', 'node_modules', 'node-red', 'red.js');
if (fs.existsSync(redJs)) apps.push(Object.assign({
  name: 'totem-nodered',
  script: redJs,
  args: ['--userDir', path.join(raiz, 'nodered', 'userdir'), '--settings', path.join(raiz, 'nodered', 'userdir', 'settings.js')],
  cwd: path.join(raiz, 'nodered'), autorestart: true, max_restarts: 50, restart_delay: 3000,
  env: { PLC_TOTEM_IP: e.PLC_TOTEM_IP && !/<preencher>/.test(e.PLC_TOTEM_IP) ? e.PLC_TOTEM_IP : '' }
}, interp));
module.exports = { apps };
