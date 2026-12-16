/* 06_dialogo_chaves.js — janela "Chaves · Habilitar/Desabilitar" (mesmo desenho do medidor): abas BC56/BC400, uma linha por chave,
   marcado = habilitada. Cada mudanca vai ao PLC (POST .../habilitar) e a linha so muda quando a releitura confirma.
   Na pre-visualizacao muda so na tela (demonstracao). O fluxo recusa habilitar/desabilitar com o gerador ligado (o motivo aparece aqui). */
'use strict';
(function () {
  let CFG, ativo = null, ocupado = false;
  const fmtKw = n => String(n).replace('.', ',');
  function lista() {
    const C = window.TOTEM.chaves, b = C.bancos[ativo], box = $('listaChaves');
    if (ocupado) return;
    const sem = C.semLeitura(b);
    box.innerHTML = b.cfg.chavesKw.map((kw, i) => {
      const hab = !sem && b.d.habilitada[i] === true;
      return '<div class="rw' + (hab ? '' : ' dis') + '" data-i="' + i + '"><input type="checkbox"' + (hab ? ' checked' : '') + (sem ? ' disabled' : '') + '><span class="t">Chave ' + (i + 1) + '</span><span class="k">' + fmtKw(kw) + ' kW</span></div>';
    }).join('') + (sem ? '<p class="jnota">Sem leitura do PLC: não é possível alterar.</p>' : '');
  }
  async function troca(i, quer) {
    const C = window.TOTEM.chaves, b = C.bancos[ativo];
    if (C.preview() || C.local()) {                                       // sem PLC: muda so na tela (no modo local fica lembrado neste navegador)
      b.d.habilitada[i] = quer; if (!quer) { b.d.cbLigar[i] = false; b.d.ligada[i] = false; delete b.pend[i]; }
      if (C.local()) window.TOTEM.salva('chavesHab.' + b.cfg.id, b.d.habilitada.slice(0, 13));
      C.repinta(b); lista(); return;
    }
    ocupado = true;
    try { await C.post(b, 'habilitar', { indice: i + 1, habilitada: quer }); $('dlgChaves').dataset.erro = ''; }
    catch (e) { C.msg(e.message); }
    finally { await C.le(b); ocupado = false; lista(); }
  }
  /* "Rota dos sinais": escolhe de onde vem/para onde vao os sinais das chaves (so as rotas liberadas em cfg.chaves.rotas) */
  function rotas() {
    const C = window.TOTEM.chaves, box = $('rotaSel'), ativa = C.rota(), lista = C.rotas();
    box.innerHTML = lista.map(r => '<button type="button" data-r="' + r + '" class="' + (r === ativa ? 'a' : '') + '">' + C.nomesRota[r] + '</button>').join('');
    box.onclick = e => {
      const x = e.target.closest('button'); if (!x || x.dataset.r === C.rota()) return;
      if (x.dataset.r === 'plc' && !window.confirm('Comandar o banco REAL pelo PC BT2?')) return;
      C.trocaRota(x.dataset.r); rotas(); lista_();
    };
  }
  const lista_ = () => lista();
  window.TOTEM.dialogoChaves = {
    inicia(cfg) {
      CFG = cfg; ativo = cfg.bancos[0].id;
      $('abBancos').innerHTML = cfg.bancos.map(c => '<button type="button" data-b="' + c.id + '" class="' + (c.id === ativo ? 'a' : '') + '">' + c.nome.replace(' kW', '') + '</button>').join('');
      $('abBancos').onclick = e => { const x = e.target.closest('button'); if (!x) return; ativo = x.dataset.b; $('abBancos').querySelectorAll('button').forEach(y => y.classList.toggle('a', y === x)); lista(); };
      $('bChaves').onclick = () => { lista(); rotas(); $('dlgChaves').showModal(); };
      $('dlgChaves').querySelector('[data-fecha]').onclick = () => $('dlgChaves').close();
      $('listaChaves').onclick = e => { const r = e.target.closest('.rw'); if (!r) return; const i = +r.dataset.i, cb = r.querySelector('input'); if (cb.disabled) return; troca(i, !(window.TOTEM.chaves.bancos[ativo].d.habilitada[i] === true)); };
    },
    atualiza() { if ($('dlgChaves') && $('dlgChaves').open) { lista(); rotas(); } }
  };
})();
