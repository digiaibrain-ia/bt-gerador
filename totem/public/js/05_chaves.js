/* 05_chaves.js — painel dos bancos BC56 e BC400: leitura (GET /api/chaves/{rota}) e toque nas chaves (POST .../ligar).
   REGRA: a chave so fica VERDE quando o RETORNO do PLC (ligada[]) confirma. O toque so "pede"; o estado vem da releitura.
   Estados (cores do medidor): verde = ligada (retorno) · cinza = desligada · amarela = desabilitada · contorno laranja = comando
   enviado e o retorno ainda nao confirmou (cbLigar != ligada, ou POST em voo) · tracejada vermelha = sem leitura do PLC.
   As regras de seguranca ficam no PLC e no Node-RED; aqui so se evita o toque que o fluxo ia recusar e se mostra o motivo devolvido.
   MODO LOCAL (cfg.chaves.modo = "local", padrao por enquanto — pedido do Reginaldo, 16/12/2026): as chaves funcionam SO NA TELA, com a animacao de ligar/desligar,
   sem ler o PLC, sem verificar comunicacao e sem enviar nada; um selo "SIMULACAO · SEM PLC" avisa que NAO comanda o banco real.
   Modo "plc" sem servidor (pre-visualizacao, file://): dados de demonstracao e o TOQUE NAS CHAVES BLOQUEADO (nada e enviado).
   ROTA DOS SINAIS (v0.2, pedido do Reginaldo, 16/12/2026): escolhida em ⚙ Chaves > "Rota dos sinais" entre as listadas em cfg.chaves.rotas:
     local = so animacao (sem rede) · teste = Node-RED DO TOTEM -> DBs de TESTE do PLC (/api-teste/..., fluxo "totem-chaves", bloco que copia cb -> sb)
     plc = PC BT2 (producao, /api/...; so aparece se constar em cfg.chaves.rotas, pede confirmacao). A tela de teste RECUSA a resposta se o fluxo nao for "totem-". */
'use strict';
(function () {
  const SVG = '<svg viewBox="0 0 72 104"><rect class="sw-box" x="8" y="6" width="56" height="92" rx="10"/><g class="lv"><rect class="sw-lv" x="14" y="56" width="44" height="34" rx="7"/><line x1="24" y1="68" x2="48" y2="68" stroke="#fff" stroke-width="3" stroke-linecap="round"/><line x1="24" y1="76" x2="48" y2="76" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></svg>';
  const N = 13;   // chaves reais por banco (o PLC manda 16 posicoes; 3 sao reserva)
  let CFG, PREVIEW = false, LOCAL = false, ROTA = 'local', msgT = null, timers = [];
  const NOMES_ROTA = { local: 'Simulação', teste: 'DB de teste', plc: 'PC BT2' };
  const base = () => (ROTA === 'teste' ? '/api-teste/chaves/' : '/api/chaves/');
  const alvoNome = () => (ROTA === 'teste' ? 'Node-RED do totem' : 'PC BT2');
  const B = {};   // id -> {cfg, d (ultimo GET ou null), ts, erro, pend:{idx:t0}, busy}
  const fmtKw = n => String(n).replace('.', ',');

  /* dados de demonstracao (so pre-visualizacao) */
  const arr = (idx) => Array.from({ length: 16 }, (_, i) => idx.includes(i));
  const demo = id => ({
    habilitada: arr([...Array(N).keys()].filter(i => !(id === '56' && (i === 10 || i === 11)))),
    ligada: arr(id === '56' ? [0, 1, 2] : [0, 6]), cbLigar: arr(id === '56' ? [0, 1, 2, 3] : [0, 6]),
    bancoLigado: true, comEt200Ok: true, seletora: 'auto', respEcoOk: true
  });

  /* estado do modo LOCAL: habilitadas lembradas neste navegador; tudo desligado; banco ligado e seletora Auto (sem PLC nao ha o que verificar) */
  const estadoLocal = c => {
    const salvo = window.TOTEM.le('chavesHab.' + c.id, null);
    return { habilitada: Array.from({ length: 16 }, (_, i) => i < N && !(Array.isArray(salvo) && salvo[i] === false)),
      ligada: Array(16).fill(false), cbLigar: Array(16).fill(false), bancoLigado: true, comEt200Ok: true, seletora: 'auto', respEcoOk: true };
  };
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
    const gen = b.gen;                                                 // se a rota mudar durante a leitura, o resultado e descartado
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), CFG.parametros.timeoutGetMs);
      const r = await fetch(base() + b.cfg.rota, { cache: 'no-store', signal: c.signal }); clearTimeout(t);
      const j = await r.json().catch(() => null);
      if (gen !== b.gen) return;
      if (ROTA === 'teste' && r.ok && j && !String(j.flow || '').startsWith('totem-')) b.erro = 'rota de teste respondeu um fluxo que não é do totem: bloqueado';   // guarda contra apontar o teste para a producao
      else if (r.ok && j && Array.isArray(j.habilitada)) { b.d = j; b.ts = Date.now(); b.erro = ''; } else b.erro = (j && j.erro) || 'erro ' + r.status;
    } catch (x) { if (gen === b.gen) b.erro = 'sem resposta'; }
    finally { b.busy = false; }
    if (gen === b.gen) { if (b.erro && b.erro !== b.erroMostrado) msg(b.cfg.nome + ': ' + b.erro); b.erroMostrado = b.erro; pinta(b); }
  }
  async function post(b, rota, corpo) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), CFG.parametros.timeoutPostMs);
    let r;
    try { r = await fetch(base() + b.cfg.rota + '/' + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: c.signal }); }
    catch (x) { throw new Error(x.name === 'AbortError' ? 'Sem resposta do ' + alvoNome() + ': comando sem confirmação, confira o estado antes de repetir.' : alvoNome() + ' fora do ar ou sem rede.'); }
    finally { clearTimeout(t); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.ok !== true) throw new Error((j && j.erro) || 'O PLC não aceitou o comando (erro ' + r.status + ').');
    return j;
  }
  /* MODO LOCAL: so animacao. O "comando" (cbLigar) muda na hora e o "retorno" (ligada) depois de atrasoSimMs, como no PLC: laranja -> verde. */
  function toqueLocal(b, i) {
    const d = b.d;
    if (b.pend[i] !== undefined) return;                                // toque repetido durante a animacao
    if (d.habilitada[i] !== true) return msg('Chave ' + (i + 1) + ' desabilitada (habilite em ⚙ Chaves).');
    const quer = !(d.ligada[i] === true || d.cbLigar[i] === true);
    if (quer && d.bancoLigado !== true) return msg('Banco ' + b.cfg.nome + ' desligado: ligue o "Liga Comando" antes de operar as chaves.');
    msg(''); b.pend[i] = Date.now(); d.cbLigar[i] = quer; pinta(b);
    setTimeout(() => { d.ligada[i] = quer; delete b.pend[i]; pinta(b); }, CFG.parametros.atrasoSimMs);
  }
  async function toque(b, i) {
    if (PREVIEW) return msg('Pré-visualização: toque nas chaves bloqueado.');
    if (LOCAL) return toqueLocal(b, i);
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
    if (LOCAL) {                                                          // simulado: desligar o banco derruba as chaves, como no PLC
      b.d.bancoLigado = !b.d.bancoLigado; msg('');
      if (!b.d.bancoLigado) { b.d.cbLigar.fill(false); b.d.ligada.fill(false); b.pend = {}; }
      return pinta(b);
    }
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
  /* troca a rota dos sinais: descarta o estado anterior, para os GETs e recomeca (local = animacao; teste/plc = le pelo proxy) */
  function aplicaRota(r) {
    timers.forEach(clearInterval); timers = [];
    ROTA = r; LOCAL = r === 'local'; PREVIEW = !LOCAL && window.TOTEM.semServidor;
    window.TOTEM.salva('rota', r);
    CFG.bancos.forEach(c => {
      const b = B[c.id]; b.gen = (b.gen || 0) + 1; b.d = null; b.ts = 0; b.erro = ''; b.pend = {}; b.pendBanco = 0; b.busy = false;
      if (LOCAL) { b.d = estadoLocal(c); b.ts = Date.now() + 1e12; }
      else if (PREVIEW) { b.d = demo(c.id); b.ts = Date.now() + 1e12; }
      pinta(b);
      if (!LOCAL && !PREVIEW) { le(b); timers.push(setInterval(() => le(b), CFG.parametros.pollMs)); }
    });
    const selo = $('selo');
    selo.hidden = r === 'plc' && !PREVIEW;
    selo.textContent = PREVIEW ? 'PRÉ-VISUALIZAÇÃO' : r === 'local' ? 'SIMULAÇÃO · SEM PLC' : r === 'teste' ? 'TESTE · DB DO TOTEM' : '';
    msg('');
    if (window.TOTEM.dialogoChaves) window.TOTEM.dialogoChaves.atualiza();
  }
  const rotasPermitidas = cfg => (cfg.chaves && Array.isArray(cfg.chaves.rotas) && cfg.chaves.rotas.length ? cfg.chaves.rotas : ['local']).filter(r => NOMES_ROTA[r]);
  window.TOTEM.chaves = {
    bancos: B, semLeitura, N,
    inicia(cfg) {
      CFG = cfg;
      const perm = rotasPermitidas(cfg), salva = window.TOTEM.le('rota', null), padrao = (cfg.chaves || {}).modo;
      const inicial = perm.includes(salva) ? salva : perm.includes(padrao) ? padrao : perm[0];
      const area = $('bancos'); area.innerHTML = '';
      cfg.bancos.forEach(c => { const b = B[c.id] = { cfg: c, d: null, ts: 0, erro: '', pend: {}, busy: false, gen: 0 }; area.appendChild(monta(b)); });
      area.addEventListener('click', e => {
        const l = e.target.closest('.lc'); if (l) return toqueBanco(B[l.dataset.b]);
        const t = e.target.closest('.tile'); if (t) toque(B[t.dataset.b], +t.dataset.i);
      });
      aplicaRota(inicial);
    },
    rota: () => ROTA, rotas: () => rotasPermitidas(CFG), nomesRota: NOMES_ROTA, trocaRota: aplicaRota,
    preview: () => PREVIEW, local: () => LOCAL, preview_ou_local: () => PREVIEW || LOCAL, repinta: pinta, msg, post, le
  };
})();
