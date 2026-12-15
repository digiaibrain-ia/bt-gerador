/* 03_dados_ensaio.js — identificacao da carga ("Dados do ensaio"). Local do touch: guardado so neste navegador, nada vai ao PC BT2. */
'use strict';
(function () {
  const resumo = (campos, d) => campos.map(c => d[c.id] ? c.rotulo + ' ' + d[c.id] : '').filter(Boolean).join(' · ') || 'sem identificação';
  window.TOTEM.dados = {
    inicia(campos) {
      let d = window.TOTEM.le('dados', {});
      const pinta = () => { $('resumoDados').textContent = resumo(campos, d); };
      const f = $('frmDados');
      f.innerHTML = campos.map(c => '<label>' + c.rotulo + '<input type="text" name="' + c.id + '" autocomplete="off"></label>').join('') +
        '<div class="acoes"><button type="button" data-limpa>Limpar</button><button type="submit" class="pri">OK</button></div>';
      $('bDados').onclick = () => { campos.forEach(c => { f.elements[c.id].value = d[c.id] || ''; }); $('dlgDados').showModal(); };
      f.onsubmit = () => { d = {}; campos.forEach(c => { const v = f.elements[c.id].value.trim(); if (v) d[c.id] = v; }); window.TOTEM.salva('dados', d); pinta(); };
      f.querySelector('[data-limpa]').onclick = () => { campos.forEach(c => { f.elements[c.id].value = ''; }); };
      $('dlgDados').querySelector('[data-fecha]').onclick = () => $('dlgDados').close();
      pinta();
    }
  };
})();
