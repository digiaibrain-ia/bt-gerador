/* 06_dialogo_chaves.js — janela "Chaves · Habilitar/Desabilitar" (mesmo desenho do medidor): abas dos bancos, uma linha por chave, marcado = habilitada.
   Rota PLC: cada toque grava setup.habilitada no DB do PLC 1500 e a linha so muda quando a releitura confirma. Simulacao: so na tela. Chave desabilitada fica amarela e nao liga.
   Embaixo: "Rota dos sinais" (Simulacao / PLC 1500 de ensaio). */
'use strict';
(function () {
  let ativo = null;
  const fmtKw = n => String(n).replace('.', ',');
  function lista() {
    const C = window.TOTEM.chaves, b = C.bancos[ativo], box = $('listaChaves');
    box.innerHTML = b.cfg.chavesKw.map((kw, i) => {
      const hab = b.hab[i] === true;
      return '<div class="rw' + (hab ? '' : ' dis') + '" data-i="' + i + '"><input type="checkbox"' + (hab ? ' checked' : '') + '><span class="t">Chave ' + (i + 1) + '</span><span class="k">' + fmtKw(kw) + ' kW</span></div>';
    }).join('');
  }
  function rotas() {
    const C = window.TOTEM.chaves, box = $('rotaSel'), ativa = C.rota();
    box.innerHTML = C.rotas().map(r => '<button type="button" data-r="' + r + '" class="' + (r === ativa ? 'a' : '') + '">' + C.nomesRota[r] + '</button>').join('');
    box.onclick = e => {
      const x = e.target.closest('button'); if (!x || x.dataset.r === C.rota()) return;
      C.trocaRota(x.dataset.r); rotas(); lista();
    };
  }
  window.TOTEM.dialogoChaves = {
    inicia(cfg) {
      ativo = cfg.bancos[0].id;
      $('abBancos').innerHTML = cfg.bancos.map(c => '<button type="button" data-b="' + c.id + '" class="' + (c.id === ativo ? 'a' : '') + '">' + c.nome.replace(' kW', '') + '</button>').join('');
      $('abBancos').onclick = e => { const x = e.target.closest('button'); if (!x) return; ativo = x.dataset.b; $('abBancos').querySelectorAll('button').forEach(y => y.classList.toggle('a', y === x)); lista(); };
      $('bChaves').onclick = () => { lista(); rotas(); $('dlgChaves').showModal(); };
      $('dlgChaves').querySelector('[data-fecha]').onclick = () => $('dlgChaves').close();
      $('listaChaves').onclick = e => {
        const r = e.target.closest('.rw'); if (!r) return;
        const i = +r.dataset.i, b = window.TOTEM.chaves.bancos[ativo];
        window.TOTEM.chaves.habSet(b, i, !(b.hab[i] === true)).then(lista);
        lista();
      };
    },
    atualiza() { if ($('dlgChaves') && $('dlgChaves').open) { lista(); rotas(); } }
  };
})();
