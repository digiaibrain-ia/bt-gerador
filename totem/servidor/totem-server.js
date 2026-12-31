#!/usr/bin/env node
/* =====================================================================================================================
   totem-server.js v0.1 — servidor local do TOTEM (PC touch). So modulos nativos do Node.js (sem npm install).

   PARA QUE SERVE (leigo): a tela do touch e uma pagina local. Ela nao fala direto com o Node-RED do PC BT2 (o Node-RED so aceita
   comando de pagina do proprio PC BT2 e nao libera outros enderecos). Este programinha fica no PC touch, entrega a pagina e repassa
   so as chamadas permitidas ao PC BT2, como se viessem de la. Nada muda no PC BT2, no PLC nem no Node-RED.

   O QUE FAZ
     1) Serve totem/public/ (estatico). A tela abre mesmo com o PC BT2 desligado.
     2) Proxy /api/* -> BT2_ALVO (Node-RED do PC BT2), reescrevendo Host, Origin e Referer. SO a lista fechada abaixo; o resto = 403 local.
        v0.2: Proxy /api-teste/* -> TOTEM_NR_ALVO (Node-RED do PROPRIO totem, com DBs de TESTE no PLC), reescrevendo o caminho para /api/*. Mesma lista fechada.
     3) Escuta so em 127.0.0.1 (padrao) e recusa Host de outro nome (protege contra pagina externa no navegador do touch).
   NAO FAZ: nao guarda corpo nem IP em log; nao le PLC; nao comanda nada sozinho.

   VARIAVEIS (arquivo totem.env local, FORA do Git; modelo: config/totem.env.example)
     BT2_ALVO · TOTEM_NR_ALVO (opcional, so para a rota de teste) · TOTEM_PORTA (8088) · TOTEM_BIND (127.0.0.1) · TOTEM_TIMEOUT_PROXY_MS (12000) · TOTEM_ENV_FILE
   ===================================================================================================================== */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const PUBLICO = path.join(RAIZ, 'public');

// Lista fechada de rotas que o totem pode repassar ao PC BT2 (decisao do Reginaldo, 14/12/2026: so BC56 e BC400)
const ROTAS_OK = [
  { m: 'GET',  re: /^\/api\/chaves\/(56|400)$/ },
  { m: 'POST', re: /^\/api\/chaves\/(56|400)\/(ligar|lote|banco|habilitar|tensao)$/ },
  // v0.3 (17/12/2026): CB/SB/habilitada no DB do PLC 1500 de ensaio, pelo Node-RED do totem (so por /api-teste/...)
  { m: 'GET',  re: /^\/api\/totem\/(bc56|bc400)$/ },
  { m: 'POST', re: /^\/api\/totem\/(bc56|bc400)\/(chave|habilitar)$/ }
];
const TIPOS = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

// Le "CHAVE=valor" de um arquivo local (sem pacote externo). Variavel ja definida no ambiente (ex.: PM2) tem prioridade.
function carregaEnv(arq) {
  try {
    for (const l of fs.readFileSync(arq, 'utf8').split(/\r?\n/)) {
      const s = l.trim(); if (!s || s[0] === '#') continue;
      const i = s.indexOf('='); if (i < 1) continue;
      const k = s.slice(0, i).trim(); if (process.env[k] === undefined) process.env[k] = s.slice(i + 1).trim();
    }
  } catch (e) { /* sem arquivo: segue com as variaveis do ambiente */ }
}

function criaServidor(cfg) {
  const alvoPrincipal = cfg.alvo ? new URL(cfg.alvo) : null;
  const alvoTeste = cfg.alvoTeste ? new URL(cfg.alvoTeste) : null;
  const log = cfg.log || ((t) => console.log(new Date().toISOString() + ' ' + t));
  let srv = null;
  const portaReal = () => cfg.porta || (srv && srv.address() && srv.address().port);   // porta 0 so nos testes
  const hostsOk = { has: (h) => { const p = portaReal(); return h === '127.0.0.1:' + p || h === 'localhost:' + p; } };
  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

  srv = http.createServer((req, res) => {
    const t0 = Date.now();
    const url = (req.url || '').split('?')[0];
    const host = String(req.headers.host || '').toLowerCase();
    if (!cfg.aceitaQualquerHost && !hostsOk.has(host)) return json(res, 403, { ok: false, codigo: 'HOST_NAO_PERMITIDO', erro: 'acesso recusado' });

    // ---- proxy /api/*
    if (url.startsWith('/api/') || url.startsWith('/api-teste/')) {
      const teste = url.startsWith('/api-teste/');
      const alvo = teste ? alvoTeste : alvoPrincipal;
      const urlAlvo = teste ? '/api/' + url.slice('/api-teste/'.length) : url;          // o Node-RED de teste usa as mesmas rotas /api/...
      const ok = ROTAS_OK.some(r => r.m === req.method && r.re.test(urlAlvo));
      if (!ok) { log(req.method + ' ' + url.slice(0, 60) + ' 403 rota fora da lista'); return json(res, 403, { ok: false, codigo: 'ROTA_FORA_DA_LISTA', erro: 'rota nao permitida no totem' }); }
      if (!alvo) return json(res, 503, { ok: false, codigo: teste ? 'SEM_ALVO_TESTE' : 'SEM_ALVO', erro: (teste ? 'TOTEM_NR_ALVO' : 'BT2_ALVO') + ' nao configurado no totem.env' });
      if (req.method === 'POST') {
        const o = req.headers.origin;   // so aceita comando da propria pagina do totem
        if (o !== undefined && !hostsOk.has(String(o).toLowerCase().replace(/^https?:\/\//, '')) && !cfg.aceitaQualquerHost)
          return json(res, 403, { ok: false, codigo: 'ORIGEM_NAO_PERMITIDA', erro: 'comando recusado: origem diferente do totem' });
        if (!/^application\/json\s*(;|$)/i.test(String(req.headers['content-type'] || '')))
          return json(res, 415, { ok: false, codigo: 'CONTENT_TYPE', erro: 'use application/json' });
      }
      const chunks = []; let tam = 0, estourou = false;
      req.on('data', c => { tam += c.length; if (tam > 16384) { estourou = true; req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        if (estourou) return;
        const corpo = Buffer.concat(chunks);
        const cab = { host: alvo.host, origin: alvo.origin, referer: alvo.origin + '/', accept: 'application/json' };
        if (req.method === 'POST') { cab['content-type'] = 'application/json'; cab['content-length'] = corpo.length; }
        const fim = (code, obj) => { if (!res.headersSent) json(res, code, obj); log(req.method + ' ' + url + ' ' + code + ' ' + (Date.now() - t0) + 'ms'); };
        const p = http.request({ protocol: alvo.protocol, hostname: alvo.hostname, port: alvo.port || 80, method: req.method, path: urlAlvo, headers: cab, timeout: cfg.timeoutMs }, r => {
          const partes = []; r.on('data', c => partes.push(c));
          r.on('end', () => {
            res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'application/json', 'Cache-Control': 'no-store' });
            res.end(Buffer.concat(partes)); log(req.method + ' ' + url + ' ' + r.statusCode + ' ' + (Date.now() - t0) + 'ms');
          });
        });
        p.on('timeout', () => { p.destroy(); fim(504, { ok: false, codigo: 'BT2_SEM_RESPOSTA', erro: 'PC BT2 nao respondeu a tempo' + (req.method === 'POST' ? ' - comando sem confirmacao, confira o estado antes de repetir' : '') }); });
        p.on('error', () => fim(502, { ok: false, codigo: 'BT2_FORA_DO_AR', erro: 'PC BT2 fora do ar ou sem rede' }));
        if (req.method === 'POST') p.write(corpo);
        p.end();
      });
      return;
    }

    // ---- estatico
    if (req.method !== 'GET') return json(res, 405, { ok: false, erro: 'metodo nao permitido' });
    let rel; try { rel = decodeURIComponent(url); } catch (e) { return json(res, 400, { ok: false, erro: 'url invalida' }); }
    if (rel === '/') rel = '/index.html';
    const pub = cfg.publico || PUBLICO;
    const arq = path.join(pub, path.normalize(rel));
    if (!arq.startsWith(pub + path.sep)) return json(res, 403, { ok: false, erro: 'acesso recusado' });
    fs.readFile(arq, (e, dados) => {
      if (e) return json(res, 404, { ok: false, erro: 'nao encontrado' });
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(dados);
    });
  });
  return srv;
}

module.exports = { criaServidor, ROTAS_OK };

if (require.main === module) {
  carregaEnv(process.env.TOTEM_ENV_FILE || path.join(RAIZ, 'totem.env'));
  const cfg = {
    alvo: process.env.BT2_ALVO && !/<preencher>/.test(process.env.BT2_ALVO) ? process.env.BT2_ALVO : '',
    alvoTeste: process.env.TOTEM_NR_ALVO && !/<preencher>/.test(process.env.TOTEM_NR_ALVO) ? process.env.TOTEM_NR_ALVO : '',
    porta: Number(process.env.TOTEM_PORTA) || 8088,
    bind: process.env.TOTEM_BIND || '127.0.0.1',
    timeoutMs: Number(process.env.TOTEM_TIMEOUT_PROXY_MS) || 12000
  };
  if (!cfg.alvo) console.warn('AVISO: BT2_ALVO nao configurado (totem.env). A tela abre, mas sem comunicacao com o PC BT2.');
  criaServidor(cfg).listen(cfg.porta, cfg.bind, () => console.log('Totem v0.1 em http://' + cfg.bind + ':' + cfg.porta + (cfg.alvo ? ' (alvo configurado)' : ' (sem alvo)') + (cfg.alvoTeste ? ' · rota de teste configurada' : '')));
}
