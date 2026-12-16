/* settings.js do Node-RED DO TOTEM (PC touch). Sem editor, so a API HTTP do fluxo totem-chaves, ouvindo SO em 127.0.0.1.
   O IP do PLC vem da variavel de ambiente PLC_TOTEM_IP (totem.env, fora do Git). */
module.exports = {
  uiPort: Number(process.env.TOTEM_NR_PORTA) || 1880,
  uiHost: '127.0.0.1',                 // so o proprio PC touch (o servidor do totem faz o proxy)
  httpAdminRoot: false,                // sem editor / sem API de administracao
  httpNodeRoot: '/',
  flowFile: 'flows.json',
  credentialSecret: 'totem-local',
  telemetryEnabled: false,
  editorTheme: { projects: { enabled: false } },
  logging: { console: { level: 'info', metrics: false, audit: false } },
  contextStorage: { default: { module: 'memory' } }
};
