/* 03_log.js — registro (log) do totem, para achar travamentos. SO OBSERVA: nunca comanda chave, PLC nem rede.
   Guarda os eventos neste navegador (localStorage, sobrevive a F5 e a travada) e os envia ao gerenciador (logs.html) pelo BroadcastChannel.
   O que registra: toques nas chaves (e quanto a tela demorou a reagir), cada POST ao Node-RED (ms) e GET lento/com falha, travadas do navegador
   (tarefa longa, atraso do relogio, quadro sem desenhar), erros de JavaScript, rede, aba escondida, e "a sessao anterior nao fechou" (travou/foi desligada).
   Formato do evento igual ao gerenciador do medidor: {sessao,n,t,app:'totem',card,tipo,acao,res,det,v}. res: ok | info | aviso | falha. */
'use strict';
(function () {
  const LS = 'totem.log.v1', LS_VIVO = 'totem.log.vivo', MAX = 4000, SALVA_N = 1500;
  const sessao = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const ev = []; let n = 0, sujo = false, canal = null, ctx = { rota: '?', ver: '?' };
  const num = { toques: 0, post: 0, get: 0, getLento: 0, falhas: 0, travadas: 0 };
  try { if ('BroadcastChannel' in window) canal = new BroadcastChannel('bt2-dev-obs'); } catch (e) { /* sem canal: so localStorage */ }

  function reg(card, tipo, acao, res, det) {
    const e = { sessao, n: ++n, t: new Date().toISOString(), app: 'totem', card, tipo, acao: String(acao), res: res || 'info', det: det || null, v: ctx.ver, modo: ctx.rota };
    ev.push(e); if (ev.length > MAX) ev.splice(0, ev.length - MAX);
    if (e.res === 'falha') num.falhas++;
    sujo = true;
    try { if (canal) canal.postMessage({ k: 'ev', e }); } catch (x) { /* canal fechado */ }
    return e;
  }
  function salva() {
    if (!sujo) return; sujo = false;
    const corpo = k => JSON.stringify({ v: 1, ev: ev.slice(-k) });
    try { localStorage.setItem(LS, corpo(SALVA_N)); } catch (e) { try { localStorage.setItem(LS, corpo(400)); } catch (e2) { /* sem armazenamento */ } }
  }
  const viva = () => { try { localStorage.setItem(LS_VIVO, JSON.stringify({ sessao, ts: Date.now(), limpo: false, n })); } catch (e) { /* ok */ } };
  const fecha = () => { try { localStorage.setItem(LS_VIVO, JSON.stringify({ sessao, ts: Date.now(), limpo: true, n })); } catch (e) { /* ok */ } salva(); };

  /* sessao anterior: se nao fechou direito, a tela travou (ou a energia caiu) */
  try {
    const a = JSON.parse(localStorage.getItem(LS_VIVO) || 'null');
    if (a && a.limpo === false) reg('sistema', 'sessao', 'A sessão anterior (' + a.sessao + ') NÃO fechou: travou, foi derrubada ou o equipamento desligou. Último sinal de vida há ' + Math.round((Date.now() - a.ts) / 1000) + ' s.', 'falha', { sessaoAnterior: a.sessao, ultimoSinal: new Date(a.ts).toISOString(), eventosAnterior: a.n });
  } catch (e) { /* ok */ }

  /* travadas: atraso do relogio (o JavaScript ficou ocupado ou o navegador parou) e quadro sem desenhar */
  let ult = performance.now(), maxLag = 0, ignoraAte = 0;
  /* aba escondida/minimizada: o Edge atrasa os relogios de proposito (~1 s). Isso NAO e travada: nao registra e recomeca a medir ao voltar. */
  document.addEventListener('visibilitychange', () => { ult = performance.now(); ignoraAte = ult + 1500; });
  setInterval(() => {
    const agora = performance.now(), lag = agora - ult - 250; ult = agora;
    if (document.visibilityState !== 'visible' || agora < ignoraAte) return;
    if (lag > maxLag) maxLag = lag;
    if (lag > 300) { num.travadas++; reg('nav', 'travada', 'Tela parada por ' + Math.round(lag) + ' ms (relógio atrasou)', lag > 1500 ? 'falha' : 'aviso', { atrasoMs: Math.round(lag), visivel: document.visibilityState }); }
  }, 250);
  try {
    new PerformanceObserver(l => l.getEntries().forEach(x => { if (x.duration >= 200) reg('nav', 'tarefa-longa', 'Tarefa longa de JavaScript: ' + Math.round(x.duration) + ' ms', x.duration > 1000 ? 'falha' : 'aviso', { ms: Math.round(x.duration), inicio: Math.round(x.startTime) }); })).observe({ entryTypes: ['longtask'] });
  } catch (e) { /* navegador sem longtask */ }

  /* erros, rede, aba */
  window.addEventListener('error', e => reg('nav', 'erro-js', 'Erro de JavaScript: ' + e.message, 'falha', { arquivo: (e.filename || '').split('/').pop(), linha: e.lineno, coluna: e.colno }));
  window.addEventListener('unhandledrejection', e => reg('nav', 'erro-js', 'Promessa recusada: ' + (e.reason && e.reason.message || e.reason), 'falha', null));
  window.addEventListener('offline', () => reg('nav', 'rede', 'Navegador ficou OFFLINE', 'falha'));
  window.addEventListener('online', () => reg('nav', 'rede', 'Navegador voltou ONLINE', 'ok'));
  document.addEventListener('visibilitychange', () => reg('nav', 'aba', 'Aba ' + (document.visibilityState === 'hidden' ? 'ESCONDIDA' : 'visível'), 'info'));
  window.addEventListener('pagehide', fecha);

  /* fetch: POST sempre; GET so se lento (>800 ms) ou com falha (a leitura de 1 s nao lota o log; vira contagem no pulso) */
  const f0 = window.fetch.bind(window);
  window.fetch = function (url, op) {
    const m = ((op && op.method) || 'GET').toUpperCase(), u = String(url), t0 = performance.now(), api = u.indexOf('/api') >= 0;
    const p = f0(url, op);
    if (!api) return p;
    if (m === 'GET') num.get++; else num.post++;
    const corpo = op && op.body ? String(op.body).slice(0, 80) : null;
    return p.then(r => {
      const ms = Math.round(performance.now() - t0);
      if (m !== 'GET') reg('rede', 'http', m + ' ' + u.replace('/api-teste/totem/', '') + ' → ' + r.status + ' (' + ms + ' ms)', r.ok ? (ms > 2500 ? 'aviso' : 'ok') : 'falha', { ms, status: r.status, corpo });
      else if (!r.ok) reg('rede', 'http', 'GET ' + u + ' → ' + r.status + ' (' + ms + ' ms)', 'falha', { ms, status: r.status });
      else if (ms > 800) { num.getLento++; reg('rede', 'http', 'GET lento ' + u + ' (' + ms + ' ms)', 'aviso', { ms }); }
      return r;
    }, e => {
      reg('rede', 'http', m + ' ' + u + ' SEM RESPOSTA: ' + (e.name === 'AbortError' ? 'tempo esgotado (abortado)' : e.message) + ' (' + Math.round(performance.now() - t0) + ' ms)', 'falha', { ms: Math.round(performance.now() - t0), erro: e.name, corpo });
      throw e;
    });
  };

  /* toque: tempo ate a tela desenhar a reacao (2 quadros). Mede o "congelamento" visto pelo operador. */
  document.addEventListener('pointerdown', e => {
    const t = e.target.closest && e.target.closest('.tile'); if (!t) return;
    num.toques++; const t0 = performance.now(), cls0 = t.className, ativos = (window.__dedos = (window.__dedos || 0) + 1);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const ms = Math.round(performance.now() - t0);
      reg('chaves', 'toque', 'Toque BC' + t.dataset.b + ' chave ' + (+t.dataset.i + 1) + ' (' + e.pointerType + ') · tela reagiu em ' + ms + ' ms', ms > 500 ? 'falha' : ms > 150 ? 'aviso' : 'info',
        { banco: t.dataset.b, chave: +t.dataset.i + 1, ponteiro: e.pointerType, dedoId: e.pointerId, reacaoMs: ms, antes: cls0.replace('tile ', ''), depois: t.className.replace('tile ', '') });
    }));
  }, true);
  document.addEventListener('pointerup', () => { window.__dedos = Math.max(0, (window.__dedos || 1) - 1); }, true);
  document.addEventListener('pointercancel', () => { reg('chaves', 'toque', 'Toque CANCELADO pelo navegador (pointercancel)', 'aviso'); window.__dedos = 0; }, true);

  /* pulso a cada 30 s: contagens, memoria, nos do DOM */
  setInterval(() => {
    const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
    reg('sistema', 'pulso', 'Pulso · toques ' + num.toques + ' · POST ' + num.post + ' · GET ' + num.get + ' (' + num.getLento + ' lentos) · travadas ' + num.travadas + (mem != null ? ' · memória ' + mem + ' MB' : ''), 'info',
      { ...num, maiorAtrasoMs: Math.round(maxLag), memoriaMB: mem, nosDom: document.getElementsByTagName('*').length, eventosNoLog: ev.length }); maxLag = 0;
  }, 30000);
  setInterval(viva, 1000); setInterval(salva, 2000);

  /* o gerenciador pede o historico (backlog) ao abrir */
  if (canal) canal.onmessage = m => { if (m.data && m.data.k === 'pede') { try { canal.postMessage({ k: 'backlog', eventos: ev.slice(-1500) }); } catch (x) { /* ok */ } } };

  window.TOTEM.log = {
    reg, sessao, num, eventos: () => ev.slice(),
    contexto(c) { Object.assign(ctx, c); },
    inicio(cfg) {
      reg('sistema', 'sessao', 'Totem aberto · UI v' + cfg.versao, 'info', { ui: cfg.versao, data: cfg.data, agente: navigator.userAgent, tela: screen.width + 'x' + screen.height, janela: innerWidth + 'x' + innerHeight, toquePontos: navigator.maxTouchPoints, semServidor: !!window.TOTEM.semServidor });
    }
  };
  viva();
})();
