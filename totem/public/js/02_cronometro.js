/* 02_cronometro.js — dois cronometros do touch, INDEPENDENTES do PC BT2 e do PLC (sem leitura de carga):
   • ENSAIO: barra de etapas igual a do medidor. INICIAR corre, PAUSAR para, ZERAR volta ao inicio da etapa ativa.
     AVANCO DE ETAPA SO POR TOQUE DO OPERADOR (Reginaldo, 15/12/2026): cumprido o tempo, o relogio PARA no fim da etapa,
     INICIAR vira "PRÓXIMA ETAPA" (pisca verde) e so o toque avanca; na ultima vira "FINALIZAR"; depois, ZERAR reinicia tudo.
   • LIVRE: cronometro comum (conta para cima, sem etapas): INICIAR / PAUSAR / ZERAR.
   Os dois contam em paralelo; trocar de aba nao para nenhum. Um ponto verde na aba mostra o que esta correndo. */
'use strict';
(function () {
  const fmt = s => {
    s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0');
  };
  let ETAPAS = [], modo = 'ensaio';
  const novoE = () => ({ run: false, et: 0, el: 0, fim: false, aguarda: false });
  let E = novoE(), L = { run: false, el: 0 }, ultimo = 0;
  const durS = i => ETAPAS[i].min * 60;
  const totS = () => ETAPAS.reduce((a, e) => a + e.min * 60, 0);

  function desenha() {
    // abas: ponto verde no cronometro que esta correndo
    $('abEnsaio').classList.toggle('a', modo === 'ensaio'); $('abLivre').classList.toggle('a', modo === 'livre');
    $('abEnsaio').classList.toggle('roda', E.run && !E.aguarda && !E.fim); $('abLivre').classList.toggle('roda', L.run);
    $('cardEnsaio').dataset.modo = modo;
    const bi = $('bIni'), bp = $('bPau');
    if (modo === 'livre') {
      $('clk').textContent = fmt(L.el);
      $('lamp').className = L.run ? 'cont' : '';
      bi.textContent = 'INICIAR'; bi.classList.remove('pede'); bp.disabled = false;
      return;
    }
    let dec = 0; for (let i = 0; i < E.et; i++) dec += durS(i);
    $('clk').textContent = fmt(E.fim ? totS() : dec + E.el);
    ETAPAS.forEach((e, i) => {
      const s = $('st' + i);
      s.className = 'st' + (i < E.et || (E.fim && i === E.et) ? ' done' : i === E.et ? ' cur' : '');
      s.querySelector('i').style.width = i === E.et && !E.fim ? (E.el / durS(i) * 100) + '%' : '';
    });
    const ult = E.et === ETAPAS.length - 1;
    $('etLbl').innerHTML = E.fim ? '<span class="pede">Etapas concluídas</span>'
      : E.aguarda ? '<span class="pede">Etapa ' + (E.et + 1) + ' cumprida · toque em ' + (ult ? 'FINALIZAR' : 'PRÓXIMA ETAPA') + '</span>'
      : 'Etapa ' + (E.et + 1) + ' de ' + ETAPAS.length + ' · ' + ETAPAS[E.et].nome;
    $('lamp').className = E.run && !E.fim && !E.aguarda ? 'cont' : '';
    bi.textContent = E.aguarda ? (ult ? 'FINALIZAR' : 'PRÓXIMA ETAPA') : 'INICIAR'; bi.classList.toggle('pede', E.aguarda);
    bp.disabled = E.aguarda || E.fim;
  }
  function passo() {
    const agora = Date.now(), dt = Math.min((agora - ultimo) / 1000, 5); ultimo = agora;
    if (L.run) L.el += dt;
    if (E.run && !E.fim && !E.aguarda) {
      E.el += dt;
      if (E.el >= durS(E.et)) { E.el = durS(E.et); E.aguarda = true; E.run = false; }   // cumpriu o tempo: para e espera o toque
    }
    desenha();
  }
  function muda(m) { modo = m; window.TOTEM.salva('cronModo', m); desenha(); }

  window.TOTEM.cronometro = {
    inicia(etapas) {
      ETAPAS = etapas;
      const w = $('stages'); w.innerHTML = '';
      ETAPAS.forEach((e, i) => {
        const d = document.createElement('div'); d.className = 'st'; d.id = 'st' + i; d.style.flex = e.min;
        d.innerHTML = '<div class="t">' + e.alvo + '%</div><div class="b"><i></i></div><div class="m">' + e.min + '</div>';
        w.appendChild(d);
      });
      $('clkTot').textContent = '/ ' + fmt(totS());
      $('abEnsaio').onclick = () => muda('ensaio'); $('abLivre').onclick = () => muda('livre');
      $('bIni').onclick = () => {
        if (modo === 'livre') { L.run = true; ultimo = Date.now(); }
        else if (!E.fim) {
          if (E.aguarda) {                                       // toque do operador: avanca (ou finaliza)
            E.aguarda = false;
            if (E.et < ETAPAS.length - 1) { E.et++; E.el = 0; E.run = true; } else { E.fim = true; E.run = false; }
          } else E.run = true;
          ultimo = Date.now();
        }
        desenha();
      };
      $('bPau').onclick = () => { if (modo === 'livre') L.run = false; else E.run = false; desenha(); };
      $('bZer').onclick = () => {
        if (modo === 'livre') { L = { run: false, el: 0 }; }
        else if (E.fim) E = novoE(); else { E.el = 0; E.aguarda = false; E.run = false; }
        desenha();
      };
      modo = window.TOTEM.le('cronModo', 'ensaio') === 'livre' ? 'livre' : 'ensaio';
      ultimo = Date.now(); desenha();
      setInterval(passo, 250);
    },
    estado: () => ({ modo, ensaio: Object.assign({}, E), livre: Object.assign({}, L) })
  };
})();
