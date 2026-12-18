/* Teste do servidor do totem contra um Node-RED FALSO que imita a guarda D3 do fluxo chaves-*-api-v3.19
   (POST exige Origin com o mesmo host do cabecalho Host + JSON). PLC simulado: nao prova rede real nem bancada.
   Rodar: node --test tests/integracao/totem/ */
'use strict';
const test = require('node:test'), assert = require('node:assert');
const http = require('http');
const { criaServidor } = require('../../../totem/servidor/totem-server.js');

const escuta = (srv) => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const pede = (porta, m, p, corpo, cab) => new Promise((ok, ko) => {
  const b = corpo === undefined ? null : Buffer.from(JSON.stringify(corpo));
  const q = http.request({ host: '127.0.0.1', port: porta, method: m, path: p, headers: Object.assign({ host: '127.0.0.1:' + porta }, b ? { 'content-type': 'application/json', 'content-length': b.length } : {}, cab || {}) }, r => {
    const c = []; r.on('data', d => c.push(d)); r.on('end', () => { const t = Buffer.concat(c).toString(); let j = null; try { j = JSON.parse(t); } catch (e) { } ok({ s: r.statusCode, j, t }); });
  });
  q.on('error', ko); if (b) q.write(b); q.end();
});

async function monta(opts) {
  opts = opts || {};
  const vistos = [];
  const falso = http.createServer((req, res) => {
    const h = req.headers; vistos.push({ m: req.method, u: req.url, host: h.host, origin: h.origin, referer: h.referer });
    if (opts.lento) return;   // nunca responde
    const c = []; req.on('data', d => c.push(d)); req.on('end', () => {
      const dur = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.method === 'POST') {   // guarda D3 do fluxo
        const okOrigem = h.origin !== undefined && new URL(h.origin).host.toLowerCase() === String(h.host).toLowerCase();
        if (!okOrigem) return dur(403, { ok: false, codigo: 'D3_origem_nao_permitida' });
        if (!/^application\/json/i.test(h['content-type'] || '')) return dur(403, { ok: false, codigo: 'D3_content_type_invalido' });
        return dur(200, { ok: true, recebido: JSON.parse(Buffer.concat(c).toString() || '{}') });
      }
      dur(200, { flow: 'chaves-v2.5', habilitada: new Array(16).fill(true), tensaoSel: 2 });
    });
  });
  const pf = await escuta(falso);
  const tot = criaServidor({ alvo: opts.semAlvo ? '' : 'http://127.0.0.1:' + pf, porta: 0, timeoutMs: opts.timeoutMs || 3000, log: () => { }, aceitaQualquerHost: true });
  const pt = await escuta(tot);
  return { falso, tot, pf, pt, vistos, fecha: () => { falso.closeAllConnections(); tot.closeAllConnections(); falso.close(); tot.close(); } };
}

test('GET repassado e POST passa na guarda D3 (Host/Origin reescritos)', async () => {
  const e = await monta();
  try {
    const g = await pede(e.pt, 'GET', '/api/chaves/56');
    assert.strictEqual(g.s, 200); assert.strictEqual(g.j.tensaoSel, 2);
    const p = await pede(e.pt, 'POST', '/api/chaves/400/tensao', { tensao: 380 }, { origin: 'http://127.0.0.1:' + e.pt });
    assert.strictEqual(p.s, 200); assert.deepStrictEqual(p.j.recebido, { tensao: 380 });
    const v = e.vistos[1];
    assert.strictEqual(v.host, '127.0.0.1:' + e.pf);
    assert.strictEqual(v.origin, 'http://127.0.0.1:' + e.pf);
  } finally { e.fecha(); }
});

test('rotas fora da lista = 403 local e nem chegam ao PC BT2', async () => {
  const e = await monta();
  try {
    for (const [m, p] of [['POST', '/api/chaves/56/selecionar'], ['POST', '/api/chaves/56/salvar'], ['POST', '/api/chaves/56/limpar'],
      ['POST', '/api/chaves/56/usarKwReal'], ['GET', '/api/logs/56'], ['GET', '/api/chaves/550'], ['POST', '/api/patamar/56'], ['GET', '/api/gerador'],
      ['GET', '/api/chaves/56/ligar'], ['POST', '/api/chaves/56']]) {
      const r = await pede(e.pt, m, p, m === 'POST' ? {} : undefined);
      assert.strictEqual(r.s, 403, m + ' ' + p); assert.strictEqual(r.j.codigo, 'ROTA_FORA_DA_LISTA');
    }
    assert.strictEqual(e.vistos.length, 0);
  } finally { e.fecha(); }
});

test('POST sem JSON = 415; origem de outra pagina = 403 (sem tocar no PC BT2)', async () => {
  const e = await monta();
  try {
    const sem = await pede(e.pt, 'POST', '/api/chaves/56/ligar', undefined, { origin: 'http://127.0.0.1:' + e.pt });
    assert.strictEqual(sem.s, 415);
    const e2 = await monta(); e2.fecha();
    assert.strictEqual(e.vistos.length, 0);
  } finally { e.fecha(); }
  const srv = criaServidor({ alvo: 'http://127.0.0.1:1', porta: 0, timeoutMs: 500, log: () => { } });   // sem aceitaQualquerHost: valida Origin/Host de verdade
  const p = await escuta(srv);
  try {
    const mau = await pede(p, 'POST', '/api/chaves/56/ligar', { indice: 1, ligar: true }, { origin: 'http://site-externo.exemplo', host: '127.0.0.1:' + p });
    assert.strictEqual(mau.s, 403); assert.strictEqual(mau.j.codigo, 'ORIGEM_NAO_PERMITIDA');
    const host = await pede(p, 'GET', '/', undefined, { host: 'outro.exemplo' });
    assert.strictEqual(host.s, 403);
  } finally { srv.closeAllConnections(); srv.close(); }
});

test('PC BT2 fora do ar = 502 e sem resposta = 504 (comando avisa "sem confirmacao")', async () => {
  const lento = await monta({ lento: true, timeoutMs: 400 });
  try {
    const g = await pede(lento.pt, 'GET', '/api/chaves/56'); assert.strictEqual(g.s, 504); assert.strictEqual(g.j.codigo, 'BT2_SEM_RESPOSTA');
    const p = await pede(lento.pt, 'POST', '/api/chaves/56/banco', { ligar: false }, { origin: 'http://127.0.0.1:' + lento.pt });
    assert.strictEqual(p.s, 504); assert.match(p.j.erro, /sem confirmacao/);
  } finally { lento.fecha(); }
  const morto = criaServidor({ alvo: 'http://127.0.0.1:1', porta: 0, timeoutMs: 500, log: () => { }, aceitaQualquerHost: true });
  const pm = await escuta(morto);
  try { const g = await pede(pm, 'GET', '/api/chaves/400'); assert.strictEqual(g.s, 502); assert.strictEqual(g.j.codigo, 'BT2_FORA_DO_AR'); }
  finally { morto.closeAllConnections(); morto.close(); }
});

test('a tela abre com o PC BT2 fora do ar e sem alvo; config e estatico protegidos', async () => {
  const e = await monta({ semAlvo: true });
  try {
    const h = await pede(e.pt, 'GET', '/'); assert.strictEqual(h.s, 200); assert.match(h.t, /Totem BT2/);
    const c = await pede(e.pt, 'GET', '/totem.config.json'); assert.strictEqual(c.s, 200);
    assert.deepStrictEqual(c.j.bancos, ['bancos/bc56.json', 'bancos/bc400.json']);
    const b400 = await pede(e.pt, 'GET', '/bancos/bc400.json'); assert.strictEqual(b400.s, 200); assert.deepStrictEqual(b400.j.tensoes, [220, 380]); assert.strictEqual(b400.j.plc.db, 3960);
    assert.ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(c.t), 'IP no JSON da tela');
    const api = await pede(e.pt, 'GET', '/api/chaves/56'); assert.strictEqual(api.s, 503); assert.strictEqual(api.j.codigo, 'SEM_ALVO');
    const t = await pede(e.pt, 'GET', '/..%2f..%2fpackage.json'); assert.ok(t.s === 403 || t.s === 404);
    const t2 = await pede(e.pt, 'GET', '/%2e%2e/servidor/totem-server.js'); assert.ok(t2.s === 403 || t2.s === 404);
  } finally { e.fecha(); }
});
