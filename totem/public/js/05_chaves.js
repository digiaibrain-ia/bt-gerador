/* 05_chaves.js — painel dos bancos (BC56 e BC400, definidos em bancos/bc56.json e bc400.json), estrutura igual a do projeto principal:
   CB (comando) · SB (retorno) · habilitar/desabilitar, por chave, em um DB do PLC 1500 de ensaio (db3950 BC56 · db3960 BC400).
   Tocar na chave escreve o CB; o FB950 do PLC copia o CB para o SB; a tela so mostra VERDE quando o SB (retorno) confirma. (Reginaldo, 17/12/2026.)
   ROTAS (botao unico na barra do banco: Demo | PLC 1500 | PLC 1200 (so visual); cfg.chaves.rotas):
     local = so animacao na tela (sem rede, selo "DEMO"): laranja ~0,6 s e depois verde; Liga Comando/Seletora simulados; habilitar so da tela.
     plc   = PLC 1500 de ensaio, pelo Node-RED do totem: GET /api-teste/totem/bcXX (cb, sb, hab) · POST .../chave {indice, ligar} · POST .../habilitar {indice, habilitada}.
             Sem bit de "banco ligado"/"seletora" no DB (bancos/*.json: plc.bancoLigado/seletoraAuto = null) esses dois indicadores ficam ocultos.
   Estados (cores do medidor): verde = SB ligado · cinza = desligado · amarela = desabilitada (hab do PLC) · contorno laranja = CB enviado, SB ainda nao confirmou
   · tracejada vermelha = sem leitura do PLC.
   Sem servidor (arquivo aberto direto, file://) na rota plc: so demonstracao, toque bloqueado.
   MULTITOQUE: o toque na chave e tratado por dedo (pointerdown), entao varias chaves podem ser acionadas ao mesmo tempo (se a tela touch for multitoque). */
'use strict';
(function () {
  const SVG = '<svg viewBox="0 0 72 104"><rect class="sw-box" x="8" y="6" width="56" height="92" rx="10"/><g class="lv"><rect class="sw-lv" x="14" y="56" width="44" height="34" rx="7"/><line x1="24" y1="68" x2="48" y2="68" stroke="#fff" stroke-width="3" stroke-linecap="round"/><line x1="24" y1="76" x2="48" y2="76" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></svg>';
  const N = 13;   // chaves reais por banco (o DB tem 16 bits; 3 sao reserva)
  const NOMES_ROTA = { local: 'Demo', plc: 'PLC 1500' };
  const EM_BREVE = [{ id: 'plc1200', nome: 'PLC 1200' }];   // so visual por enquanto (o totem ficara flexivel depois): aparece no menu, nao seleciona
  let CFG, ROTA = 'local', LOCAL = true, PREVIEW = false, msgT = null, timers = [];
  const B = {};   // id -> {cfg, hab[16], d (estado atual) | null, ts, erro, pend:{idx:t0}, busy, gen}
  const LG = (c, t, a, r, d) => { if (window.TOTEM.log) window.TOTEM.log.reg(c, t, a, r, d); };
  const fmtKw = n => String(n).replace('.', ',');
  const falsos = () => Array(16).fill(false);

  /* simulacao: "habilitada" guardada neste navegador (no PLC ela vem do DB: setup.habilitada) */
  const habLocal = c => { const s = window.TOTEM.le('chavesHab.' + c.id, null); return Array.from({ length: 16 }, (_, i) => i < N && !(Array.isArray(s) && s[i] === false)); };
  const montaD = (hab, cb, sb) => ({ habilitada: hab, ligada: sb, cbLigar: cb, bancoLigado: true, comEt200Ok: true, seletora: 'auto' });
  const demo = c => {                                                        // so pre-visualizacao: 3 ligadas, 1 com CB sem SB (laranja), 2 desabilitadas
    const liga = (c.id === '56' ? [0, 1, 2] : [0, 6]), arr = idx => Array.from({ length: 16 }, (_, i) => idx.includes(i));
    return montaD(arr([...Array(N).keys()].filter(i => !(c.id === '56' && (i === 10 || i === 11)))), arr(c.id === '56' ? [0, 1, 2, 3] : liga), arr(liga));
  };

  const semLeitura = b => !b.d || Date.now() - b.ts > CFG.parametros.semLeituraMs;
  const liberado = b => !!b.d && b.d.bancoLigado === true;                                   // so a simulacao tem "banco ligado"
  const base = () => '/api-teste/totem/';

  function msg(t) {
    const e = $('msg'); e.textContent = t; clearTimeout(msgT);
    if (t) msgT = setTimeout(() => { e.textContent = ''; }, CFG.parametros.mensagemMs);
  }
  function estado(b, i) {
    if (semLeitura(b)) return 'unk';
    if (b.hab[i] !== true) return 'dis';
    const d = b.d, pend = b.pend[i] !== undefined || d.cbLigar[i] !== d.ligada[i];   // CB != SB: comando enviado, retorno ainda nao confirmou
    if (b.nc[i] !== undefined && d.cbLigar[i] === d.ligada[i]) delete b.nc[i];       // o retorno enfim bateu com o comando: sai do "nao confirmado"
    return (d.ligada[i] ? 'on' : 'off') + (b.nc[i] !== undefined ? ' nc' : pend ? ' pend' : '');
  }
  function pinta(b) {
    const sem = semLeitura(b), d = b.d, lib = !sem && liberado(b);
    let soma = 0;
    b.tiles.forEach((t, i) => {
      const e = estado(b, i), cn = 'tile ' + e + (!sem && !lib && !e.startsWith('dis') ? ' blk' : '');
      if (t.className !== cn) t.className = cn;
      if (!sem && d.ligada[i] === true && b.hab[i] === true) soma += b.cfg.chavesKw[i];
      const tag = sem ? '?' : e === 'dis' ? 'DESAB.' : e.includes(' nc') ? 'NÃO CONF.' : e.startsWith('on') ? 'LIGADA' : 'DESLIG.';
      if (t.lastChild.textContent !== tag) t.lastChild.textContent = tag;
    });
    b.elKw.firstChild.textContent = sem ? '— ' : fmtKw(soma) + ' ';
    b.box.classList.toggle('sembits', !LOCAL && b.cfg.plc.bancoLigado == null);            // sem bit de banco/seletora no DB: indicadores ocultos
    b.elSel.textContent = 'Seletora: Automático'; b.elSel.className = 'ind sel ok';
    b.elLig.className = 'ind lc ' + (!sem && d.bancoLigado ? 'ok' : '') + (sem ? ' unk' : '');
    if (window.TOTEM.dialogoChaves) window.TOTEM.dialogoChaves.atualiza();
  }
  async function le(b) {
    if (b.busy && Date.now() - b.busyDesde < CFG.parametros.timeoutGetMs + 2000) return;      // leitura em andamento (se passar do limite, e considerada presa e recomeca)
    b.busy = true; b.busyDesde = Date.now();
    const gen = b.gen;                                                 // se a rota mudar durante a leitura, o resultado e descartado
    let t = null;
    try {
      const c = new AbortController(); t = setTimeout(() => c.abort(), CFG.parametros.timeoutGetMs);   // o limite vale ate o CORPO da resposta chegar (antes parava nos cabecalhos)
      const r = await fetch(base() + b.cfg.rota, { cache: 'no-store', signal: c.signal });
      const j = await r.json().catch(() => null);
      if (gen !== b.gen) return;
      if (r.ok && j && j.ok === true && [j.cb, j.sb, j.hab].every(Array.isArray)) { b.hab = j.hab.slice(); b.d = montaD(b.hab, j.cb.slice(), j.sb.slice()); b.ts = Date.now(); b.erro = ''; } else b.erro = (j && j.erro) || 'erro ' + r.status;
    } catch (x) { if (gen === b.gen) b.erro = 'sem resposta'; }
    finally { clearTimeout(t); b.busy = false; }
    if (gen === b.gen) { if (b.erro !== b.erroMostrado) LG('leitura', 'comunicacao', b.cfg.nome + ': ' + (b.erro ? 'leitura do PLC FALHOU — ' + b.erro : 'leitura do PLC voltou ao normal'), b.erro ? 'falha' : 'ok', { erro: b.erro || null });
      if (b.erro && b.erro !== b.erroMostrado) msg(b.cfg.nome + ': ' + b.erro); b.erroMostrado = b.erro; pinta(b); }
  }
  async function post(b, rota, corpo) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), CFG.parametros.timeoutPostMs);
    let r;
    try { r = await fetch(base() + b.cfg.rota + '/' + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: c.signal }); }
    catch (x) { throw new Error(x.name === 'AbortError' ? 'Sem resposta do Node-RED do totem: comando sem confirmação, confira o estado antes de repetir.' : 'Node-RED do totem fora do ar ou sem rede.'); }
    finally { clearTimeout(t); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.ok !== true) throw new Error((j && j.erro) || 'O PLC não aceitou o comando (erro ' + r.status + ').');
    return j;               // 202 + pendente:true = o PLC manteve o comando, mas o retorno (SB) so atrasou (a tela segue lendo)
  }
  /* SIMULACAO: o "comando" (cbLigar) muda na hora e o "retorno" (ligada) depois de atrasoSimMs: laranja -> verde. */
  function toqueLocal(b, i) {
    const d = b.d;
    if (b.pend[i] !== undefined) return;                                // toque repetido durante a animacao
    if (b.hab[i] !== true) return msg('Chave ' + (i + 1) + ' desabilitada (habilite em ⚙ Chaves).');
    const quer = !(d.ligada[i] === true || d.cbLigar[i] === true);
    if (quer && d.bancoLigado !== true) return msg('Banco ' + b.cfg.nome + ' desligado: ligue o "Liga Comando" antes de operar as chaves.');
    msg(''); b.pend[i] = Date.now(); d.cbLigar[i] = quer; pinta(b);
    setTimeout(() => { d.ligada[i] = quer; delete b.pend[i]; pinta(b); }, CFG.parametros.atrasoSimMs);
  }
  async function toque(b, i) {
    if (PREVIEW) return msg('Pré-visualização: toque nas chaves bloqueado.');
    const nome = 'BC' + b.cfg.id + ' chave ' + (i + 1);
    if (LOCAL) return toqueLocal(b, i);
    if (semLeitura(b)) { LG('chaves', 'bloqueio', nome + ': comando bloqueado, sem leitura do PLC', 'aviso', { idadeMs: b.ts ? Date.now() - b.ts : null }); return msg('Sem leitura do PLC (' + b.cfg.nome + '): comando bloqueado.'); }
    if (b.pend[i] !== undefined) { LG('chaves', 'bloqueio', nome + ': toque ignorado, comando ainda em envio há ' + (Date.now() - b.pend[i]) + ' ms', 'aviso'); return; }
    if (b.hab[i] !== true) return msg('Chave ' + (i + 1) + ' desabilitada (habilite em ⚙ Chaves).');
    if (b.nc[i] !== undefined) {                                        // "nao confirmado": reler o estado ANTES de aceitar novo toque
      await le(b);
      if (b.nc[i] !== undefined && b.d && b.d.cbLigar[i] !== b.d.ligada[i]) {
        /* Continua diferente (cb != sb). NAO trava a chave para sempre: o toque reenvia DESLIGAR (a conta abaixo da DESLIGAR sempre que cb ou sb estiver ligado),
           que e o sentido seguro e a unica forma de rearmar a chave. */
        LG('chaves', 'comando', nome + ': NÃO CONFIRMADA (cb ' + b.d.cbLigar[i] + ', sb ' + b.d.ligada[i] + '): toque reenvia DESLIGAR (sentido seguro)', 'aviso');
        msg('Chave ' + (i + 1) + ': sem confirmação do PLC. Reenviando DESLIGAR (estado seguro).');
      }
      delete b.nc[i];
    }
    const quer = !(b.d.ligada[i] === true || b.d.cbLigar[i] === true);   // desligada -> liga; SB ligado ou CB enviado -> desliga
    b.pend[i] = Date.now(); pinta(b);
    const pendentes = Object.keys(b.pend).length, t0 = b.pend[i], rot = quer ? 'LIGAR' : 'DESLIGAR';
    LG('chaves', 'comando', nome + ': enviando ' + rot + ' (' + pendentes + ' em envio neste banco)', 'info', { ligar: quer, pendentes });
    try {
      const j = await post(b, 'chave', { indice: i + 1, ligar: quer }); msg('');
      if (j.pendente) {                                                // o PLC manteve o CB, o SB ainda nao veio: segue lendo ate confirmar ou esgotar confirmaMs
        msg('Chave ' + (i + 1) + ': aguardando o retorno (SB) do PLC…');
        LG('chaves', 'comando', nome + ': ' + rot + ' PENDENTE, o retorno (SB) ainda não confirmou (cb ' + j.cb + ', sb ' + j.sb + ')', 'aviso', { ms: Date.now() - t0, cb: j.cb, sb: j.sb });
        const lim = Date.now() + (CFG.parametros.confirmaMs || 8000);
        while (Date.now() < lim) { await new Promise(r => setTimeout(r, 600)); await le(b); if (b.d && b.d.ligada[i] === quer && b.d.cbLigar[i] === quer) break; }
        if (b.d && b.d.ligada[i] === quer && b.d.cbLigar[i] === quer) { msg(''); LG('chaves', 'comando', nome + ': ' + rot + ' CONFIRMADO tarde, em ' + (Date.now() - t0) + ' ms', 'ok', { ms: Date.now() - t0 }); }
        else { b.nc[i] = Date.now(); msg('Chave ' + (i + 1) + ': NÃO CONFIRMADA pelo PLC (' + rot.toLowerCase() + '). O retorno (SB) não acompanhou o comando: confira a chave no banco.'); LG('chaves', 'comando', nome + ': ' + rot + ' NÃO CONFIRMADO após ' + (Date.now() - t0) + ' ms (cb ' + (b.d && b.d.cbLigar[i]) + ', sb ' + (b.d && b.d.ligada[i]) + ')', 'falha', { ms: Date.now() - t0 }); }
      } else LG('chaves', 'comando', nome + ': ' + rot + ' CONFIRMADO pelo retorno (SB) em ' + (Date.now() - t0) + ' ms', 'ok', { ms: Date.now() - t0 });
    } catch (e) { msg(e.message); LG('chaves', 'comando', nome + ': ' + rot + ' NÃO confirmado: ' + e.message, 'falha', { ms: Date.now() - t0 }); }
    finally { await le(b); delete b.pend[i]; pinta(b); }
  }
  /* Liga Comando: so na simulacao (o DB nao tem esse bit). Desligar o banco derruba as chaves, como faria o PLC. */
  function toqueBanco(b) {
    if (PREVIEW || !LOCAL) return;
    b.d.bancoLigado = !b.d.bancoLigado; msg('');
    if (!b.d.bancoLigado) { b.d.cbLigar.fill(false); b.d.ligada.fill(false); b.pend = {}; }
    pinta(b);
  }
  /* habilitar/desabilitar. Simulacao/pre-visualizacao: so na tela (lembrado neste navegador). Rota plc: grava setup.habilitada no DB e confere pela releitura
     (o FB derruba o CB de chave desabilitada). */
  async function habSet(b, i, quer) {
    if (LOCAL || PREVIEW) {
      b.hab[i] = quer; if (LOCAL) window.TOTEM.salva('chavesHab.' + b.cfg.id, b.hab.slice(0, N));
      if (!quer && b.d) { b.d.cbLigar[i] = false; b.d.ligada[i] = false; delete b.pend[i]; }
      return pinta(b);
    }
    if (semLeitura(b)) return msg('Sem leitura do PLC (' + b.cfg.nome + '): não é possível alterar.');
    try { await post(b, 'habilitar', { indice: i + 1, habilitada: quer }); msg(''); LG('chaves', 'habilitar', 'BC' + b.cfg.id + ' chave ' + (i + 1) + ': ' + (quer ? 'HABILITADA' : 'DESABILITADA'), 'ok'); } catch (e) { msg(e.message); LG('chaves', 'habilitar', 'BC' + b.cfg.id + ' chave ' + (i + 1) + ': falhou — ' + e.message, 'falha'); }
    await le(b);
  }
  function monta(b) {
    const c = b.cfg, box = document.createElement('div'); box.className = 'bk'; b.box = box;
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
  /* troca a rota: descarta o estado anterior, para os GETs e recomeca */
  function aplicaRota(r) {
    timers.forEach(clearInterval); timers = [];
    ROTA = r; LOCAL = r === 'local'; if (window.TOTEM.log) { window.TOTEM.log.contexto({ rota: r }); LG('sistema', 'rota', 'Rota: ' + NOMES_ROTA[r], 'info'); } PREVIEW = !LOCAL && window.TOTEM.semServidor;
    CFG.bancos.forEach(c => {
      const b = B[c.id]; b.gen += 1; b.d = null; b.ts = 0; b.erro = ''; b.erroMostrado = ''; b.pend = {}; b.nc = {}; b.busy = false;
      if (LOCAL) { b.hab = habLocal(c); b.d = montaD(b.hab, falsos(), falsos()); b.ts = Date.now() + 1e12; }
      else if (PREVIEW) { b.d = demo(c); b.hab = b.d.habilitada; b.ts = Date.now() + 1e12; }
      pinta(b);
      if (!LOCAL && !PREVIEW) {
        le(b); timers.push(setInterval(() => le(b), CFG.parametros.pollMs));
        /* VIGIA DA LEITURA: a tela so era repintada quando uma leitura TERMINAVA; se a leitura parasse (rede, Node-RED, aba em segundo plano), ficava a ultima imagem
           (chave "ligada" falsa) sem aviso. Agora repinta todo segundo: passou semLeituraMs sem leitura nova = chave tracejada vermelha (sem leitura). */
        timers.push(setInterval(() => { const sem = semLeitura(b); if (sem !== !!b.semLog) { b.semLog = sem; LG('leitura', 'comunicacao', b.cfg.nome + (sem ? ': SEM LEITURA do PLC ha ' + Math.round((Date.now() - b.ts) / 1000) + ' s (tela mostra "sem leitura")' : ': leitura do PLC voltou'), sem ? 'falha' : 'ok', { idadeMs: Date.now() - b.ts }); } pinta(b); }, 1000));
      }
    });
    marcaRota();
    const selo = $('selo');
    selo.textContent = PREVIEW ? 'PRÉ-VISUALIZAÇÃO' : LOCAL ? 'DEMO · SEM PLC' : NOMES_ROTA[r];
    msg('');
    if (window.TOTEM.dialogoChaves) window.TOTEM.dialogoChaves.atualiza();
  }
  /* UM botao na barra do banco, que nasce em "DEMO". Ao clicar abre a lista: Demo · PLC 1500 · PLC 1200 (so visual, "em breve"). */
  function marcaRota() {
    const bt = $('rotaBtn'); if (!bt) return;
    bt.textContent = NOMES_ROTA[ROTA] + ' ▾'; bt.classList.toggle('plc', ROTA !== 'local');
    document.querySelectorAll('#rotaMenu [data-r]').forEach(x => x.classList.toggle('a', x.dataset.r === ROTA));
  }
  function montaToggle(cfg) {
    const box = $('rotaTog'), itens = rotasPermitidas(cfg);
    box.innerHTML = '<button type="button" id="rotaBtn" aria-haspopup="menu" aria-expanded="false"></button><div id="rotaMenu" role="menu" hidden>' +
      itens.map(r => '<button type="button" role="menuitem" data-r="' + r + '">' + NOMES_ROTA[r] + '</button>').join('') +
      EM_BREVE.map(x => '<button type="button" role="menuitem" class="soon" disabled aria-disabled="true" data-x="' + x.id + '">' + x.nome + ' <small>em breve</small></button>').join('') + '</div>';
    const menu = $('rotaMenu'), btn = $('rotaBtn'), fecha = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); };
    document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) fecha(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecha(); });
    menu.onclick = e => {
      const x = e.target.closest('button[data-r]'); if (!x) return; fecha(); if (x.dataset.r === ROTA) return;
      aplicaRota(x.dataset.r);
      if (x.dataset.r !== 'local' && window.TOTEM.semServidor) msg('PLC indisponível aqui: a página foi aberta direto do arquivo. Abra http://127.0.0.1:8088 (servidor do totem).');
    };
    marcaRota();
  }
  const rotasPermitidas = cfg => (cfg.chaves && Array.isArray(cfg.chaves.rotas) && cfg.chaves.rotas.length ? cfg.chaves.rotas : ['local']).filter(r => NOMES_ROTA[r]);

  window.TOTEM.chaves = {
    bancos: B, semLeitura, N,
    inicia(cfg) {
      CFG = cfg;
      const perm = rotasPermitidas(cfg), padrao = (cfg.chaves || {}).modo;
      const inicial = perm.includes(padrao) ? padrao : perm[0];   // sempre nasce em Demo (cfg.chaves.modo); nao lembra a ultima rota
      const area = $('bancos'); area.innerHTML = '';
      cfg.bancos.forEach(c => { const b = B[c.id] = { cfg: c, hab: habLocal(c), d: null, ts: 0, erro: '', pend: {}, nc: {}, busy: false, gen: 0 }; area.appendChild(monta(b)); });
      area.addEventListener('click', e => { const l = e.target.closest('.lc'); if (l) toqueBanco(B[l.dataset.b]); });
      /* CHAVES: cada dedo e tratado no proprio "pointerdown" (nao no "click"), para que 2, 3 ou mais chaves possam ser tocadas AO MESMO TEMPO
         (multitoque; depende da tela touch suportar multitoque). O trava por chave (pend) evita comando duplicado no mesmo tile. */
      area.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;     // mouse: so o botao esquerdo (o direito nao aciona nada)
        const t = e.target.closest('.tile'); if (t) { e.preventDefault(); toque(B[t.dataset.b], +t.dataset.i); }
      });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !LOCAL && !PREVIEW) Object.values(B).forEach(b => le(b)); });   // volta a aba: le ja, sem esperar o relogio
      montaToggle(cfg);
      aplicaRota(inicial);
    },
    rota: () => ROTA, rotas: () => rotasPermitidas(CFG), nomesRota: NOMES_ROTA, trocaRota: aplicaRota,
    local: () => LOCAL, preview: () => PREVIEW, repinta: pinta, habSet, msg, le
  };
})();
