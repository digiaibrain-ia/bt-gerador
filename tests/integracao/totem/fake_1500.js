/* Node-RED FALSO com o contrato do fluxo totem-1500-api (GET cb/sb/hab · POST chave · POST habilitar) e um "FB" embutido (SB segue o CB depois de `atraso` ms).
   So para testar a tela. Controle: estado.bc56 / estado.bc400 = {cb, sb, hab}, estado.semLeitura, estado.semFb (FB parado: o SB nunca vem). */
'use strict';
const http = require('http');
function criaFake1500(opts) {
  opts = opts || {};
  const novo = () => ({ cb: Array(16).fill(false), sb: Array(16).fill(false), hab: Array.from({ length: 16 }, (_, i) => i < 13) });
  const estado = { bc56: novo(), bc400: novo(), semLeitura: false, semFb: false, atraso: opts.atraso || 300, posts: [], gets: 0 };
  estado.bc56.hab[10] = estado.bc56.hab[11] = false;
  const srv = http.createServer((req, res) => {
    const m = /^\/api\/totem\/(bc56|bc400)(?:\/(chave|habilitar))?$/.exec(req.url.split('?')[0]);
    const dur = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (!m) return dur(404, { ok: false });
    const b = estado[m[1]], rota = m[2];
    if (req.method === 'GET' && !rota) {
      estado.gets++;
      return estado.semLeitura ? dur(503, { ok: false, erro: 'PLC sem leitura recente (9 s) - verifique rede/PLC' }) : dur(200, { ok: true, flow: 'totem-1500-v0.3', cb: b.cb, sb: b.sb, hab: b.hab, idadeMs: 10 });
    }
    if (req.method !== 'POST' || !rota) return dur(405, {});
    const c = []; req.on('data', d => c.push(d)); req.on('end', () => {
      const j = JSON.parse(Buffer.concat(c).toString() || '{}'); estado.posts.push({ banco: m[1], rota, corpo: j });
      if (!Number.isInteger(j.indice) || j.indice < 1 || j.indice > 13) return dur(400, { ok: false, erro: 'indice deve ser inteiro de 1 a 13' });
      const i = j.indice - 1;
      if (rota === 'habilitar') {
        if (typeof j.habilitada !== 'boolean') return dur(400, { ok: false, erro: 'habilitada deve ser true/false' });
        b.hab[i] = j.habilitada; if (!j.habilitada) { b.cb[i] = false; b.sb[i] = false; }
        return setTimeout(() => dur(200, { ok: true, indice: j.indice, habilitada: j.habilitada }), 150);
      }
      if (typeof j.ligar !== 'boolean') return dur(400, { ok: false, erro: 'ligar deve ser true/false' });
      if (j.ligar && !b.hab[i]) return dur(400, { ok: false, erro: 'chave ' + j.indice + ' esta desabilitada (habilite antes de ligar)' });
      b.cb[i] = j.ligar;
      if (estado.semFb) return setTimeout(() => dur(504, { ok: false, incerto: true, erro: 'comando enviado, mas o retorno (SB) nao confirmou (cb ' + j.ligar + ', sb false, esperado ' + j.ligar + ') - confira o estado antes de repetir' }), 400);
      setTimeout(() => { b.sb[i] = j.ligar; }, j.ligar ? estado.atraso : 0);
      setTimeout(() => dur(200, { ok: true, indice: j.indice, ligar: j.ligar }), (j.ligar ? estado.atraso : 0) + 150);
    });
  });
  return { srv, estado, escuta: () => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port))), fecha: () => { srv.closeAllConnections(); srv.close(); } };
}
module.exports = { criaFake1500 };
