/* 99_main.js — liga os modulos depois de carregar o JSON. */
'use strict';
// totem em quiosque: o toque longo no touch abria o menu de contexto do navegador; aqui ele nunca abre
document.addEventListener('contextmenu', e => e.preventDefault());
window.TOTEM.carrega().then(cfg => {
  document.title = 'Totem BT2 v' + cfg.versao;
  $('uiVer').textContent = 'UI v' + cfg.versao + (cfg.data ? ' · ' + cfg.data : '');
  if (TOTEM.log) { TOTEM.log.contexto({ ver: cfg.versao }); TOTEM.log.inicio(cfg); }
  TOTEM.cronometro.inicia(cfg.etapas);
  TOTEM.tensao.inicia(cfg.tensaoGerador);
  TOTEM.chaves.inicia(cfg);
  TOTEM.dialogoChaves.inicia(cfg);
}).catch(e => { document.body.innerHTML = '<p style="padding:30px;font:20px sans-serif;color:#b3261e">Erro ao carregar a configuração do totem: ' + e.message + '</p>'; });
