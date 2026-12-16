/* 99_main.js — liga os modulos depois de carregar o JSON. */
'use strict';
window.TOTEM.carrega().then(cfg => {
  TOTEM.cronometro.inicia(cfg.etapas);
  TOTEM.dados.inicia(cfg.dadosEnsaio.campos);
  TOTEM.tensao.inicia(cfg.tensaoGerador);
  TOTEM.chaves.inicia(cfg);
  TOTEM.dialogoChaves.inicia(cfg);
}).catch(e => { document.body.innerHTML = '<p style="padding:30px;font:20px sans-serif;color:#b3261e">Erro ao carregar a configuração do totem: ' + e.message + '</p>'; });
