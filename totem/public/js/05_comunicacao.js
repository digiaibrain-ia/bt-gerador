/* 05_comunicacao.js — so teste de comunicacao nesta versao: le GET /api/chaves/{56|400} pelo proxy local e mostra se o PLC responde.
   O painel de chaves (Etapa 4) usa esta mesma leitura. Nenhum comando e enviado aqui. */
'use strict';
(function () {
  async function le(b, prm) {
    const e = $('s' + b.id);
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), prm.timeoutGetMs);
      const r = await fetch('/api/chaves/' + b.rota, { cache: 'no-store', signal: c.signal }); clearTimeout(t);
      const j = await r.json().catch(() => null);
      if (r.ok && j && Array.isArray(j.habilitada)) { e.textContent = b.nome + ' · lendo o PLC'; e.className = 'ok'; }
      else { e.textContent = b.nome + ' · ' + ((j && j.erro) || 'erro ' + r.status); e.className = 'er'; }
    } catch (x) { e.textContent = b.nome + ' · sem resposta'; e.className = 'er'; }
  }
  window.TOTEM.comunicacao = { inicia(cfg) { const ciclo = () => cfg.bancos.forEach(b => le(b, cfg.parametros)); ciclo(); setInterval(ciclo, cfg.parametros.pollMs * 2); } };
})();
