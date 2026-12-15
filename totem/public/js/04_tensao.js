/* 04_tensao.js — "Tensao do gerador": dois botoes, um OU outro. Decisao do Reginaldo (15/12/2026): por enquanto SO animacao na tela,
   nada e enviado ao PLC nem ao Node-RED (cfg.tensaoGerador.enviaAoPLC = false). O valor fica lembrado neste navegador. */
'use strict';
(function () {
  window.TOTEM.tensao = {
    inicia(cfg) {
      let sel = window.TOTEM.le('tensao', null);
      const w = $('tens');
      w.innerHTML = cfg.opcoes.map(v => '<button type="button" data-v="' + v + '">' + v + ' V</button>').join('');
      const pinta = () => w.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === sel));
      w.onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = +b.dataset.v; window.TOTEM.salva('tensao', sel); pinta(); };
      pinta();
    }
  };
})();
