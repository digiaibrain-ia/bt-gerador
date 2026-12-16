/* Node-RED FALSO que imita as rotas /api/chaves/{56|400} do fluxo v3.19 (guarda D3 + regras principais) para testar o totem.
   NAO e o Node-RED de producao e NAO prova o PLC real. Controle pelos campos de `estado`. */
'use strict';
const http = require('http');
function criaFakePlc(opts) {
  opts = opts || {};
  const novo = () => ({ habilitada: Array(16).fill(true).map((v, i) => i < 13), cbLigar: Array(16).fill(false), ligada: Array(16).fill(false),
    bancoLigado: true, comEt200Ok: true, seletora: 'auto', respEcoOk: true });
  const estado = { '56': novo(), '400': novo(), semLeitura: false, atrasoRetornoMs: opts.atrasoRetornoMs || 400, posts: [] };
  estado['56'].habilitada[10] = estado['56'].habilitada[11] = false;
  const srv = http.createServer((req, res) => {
    const h = req.headers, m = /^\/api\/chaves\/(56|400)(?:\/(\w+))?$/.exec(req.url.split('?')[0]);
    const dur = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (!m) return dur(404, { ok: false });
    const b = estado[m[1]], rota = m[2];
    if (req.method === 'GET' && !rota) {
      if (estado.semLeitura) return dur(503, { ok: false, erro: 'PLC sem leitura recente (ha 9 s) - verifique rede/PLC' });
      return dur(200, { flow: opts.flow || 'chaves-v2.5', banco: m[1], habilitada: b.habilitada, ligada: b.ligada, cbLigar: b.cbLigar, bancoLigado: b.bancoLigado,
        comEt200Ok: b.comEt200Ok, seletora: b.comEt200Ok ? b.seletora : null, respEcoOk: b.respEcoOk, tensaoSel: 2 });
    }
    if (req.method !== 'POST') return dur(405, {});
    const c = []; req.on('data', d => c.push(d)); req.on('end', () => {
      const okOrigem = h.origin !== undefined && new URL(h.origin).host.toLowerCase() === String(h.host).toLowerCase();
      if (!okOrigem) return dur(403, { ok: false, codigo: 'D3_origem_nao_permitida' });
      const j = JSON.parse(Buffer.concat(c).toString() || '{}'); estado.posts.push({ banco: m[1], rota, corpo: j });
      if (rota === 'ligar') {
        const i = j.indice - 1;
        if (j.ligar && !b.bancoLigado) return dur(409, { ok: false, erro: 'banco BC' + m[1] + ' desligado - acione "Ligar banco" antes (seletora em Auto)' });
        if (j.ligar && !b.habilitada[i]) return dur(400, { ok: false, erro: 'chave ' + j.indice + ' esta desabilitada (habilite antes de ligar)' });
        b.cbLigar[i] = j.ligar; setTimeout(() => { b.ligada[i] = j.ligar; }, estado.atrasoRetornoMs);
        return setTimeout(() => dur(200, { ok: true }), 150);
      }
      if (rota === 'banco') {
        if (j.ligar && !b.comEt200Ok) return dur(409, { ok: false, erro: 'sem comunicacao 1515-ET200 (FB101 ComOk = FALSE) - banco nao pode ligar' });
        if (j.ligar && b.seletora !== 'auto') return dur(409, { ok: false, erro: 'seletora do banco BC' + m[1] + ' em Manual (local) - gire para Auto (remoto)' });
        b.bancoLigado = j.ligar; if (!j.ligar) { b.cbLigar.fill(false); b.ligada.fill(false); }
        return setTimeout(() => dur(200, { ok: true }), 150);
      }
      if (rota === 'habilitar') {
        if (estado.geradorLigado) return dur(400, { ok: false, erro: 'gerador ligado: nao e possivel habilitar/desabilitar chaves' });
        b.habilitada[j.indice - 1] = j.habilitada; if (!j.habilitada) b.cbLigar[j.indice - 1] = false;
        return dur(200, { ok: true });
      }
      dur(404, { ok: false });
    });
  });
  return { srv, estado, escuta: () => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port))), fecha: () => { srv.closeAllConnections(); srv.close(); } };
}
module.exports = { criaFakePlc };
