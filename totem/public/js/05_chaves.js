/* 05_chaves.js — painel dos bancos BC56 e BC400: leitura (GET /api/chaves/{rota}) e toque nas chaves (POST .../ligar).
   REGRA: a chave so fica VERDE quando o RETORNO do PLC (ligada[]) confirma. O toque so "pede"; o estado vem da releitura.
   Estados (cores do medidor): verde = ligada (retorno) · cinza = desligada · amarela = desabilitada · contorno laranja = comando
   enviado e o retorno ainda nao confirmou (cbLigar != ligada, ou POST em voo) · tracejada vermelha = sem leitura do PLC.
   As regras de seguranca ficam no PLC e no Node-RED; aqui so se evita o toque que o fluxo ia recusar e se mostra o motivo devolvido.
   Sem servidor (pre-visualizacao, file://): dados de demonstracao e o TOQUE NAS CHAVES BLOQUEADO (nada e enviado). */
'use strict';
(function () {
  const SVG = '<svg viewBox="0 0 72 104"><rect class="sw-box" x="8" y="6" width="56" height="92" rx="10"/><g class="lv"><rect class="sw-lv" x="14" y="56" width="44" height="34" rx="7"/><line x1="24" y1="68" x2="48" y2="68" stroke="#fff" stroke-width="3" stroke-linecap="round"/><line x1="24" y1="76" x2="48" y2="76" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></svg>';
  const N = 13;   // chaves reais por banco (o PLC manda 16 posicoes; 3 sao reserva)
  let CFG, PREVIEW = false, msgT = null;
  const B = {};   // id -> {cfg, d (ultimo GET ou null), ts, erro, pend:{idx:t0}, busy}
  const fmtKw = n => String(n).replace('.', ',');

  /* dados de demonstracao (so pre-visualizacao) */
  const arr = (idx) => Array.from({ length: 16 }, (_, i) => idx.includes(i));
  const demo = id => ({
    habilitada: arr([...Array(N).keys()].filter(i => !(id === '56' && (i === 10 || i === 11)))),
    ligada: arr(id === '56' ? [0, 1, 2] : [0, 6]), cbLigar: arr(id === '56' ? [0, 1, 2, 3] : [0, 6]),
    bancoLigado: true, comEt200Ok: true, seletora: 'auto', respEcoOk: true
  });

  const semLeitura = b => !b.d || Date.now() - b.ts > CFG.parametros.semLeituraMs;
  const liberado = b => !!b.d && b.d.seletora === 'auto' && b.d.bancoLigado === true && b.d.comEt200Ok === true;
  const motivo = b => !b.d.comEt200Ok ? 'Banco ' + b.cfg.nome + ' sem comunicação PLC ↔ ET200: comando bloqueado.'
    : b.d.seletora !== 'auto' ? 'Banco ' + b.cfg.nome + ' em LOCAL (seletora em Manual): comando bloqueado. Gire a seletora para Auto (remoto).'
    : 'Banco ' + b.cfg.nome + ' desligado: "Liga Comando" precisa estar ligado antes de operar as chaves.';

  function msg(t) {
    const e = $('msg'); e.textContent = t; clearTimeout(msgT);
    if (t) msgT = setTimeout(() => { e.textContent = ''; }, CFG.parametros.mensagemMs);
  }
  /* estado visual de UMA chave (i = 0..12) */
  function estado(b, i) {
    if (semLeitura(b)) return 'unk';
    const d = b.d;
    if (d.habilitada[i] !== true) return 'dis';
    const pend = b.pend[i] !== undefined || d.cbLigar[i] !== d.ligada[i];
    return (d.ligada[i] ? 'on' : 'off') + (pend ? ' pend' : '');
  }
  function pinta(b) {
    const sem = semLeitura(b), d = b.d, lib = !sem && liberado(b);
    let soma = 0;
    b.tiles.forEach((t, i) => {
      const e = estado(b, i), cn = 'tile ' + e + (!sem && !lib && !e.startsWith('dis') ? ' blk' : '');
      if (t.className !== cn) t.className = cn;
      if (!sem && d.ligada[i] === true && d.habilitada[i] === true) soma += b.cfg.chavesKw[i];
      const tag = sem ? '?' : e === 'dis' ? 'DESAB.' : e.startsWith('on') ? 'LIGADA' : 'DESLIG.';
      if (t.lastChild.textContent !== tag) t.lastChild.textContent = tag;
    });
    b.elKw.firstChild.textContent = sem ? '— ' : fmtKw(soma) + ' ';
    const sel = sem ? null : d.seletora;
    b.elSel.textContent = 'Seletora: ' + (sem ? '—' : sel === 'auto' ? 'Automático' : sel === 'manual' ? 'Manual (local)' : 'sem sinal');
    b.elSel.className = 'ind sel ' + (sel === 'auto' ? 'ok' : sem ? '' : 'al');
    b.elLig.className = 'ind lc ' + (!sem && d.bancoLigado ? 'ok' : '') + (b.pendBanco ? ' pend' : '') + (sem ? ' unk' : '');
    if (window.TOTEM.dialogoChaves) window.TOTEM.dialogoChaves.atualiza();
  }
  async function le(b) {
    if (b.busy) return; b.busy = true;
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), CFG.parametros.timeoutGetMs);
      const r = await fetch('/api/chaves/' + b.cfg.rota, { cache: 'no-store', signal: c.signal }); clearTimeout(t);
      const j = await r.json().catch(() => null);
      if (r.ok && j && Array.isArray(j.habilitada)) { b.d = j; b.ts = Date.now(); b.erro = ''; } else b.erro = (j && j.erro) || 'erro ' + r.status;
    } catch (x) { b.erro = 'sem resposta'; }
    finally { b.busy = false; }
    pinta(b);
  }
  async function post(b, rota, corpo) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), CFG.parametros.timeoutPostMs);
    let r;
    try { r = await fetch('/api/chaves/' + b.cfg.rota + '/' + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: c.signal }); }
    catch (x) { throw new Error(x.name === 'AbortError' ? 'Sem resposta do PC BT2: comando sem confirmação, confira o estado antes de repetir.' : 'PC BT2 fora do ar ou sem rede.'); }
    finally { clearTimeout(t); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.ok !== true) throw new Error((j && j.erro) || 'O PLC não aceitou o comando (erro ' + r.status + ').');
    return j;
  }
  async function toque(b, i) {
    if (PREVIEW) return msg('Pré-visualização: toque nas chaves bloqueado.');
    if (semLeitura(b)) return msg('Sem leitura do PLC (' + b.cfg.nome + '): comando bloqueado.');
    if (b.pend[i] !== undefined) return;                                // ja ha comando em envio nesta chave (toque repetido)
    const d = b.d;
    if (d.habilitada[i] !== true) return msg('Chave ' + (i + 1) + ' desabilitada (habilite em ⚙ Chaves).');
    const quer = !(d.ligada[i] === true || d.cbLigar[i] === true);      // desligada -> liga; ligada ou comandada -> desliga
    if (quer && !liberado(b)) return msg(motivo(b));                    // desligar nunca e bloqueado pela tela
    b.pend[i] = Date.now(); pinta(b);
    try { await post(b, 'ligar', { indice: i + 1, ligar: quer }); msg(''); }
    catch (e) { msg(e.message); }
    finally { await le(b); delete b.pend[i]; pinta(b); }
  }
  /* Liga Comando = POST /banco {ligar}. So vale como ligado quando a releitura (bancoLigado) confirma. Ligar exige comunicacao 1515-ET200 e
     seletora em Auto (o fluxo e o PLC tambem recusam); desligar e sempre permitido. Na pre-visualizacao so simula na tela. */
  async function toqueBanco(b) {
    if (PREVIEW) { b.d.bancoLigado = !b.d.bancoLigado; pinta(b); return msg('Pré-visualização: Liga Comando simulado só na tela.'); }
    if (semLeitura(b)) return msg('Sem leitura do PLC (' + b.cfg.nome + '): comando bloqueado.');
    if (b.pendBanco) return;                                            // toque repetido enquanto envia
    const quer = b.d.bancoLigado !== true;
    if (quer && !liberado({ d: Object.assign({}, b.d, { bancoLigado: true }) })) return msg(motivo({ cfg: b.cfg, d: Object.assign({}, b.d, { bancoLigado: true }) }));
    b.pendBanco = Date.now(); pinta(b);
    try { await post(b, 'banco', { ligar: quer }); msg(''); }
    catch (e) { msg(e.message); }
    finally { await le(b); b.pendBanco = 0; pinta(b); }
  }
  function monta(b) {
    const c = b.cfg, box = document.createElement('div'); box.className = 'bk';
    box.innerHTML = '<div class="bkh"><h3>' + c.nome + '</h3><span class="ind sel">Seletora: —</span><button type="button" class="ind lc">Liga Comando</button><span class="kw"><b></b><small>kW ligados</small></span></div><div class="sw"></div>';
    const sw = box.querySelector('.sw'); b.tiles = [];
    c.chavesKw.forEach((kw, i) => {
      const t = document.createElement('div'); t.className = 'tile off'; t.dataset.b = c.id; t.dataset.i = i;
      t.innerHTML = '<span class="n">' + (i + 1) + '</span><div class="kw">' + fmtKw(kw) + ' kW</div>' + SVG + '<div class="tag">DESLIG.</div>';
      sw.appendChild(t); b.tiles.push(t);
    });
    b.elSel = box.querySelector('.sel'); b.elLig = box.querySelector('.lc'); b.elLig.dataset.b = c.id; b.elKw = box.querySelector('.kw');
    b.elKw.firstChild.textContent = '— ';
    return box;
  }
  window.TOTEM.chaves = {
    bancos: B, semLeitura, N,
    inicia(cfg) {
      CFG = cfg; PREVIEW = window.TOTEM.semServidor;
      const area = $('bancos'); area.innerHTML = '';
      cfg.bancos.forEach(c => { const b = B[c.id] = { cfg: c, d: null, ts: 0, erro: '', pend: {}, busy: false }; area.appendChild(monta(b)); });
      $('selo').hidden = !PREVIEW;
      area.addEventListener('click', e => {
        const l = e.target.closest('.lc'); if (l) return toqueBanco(B[l.dataset.b]);
        const t = e.target.closest('.tile'); if (t) toque(B[t.dataset.b], +t.dataset.i);
      });
      if (PREVIEW) { cfg.bancos.forEach(c => { B[c.id].d = demo(c.id); B[c.id].ts = Date.now() + 1e12; pinta(B[c.id]); }); return; }
      cfg.bancos.forEach(c => { pinta(B[c.id]); le(B[c.id]); setInterval(() => le(B[c.id]), cfg.parametros.pollMs); });
    },
    preview: () => PREVIEW, repinta: pinta, msg, post, le
  };
})();
