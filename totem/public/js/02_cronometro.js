/* 02_cronometro.js — cronometro das etapas do ensaio (INDEPENDENTE do PC BT2 e do PLC).
   Mesmo desenho do medidor: barra de etapas (alvo %, preenchimento, minutos), "Etapa N de M · nome".
   Diferenca de proposito: o medidor so conta com a carga dentro da faixa (le o DSE); aqui nao ha leitura de carga,
   entao a contagem e simples: INICIAR corre, PAUSAR para, ZERAR volta ao inicio do degrau ativo (como no medidor).
   AVANCO DE ETAPA SO POR TOQUE DO OPERADOR (decisao do Reginaldo, 15/12/2026): ao cumprir o tempo da etapa o relogio PARA no fim dela,
   o botao INICIAR vira "PRÓXIMA ETAPA" (pisca verde) e so o toque avanca. Na ultima etapa vira "FINALIZAR".
   Depois de finalizado o ZERAR reinicia tudo. */
'use strict';
(function () {
  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  let ETAPAS = [], T = { run: false, et: 0, el: 0, fim: false, aguarda: false, last: 0 };
  const durS = i => ETAPAS[i].min * 60;

  function desenha() {
    let dec = 0; for (let i = 0; i < T.et; i++) dec += durS(i);
    $('clk').textContent = fmt(T.fim ? ETAPAS.reduce((a, e) => a + e.min * 60, 0) : dec + T.el);
    ETAPAS.forEach((e, i) => {
      const s = $('st' + i);
      s.className = 'st' + (i < T.et || (T.fim && i === T.et) ? ' done' : i === T.et ? ' cur' : '');
      s.querySelector('i').style.width = i === T.et && !T.fim ? (T.el / durS(i) * 100) + '%' : '';
    });
    const l = $('etLbl');
    const ult = T.et === ETAPAS.length - 1;
    l.innerHTML = T.fim ? '<span class="pede">Etapas concluídas</span>'
      : T.aguarda ? '<span class="pede">Etapa ' + (T.et + 1) + ' cumprida · toque em ' + (ult ? 'FINALIZAR' : 'PRÓXIMA ETAPA') + '</span>'
      : 'Etapa ' + (T.et + 1) + ' de ' + ETAPAS.length + ' · ' + ETAPAS[T.et].nome;
    $('lamp').className = T.run && !T.fim && !T.aguarda ? 'cont' : '';
    const bi = $('bIni'); bi.textContent = T.aguarda ? (ult ? 'FINALIZAR' : 'PRÓXIMA ETAPA') : 'INICIAR'; bi.classList.toggle('pede', T.aguarda);
    $('bPau').disabled = T.aguarda || T.fim;
  }
  function passo() {
    const agora = Date.now(), dt = Math.min((agora - T.last) / 1000, 5); T.last = agora;
    if (T.run && !T.fim && !T.aguarda) {
      T.el += dt;
      if (T.el >= durS(T.et)) { T.el = durS(T.et); T.aguarda = true; T.run = false; }   // cumpriu o tempo: para e espera o toque
    }
    desenha();
  }
  window.TOTEM.cronometro = {
    inicia(etapas) {
      ETAPAS = etapas;
      const w = $('stages'); w.innerHTML = '';
      ETAPAS.forEach((e, i) => {
        const d = document.createElement('div'); d.className = 'st'; d.id = 'st' + i; d.style.flex = e.min;
        d.innerHTML = '<div class="t">' + e.alvo + '%</div><div class="b"><i></i></div><div class="m">' + e.min + '</div>';
        w.appendChild(d);
      });
      $('clkTot').textContent = '/ ' + fmt(ETAPAS.reduce((a, e) => a + e.min * 60, 0));
      $('bIni').onclick = () => {
        if (T.fim) return;
        if (T.aguarda) {                                   // toque do operador: avanca (ou finaliza)
          T.aguarda = false;
          if (T.et < ETAPAS.length - 1) { T.et++; T.el = 0; T.run = true; T.last = Date.now(); } else { T.fim = true; T.run = false; }
        } else { T.run = true; T.last = Date.now(); }
        desenha();
      };
      $('bPau').onclick = () => { T.run = false; desenha(); };
      $('bZer').onclick = () => { if (T.fim) T = { run: false, et: 0, el: 0, fim: false, aguarda: false, last: Date.now() }; else { T.el = 0; T.aguarda = false; T.run = false; } desenha(); };
      T.last = Date.now(); desenha();
      setInterval(passo, 250);
    },
    estado: () => ({ run: T.run, et: T.et, el: T.el, fim: T.fim, aguarda: T.aguarda })
  };
})();
