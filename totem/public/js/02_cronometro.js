/* 02_cronometro.js — cronometro das etapas do ensaio (INDEPENDENTE do PC BT2 e do PLC).
   Mesmo desenho do medidor: barra de etapas (alvo %, preenchimento, minutos), "Etapa N de M · nome".
   Diferenca de proposito: o medidor so conta com a carga dentro da faixa (le o DSE); aqui nao ha leitura de carga,
   entao a contagem e simples: INICIAR corre, PAUSAR para, ZERAR volta ao inicio do degrau ativo (como no medidor).
   Terminadas as etapas: o tempo para e o ZERAR reinicia tudo. */
'use strict';
(function () {
  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  let ETAPAS = [], T = { run: false, et: 0, el: 0, fim: false, last: 0 };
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
    l.innerHTML = T.fim ? '<span class="pede">Etapas concluídas</span>' : 'Etapa ' + (T.et + 1) + ' de ' + ETAPAS.length + ' · ' + ETAPAS[T.et].nome;
    $('lamp').className = T.run && !T.fim ? 'cont' : '';
  }
  function passo() {
    const agora = Date.now(), dt = Math.min((agora - T.last) / 1000, 5); T.last = agora;
    if (T.run && !T.fim) {
      T.el += dt;
      if (T.el >= durS(T.et)) {
        if (T.et < ETAPAS.length - 1) { T.et++; T.el = 0; } else { T.el = durS(T.et); T.fim = true; T.run = false; }
      }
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
      $('bIni').onclick = () => { if (T.fim) return; T.run = true; T.last = Date.now(); desenha(); };
      $('bPau').onclick = () => { T.run = false; desenha(); };
      $('bZer').onclick = () => { if (T.fim) T = { run: false, et: 0, el: 0, fim: false, last: Date.now() }; else { T.el = 0; } desenha(); };
      T.last = Date.now(); desenha();
      setInterval(passo, 250);
    },
    estado: () => ({ run: T.run, et: T.et, el: T.el, fim: T.fim })
  };
})();
