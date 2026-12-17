/* Node-RED FALSO com o mesmo contrato do fluxo totem-bits-api: GET /api/totem/bcXX -> {ok, bits[16]} · POST /api/totem/bcXX/chave {indice, ligar}.
   So para teste da tela. Controle: estado.bits56/bits400, estado.semLeitura, estado.naoGrava (grava mas o PLC "nao mostra"). */
'use strict';
const http = require('http');
function criaFakeBits() {
  const estado = { bc56: Array(16).fill(false), bc400: Array(16).fill(false), semLeitura: false, naoGrava: false, posts: [], gets: 0 };
  const srv = http.createServer((req, res) => {
    const m = /^\/api\/totem\/(bc56|bc400)(\/chave)?$/.exec(req.url.split('?')[0]);
    const dur = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (!m) return dur(404, { ok: false });
    const bits = estado[m[1]];
    if (req.method === 'GET' && !m[2]) { estado.gets++; return estado.semLeitura ? dur(503, { ok: false, erro: 'PLC sem leitura recente (9 s) - verifique rede/PLC' }) : dur(200, { ok: true, flow: 'totem-bits-v0.2', bits, idadeMs: 10 }); }
    if (req.method !== 'POST' || !m[2]) return dur(405, {});
    const c = []; req.on('data', d => c.push(d)); req.on('end', () => {
      const j = JSON.parse(Buffer.concat(c).toString() || '{}'); estado.posts.push({ banco: m[1], corpo: j });
      if (!Number.isInteger(j.indice) || j.indice < 1 || j.indice > 13 || typeof j.ligar !== 'boolean') return dur(400, { ok: false, erro: 'indice/ligar invalido' });
      if (estado.naoGrava) return setTimeout(() => dur(504, { ok: false, incerto: true, erro: 'comando enviado, mas o PLC nao mostrou o bit' }), 200);
      bits[j.indice - 1] = j.ligar; setTimeout(() => dur(200, { ok: true, indice: j.indice, ligar: j.ligar, lido: j.ligar }), 150);
    });
  });
  return { srv, estado, escuta: () => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port))), fecha: () => { srv.closeAllConnections(); srv.close(); } };
}
module.exports = { criaFakeBits };
