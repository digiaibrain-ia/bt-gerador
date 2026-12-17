// PM2 do TOTEM (PC touch). Sem enderecos: tudo vem de totem.env (fora do Git).
// Apps: "totem-bt2" (servidor da tela + proxy, porta 8088) e "node-red" (Node-RED GLOBAL do Tanca, porta 1881, com PLC_TOTEM_IP vindo do totem.env).
// Uso (PowerShell):  pm2 delete node-red   (se ja existir)   ·   pm2 start C:\BT2\totem\pm2\ecosystem.totem.config.js   ·   pm2 save
const path = require('path'), fs = require('fs');
const raiz = path.join(__dirname, '..');
const lerEnv = () => { const o = {}; try { for (const l of fs.readFileSync(path.join(raiz, 'totem.env'), 'utf8').split(/\r?\n/)) { const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m && !l.trim().startsWith('#')) o[m[1]] = m[2]; } } catch (e) { /* sem totem.env */ } return o; };
const e = lerEnv();
const redJs = path.join(process.env.APPDATA || '', 'npm', 'node_modules', 'node-red', 'red.js');
const apps = [{
  name: 'totem-bt2', script: path.join(raiz, 'servidor', 'totem-server.js'), cwd: raiz,
  autorestart: true, max_restarts: 50, restart_delay: 2000, env: { TOTEM_ENV_FILE: path.join(raiz, 'totem.env') }
}];
if (fs.existsSync(redJs)) apps.push({
  name: 'node-red', script: redJs, args: '-p 1881', autorestart: true, max_restarts: 50, restart_delay: 3000,
  env: { PLC_TOTEM_IP: e.PLC_TOTEM_IP && !/<preencher>/.test(e.PLC_TOTEM_IP) ? e.PLC_TOTEM_IP : '' }
});
module.exports = { apps };
