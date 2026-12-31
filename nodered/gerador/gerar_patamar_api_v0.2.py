#!/usr/bin/env python3
"""gerar_patamar_api_v0.2.py — fluxo Node-RED da API do PATAMAR CONDUZIDO PELO PLC (fase 2) · 02/12/2026 · v0.2: so o numero do bloco (FB108) nos textos

PARA QUE SERVE (leigo): o PLC (FB108) conduz o Patamar; o HTML so PEDE e MOSTRA. Este fluxo e a ponte: le a interface do PLC (DB3008 BC56 / DB3108 BC400, udt_patamarIf) e a devolve em JSON,
e grava o PEDIDO (poucas palavras, nao chave a chave) com confirmacao pela leitura de volta e reescrita idempotente (a mesma da v3.15 das chaves).
ROTAS (somente estas; nenhuma comanda chave diretamente):
  GET  /api/patamar/:banco            estado do PLC (cache da leitura ciclica de 200 ms; 503 se > 2,5 s)
  POST /api/patamar/:banco/pedido     {ativo, modo:'manual'|'auto', selecao:[1,2,...], grupo, espacoMs, confMs, histMs, kwPassoMax, kwTotalMax} (todos opcionais; ao menos um)
  POST /api/patamar/:banco/aplicar    pulso de Aplicar (Manual): aplicarId+1; confirma pelo ECO respAplicarId
  POST /api/patamar/:banco/rearma     limpa FALHA: rearmaId+1
  :banco = 56 ou 400. Um pedido por vez (429 se ocupado). Janela de confirmacao CONF_JANELA_MS (2000 ms), reescrita apos REESCREVE_APOS_MS (800) ate REESCREVE_MAX (2).
SEGURANCA: com o Patamar ATIVO no PLC os fluxos de chaves (v3.17/v3.16/v1.17) recusam LIGAR/LOTE-ligar com 409 PATAMAR_NO_PLC (desligar continua permitido). Este fluxo publica global 'patamar_ativo_<banco>'.
PADRAO: ativo = FALSE no PLC: instalar este fluxo nao muda nada ate alguem mandar ativo:true.
USO: python3 nodered/gerador/gerar_patamar_api_v0.2.py  -> nodered/flows/bt2/patamar-plc-api-v0.2.json (nao sobrescreve)
"""
import json, os, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DST = os.path.join(RAIZ, 'nodered', 'flows', 'bt2', 'patamar-plc-api-v0.2.json')
if os.path.exists(DST): sys.exit('JA EXISTE: ' + DST)
# campo -> (tipo S7, offset)  (udt_patamarIf v0.2; DB nao otimizado; conferir offsets no TIA)
CAMPOS = [('ativo', 'X', '0.0'), ('modo', 'INT', 2), ('selecao', 'WORD', 4), ('selId', 'WORD', 6), ('aplicarId', 'WORD', 8), ('rearmaId', 'WORD', 10), ('grupo', 'INT', 12),
          ('espacoMs', 'DINT', 14), ('confMs', 'DINT', 18), ('histMs', 'DINT', 22), ('kwPassoMax', 'REAL', 26), ('kwTotalMax', 'REAL', 30), ('respAplicarId', 'WORD', 34),
          ('estado', 'INT', 36), ('motivo', 'INT', 38), ('passo', 'INT', 40), ('planoMask', 'WORD', 42), ('aplicadaMask', 'WORD', 44), ('confirmadaMask', 'WORD', 46),
          ('pendenteMask', 'WORD', 48), ('bloqueadaMask', 'WORD', 50), ('falhaMask', 'WORD', 52), ('kwPlano', 'REAL', 54), ('kwAplicado', 'REAL', 58), ('kwDiferenca', 'REAL', 62), ('vida', 'WORD', 66)]
BANCOS = {'56': 3008, '400': 3108}
NOMES = {c[0] for c in CAMPOS}
Z = 'pat_tab'
nos = []
def no(**k): nos.append(k); return k
no(id=Z, type='tab', label='Patamar PLC (API) v0.2', disabled=False, env=[{'name': 'CONF_JANELA_MS', 'value': '2000', 'type': 'num'}, {'name': 'REESCREVE_APOS_MS', 'value': '800', 'type': 'num'}, {'name': 'REESCREVE_MAX', 'value': '2', 'type': 'num'}],
   info='v0.2 (02/12/2026; v0.1 dizia FB106 por erro de numeracao) - API do Patamar conduzido pelo PLC (FB108). GET /api/patamar/{56,400}; POST .../pedido, .../aplicar, .../rearma. Le/grava a interface udt_patamarIf (DB3008 BC56, DB3108 BC400). ativo=FALSE e o padrao no PLC: instalar nao muda nada. Gerado por nodered/gerador/gerar_patamar_api_v0.2.py.')
for b, db in BANCOS.items():
    no(id='pat_ep' + b, type='s7 endpoint', transport='iso-on-tcp', address='${PLC_IP}', port='102', rack='0', slot='1', localtsaphi='01', localtsaplo='00', remotetsaphi='01', remotetsaplo='00', connmode='rack-slot', adapter='', busaddr='2',
       cycletime='200', timeout='2000', name='PLC de Ensaio (1515) - Patamar BC' + b, vartable=[{'name': 'P%s_%s' % (b, c), 'addr': 'DB%d,%s%s' % (db, t, o)} for c, t, o in CAMPOS],
       info='Interface do Patamar do BC%s (DB%d). Uma conexao por banco: se o DB de um banco nao existir no PLC, o outro continua lendo.' % (b, db))
JS_CAMPOS = json.dumps([c[0] for c in CAMPOS])
FIM = r'''
const responde = (m, cod, corpo) => { const cache = flow.get('pat_req_cache') || {}; const o = cache[m._reqId]; if (!o) return null; delete cache[m._reqId]; flow.set('pat_req_cache', cache); flow.set('pat_ctx', null); flow.set('pat_ocupado', null);
  const r = { req: o.req, res: o.res, statusCode: cod, payload: corpo, headers: { 'Content-Type': 'application/json' } }; return r; };
'''
GET = r'''// GET /api/patamar/:banco - responde do cache da leitura ciclica
const banco = String(msg.req.params.banco);
msg.headers = { 'Content-Type': 'application/json' };
if (banco !== '56' && banco !== '400') { msg.statusCode = 404; msg.payload = { ok: false, erro: 'banco desconhecido (use 56 ou 400)' }; return msg; }
const live = (flow.get('pat_live') || {})[banco], ts = flow.get('pat_live_ts_' + banco) || 0, idade = ts ? Date.now() - ts : null;
if (!live || idade === null || idade > 2500) { msg.statusCode = 503; msg.payload = { ok: false, erro: 'PLC sem leitura recente do Patamar (DB de interface) - ' + (idade === null ? 'nenhuma leitura desde o deploy' : 'ha ' + Math.round(idade / 1000) + ' s') + '; confira rede/PLC e se o DB' + (banco === '56' ? '3008' : '3108') + ' existe', idadeMs: idade }; return msg; }
const arr = m => { const a = []; for (let i = 1; i <= 16; i++) if (((m >> (i - 1)) & 1) === 1) a.push(i); return a; };
const EST = ['ocioso', 'executando', 'aguarda-aplicar', 'bloqueado', 'falha', 'desativado'], MOT = ['', 'intertravamento', 'sem-retorno', 'passo-excede-limite', 'total-excede-limite', 'aguardando-histerese'];
const r2 = x => (typeof x === 'number' && isFinite(x)) ? Math.round(x * 100) / 100 : null;
msg.statusCode = 200;
msg.payload = { ok: true, banco, ativo: live.ativo === true, modo: live.modo === 1 ? 'auto' : 'manual', selecao: arr(live.selecao), selId: live.selId, aplicarId: live.aplicarId, respAplicarId: live.respAplicarId, rearmaId: live.rearmaId,
  params: { grupo: live.grupo, espacoMs: live.espacoMs, confMs: live.confMs, histMs: live.histMs, kwPassoMax: r2(live.kwPassoMax), kwTotalMax: r2(live.kwTotalMax) },
  estado: live.estado, estadoTxt: EST[live.estado] || '?', motivo: live.motivo, motivoTxt: MOT[live.motivo] || '', passo: live.passo,
  plano: arr(live.planoMask), aplicada: arr(live.aplicadaMask), confirmada: arr(live.confirmadaMask), pendente: arr(live.pendenteMask), bloqueada: arr(live.bloqueadaMask), falha: arr(live.falhaMask),
  kw: { plano: r2(live.kwPlano), aplicado: r2(live.kwAplicado), diferenca: r2(live.kwDiferenca) }, vida: live.vida, lidoEm: new Date(ts).toISOString() };
return msg;'''
VALIDA = r'''// POST /api/patamar/:banco/(pedido|aplicar|rearma): valida, monta as escritas e abre o pedido (um por vez)
const banco = String(msg.req.params.banco);
const rota = String(msg.req.path || msg.req.url || '').replace(/\?.*$/, '').split('/').filter(Boolean).pop();
const falha = (t, code, extra) => { msg.statusCode = code || 400; msg.payload = Object.assign({ ok: false, erro: t }, extra || {}); msg.headers = { 'Content-Type': 'application/json' }; return [null, msg]; };
if (banco !== '56' && banco !== '400') return falha('banco desconhecido (use 56 ou 400)', 404);
const live = (flow.get('pat_live') || {})[banco], ts = flow.get('pat_live_ts_' + banco) || 0;
if (!live || Date.now() - ts > 2500) return falha('PLC sem leitura recente do Patamar (DB' + (banco === '56' ? '3008' : '3108') + ')', 503);
const ocu = flow.get('pat_ocupado'); if (ocu && Date.now() - ocu.ts < 7000) return falha('outro pedido do Patamar esta em andamento: tente de novo', 429);
const b = msg.payload || {}, writes = [], esp = {}, N = 13;
const W = (campo, valor) => { writes.push({ variable: 'P' + banco + '_' + campo, payload: valor }); esp[campo] = valor; };
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const real = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000;
if (rota === 'pedido') {
  if (typeof b !== 'object' || Array.isArray(b)) return falha('corpo deve ser um objeto JSON');
  if (b.grupo !== undefined) { if (!inteiro(b.grupo, 1, 8)) return falha('grupo deve ser inteiro de 1 a 8'); W('grupo', b.grupo); }
  if (b.espacoMs !== undefined) { if (!inteiro(b.espacoMs, 0, 60000)) return falha('espacoMs deve ser inteiro de 0 a 60000'); W('espacoMs', b.espacoMs); }
  if (b.confMs !== undefined) { if (!inteiro(b.confMs, 500, 30000)) return falha('confMs deve ser inteiro de 500 a 30000'); W('confMs', b.confMs); }
  if (b.histMs !== undefined) { if (!inteiro(b.histMs, 0, 60000)) return falha('histMs deve ser inteiro de 0 a 60000'); W('histMs', b.histMs); }
  if (b.kwPassoMax !== undefined) { if (!real(b.kwPassoMax)) return falha('kwPassoMax deve ser numero >= 0'); W('kwPassoMax', b.kwPassoMax); }
  if (b.kwTotalMax !== undefined) { if (!real(b.kwTotalMax)) return falha('kwTotalMax deve ser numero >= 0'); W('kwTotalMax', b.kwTotalMax); }
  if (b.selecao !== undefined) {
    if (!Array.isArray(b.selecao) || b.selecao.some(i => !inteiro(i, 1, N)) || new Set(b.selecao).size !== b.selecao.length) return falha('selecao deve ser lista de indices inteiros de 1 a ' + N + ', sem repetir');
    W('selecao', b.selecao.reduce((m, i) => m | (1 << (i - 1)), 0)); W('selId', ((live.selId || 0) + 1) & 0xFFFF);
  }
  if (b.modo !== undefined) { const m = (b.modo === 'auto' || b.modo === 1) ? 1 : (b.modo === 'manual' || b.modo === 0) ? 0 : null; if (m === null) return falha("modo deve ser 'manual' ou 'auto'"); W('modo', m); }
  if (b.ativo !== undefined) { if (typeof b.ativo !== 'boolean') return falha('ativo deve ser true/false'); W('ativo', b.ativo); }   // ultimo: so passa a valer depois do resto
  if (!writes.length) return falha('informe ao menos um campo: ativo, modo, selecao, grupo, espacoMs, confMs, histMs, kwPassoMax, kwTotalMax');
} else if (rota === 'aplicar') {
  if (live.ativo !== true) return falha('o Patamar do PLC esta desativado (ativo=false): ative antes de aplicar', 409, { codigo: 'PATAMAR_DESATIVADO' });
  const novo = ((live.aplicarId || 0) + 1) & 0xFFFF; W('aplicarId', novo); esp.respAplicarId = novo;     // confirma pelo ECO do PLC
} else if (rota === 'rearma') {
  W('rearmaId', ((live.rearmaId || 0) + 1) & 0xFFFF);
} else return falha('rota desconhecida', 404);
const reqId = Date.now() + '_' + Math.random().toString(36).slice(2, 8);
const cache = flow.get('pat_req_cache') || {}; cache[reqId] = { req: msg.req, res: msg.res }; flow.set('pat_req_cache', cache);
flow.set('pat_ocupado', { ts: Date.now(), reqId });
flow.set('pat_ctx', { reqId, banco, rota, writes, esp, t0: Date.now(), tUlt: Date.now(), reesc: 0, lerAgora: false });
return [{ _reqId: reqId, payload: null }, null];'''
ESCREVE = r'''// escreve as variaveis do pedido (ou so as que faltam, na reescrita) no s7 out do banco e dispara a espera de 450 ms e o vigia
const ctx = flow.get('pat_ctx'); if (!ctx || ctx.reqId !== msg._reqId) return null;
ctx.tUlt = Date.now(); ctx.lerAgora = false; flow.set('pat_ctx', ctx);
let ws = ctx.writes; if (Array.isArray(msg._falta)) { const f = ws.filter(w => msg._falta.includes(w.variable)); if (f.length) ws = f; }
ws = ws.map(w => Object.assign({}, w, { _reqId: ctx.reqId }));
return [ctx.banco === '56' ? ws : null, ctx.banco === '400' ? ws : null, { payload: null, _reqId: ctx.reqId }, msg._rew ? null : { payload: null, _reqId: ctx.reqId }];'''
LE = r'''// pede a leitura de confirmacao ao s7 in do banco
const ctx = flow.get('pat_ctx'); if (!ctx || ctx.reqId !== msg._reqId) return null;
ctx.lerAgora = true; flow.set('pat_ctx', ctx);
return ctx.banco === '56' ? [msg, null] : [null, msg];'''
CONFERE = r'''// confere a leitura de volta; reescreve (idempotente) se nao bateu em REESCREVE_APOS_MS; 504 se passar da janela
const ctx = flow.get('pat_ctx'); if (!ctx || !ctx.lerAgora) return null;
const p = msg.payload || {}; if (p['P' + ctx.banco + '_ativo'] === undefined) return null;     // leitura do outro banco
ctx.lerAgora = false; flow.set('pat_ctx', ctx);
const lido = c => p['P' + ctx.banco + '_' + c];
const falta = Object.keys(ctx.esp).filter(c => { const e = ctx.esp[c], l = lido(c); return (typeof e === 'number' && !Number.isInteger(e)) ? !(typeof l === 'number' && Math.abs(l - e) < 0.01) : l !== e; });
const JANELA = Number(env.get('CONF_JANELA_MS')) || 2000, APOS = Number(env.get('REESCREVE_APOS_MS')) || 800, MAX = (env.get('REESCREVE_MAX') === undefined || env.get('REESCREVE_MAX') === '') ? 2 : Number(env.get('REESCREVE_MAX'));
const fim = (cod, corpo) => { const cache = flow.get('pat_req_cache') || {}; const o = cache[ctx.reqId]; if (!o) return null; delete cache[ctx.reqId]; flow.set('pat_req_cache', cache); flow.set('pat_ctx', null); flow.set('pat_ocupado', null);
  return [null, { req: o.req, res: o.res, statusCode: cod, payload: corpo, headers: { 'Content-Type': 'application/json' } }, null]; };
if (!falta.length) { const r = { ok: true, banco: ctx.banco, rota: ctx.rota, ms: Date.now() - ctx.t0 }; if (ctx.reesc) r.reescritas = ctx.reesc; if (ctx.rota === 'aplicar') r.respAplicarId = lido('respAplicarId'); return fim(200, r); }
const dt = Date.now() - ctx.t0;
if (dt < JANELA) {
  if (ctx.reesc < MAX && Date.now() - ctx.tUlt >= APOS) { ctx.reesc++; flow.set('pat_ctx', ctx); return [{ _reqId: ctx.reqId, _rew: true, _falta: falta.map(c => 'P' + ctx.banco + '_' + c), payload: null }, null, null]; }
  return [null, null, { _reqId: ctx.reqId, payload: null }];                  // tenta ler de novo em 200 ms
}
return fim(504, { ok: false, incerto: true, banco: ctx.banco, rota: ctx.rota, reescritas: ctx.reesc, erro: 'comando enviado, sem confirmacao do PLC em ' + JANELA + ' ms (nao conferiu: ' + falta.join(', ') + '): confira o estado antes de repetir' });'''
WD = r'''// vigia: o pedido nao terminou em 7 s (sem leitura do PLC)
const ctx = flow.get('pat_ctx'); if (!ctx || ctx.reqId !== msg._reqId) return null;
const cache = flow.get('pat_req_cache') || {}; const o = cache[ctx.reqId]; if (!o) { flow.set('pat_ctx', null); flow.set('pat_ocupado', null); return null; }
delete cache[ctx.reqId]; flow.set('pat_req_cache', cache); flow.set('pat_ctx', null); flow.set('pat_ocupado', null);
return { req: o.req, res: o.res, statusCode: 503, headers: { 'Content-Type': 'application/json' }, payload: { ok: false, erro: 'tempo esgotado aguardando o PLC (Patamar). Confira se o PLC esta online e se os DB3008/DB3108 existem.' } };'''
CACHE = r'''// tap da leitura ciclica: guarda o estado do banco e publica "patamar_ativo_<banco>" para os fluxos de chaves
const p = msg.payload || {}; const banco = '%s';
const o = {}; for (const c of %s) o[c] = p['P' + banco + '_' + c];
if (o.ativo === undefined) return null;
const live = flow.get('pat_live') || {}; live[banco] = o; flow.set('pat_live', live); flow.set('pat_live_ts_' + banco, Date.now());
global.set('patamar_ativo_' + banco, { ativo: o.ativo === true, ts: Date.now() });
return null;'''
def func(id, nome, codigo, saidas, wires, x, y):
    no(id=id, type='function', z=Z, name=nome, func=codigo, outputs=saidas, noerr=0, initialize='', finalize='', libs=[], wires=wires, x=x, y=y)
def http_in(id, nome, url, metodo, dest, y):
    no(id=id, type='http in', z=Z, name=nome, url=url, method=metodo, upload=False, wires=[[dest]], x=150, y=y)
no(id='pat_out', type='http response', z=Z, name='HTTP response', statusCode='', headers={'Content-Type': 'application/json'}, x=1500, y=300)
func('pat_get', 'GET patamar (cache da leitura ciclica)', GET, 1, [['pat_out']], 420, 80)
http_in('pat_in_get', 'GET /api/patamar/:banco', '/api/patamar/:banco', 'get', 'pat_get', 80)
func('pat_valida', 'valida e abre o pedido (um por vez)', VALIDA, 2, [['pat_escreve'], ['pat_out']], 420, 240)
for i, (rota, y) in enumerate((('pedido', 200), ('aplicar', 250), ('rearma', 300))):
    http_in('pat_in_' + rota, 'POST /api/patamar/:banco/' + rota, '/api/patamar/:banco/' + rota, 'post', 'pat_valida', y)
func('pat_escreve', 'escreve (pedido ou reescrita)', ESCREVE, 4, [['pat_s7w56'], ['pat_s7w400'], ['pat_delay450'], ['pat_delay_wd']], 700, 240)
for b, y in (('56', 200), ('400', 280)):
    no(id='pat_s7w' + b, type='s7 out', z=Z, endpoint='pat_ep' + b, variable='', name='escreve DB%d' % BANCOS[b], wires=[], x=980, y=y)
    no(id='pat_s7r' + b, type='s7 in', z=Z, endpoint='pat_ep' + b, mode='all', variable='', diff=False, name='le DB%d (todas)' % BANCOS[b], wires=[['pat_confere', 'pat_cache' + b]], x=1260, y=y + 160)
    func('pat_cache' + b, 'guarda leitura BC' + b + ' (cache + patamar_ativo)', CACHE % (b, JS_CAMPOS), 1, [[]], 1500, y + 160)
def delay(id, nome, ms, dest, x, y):
    no(id=id, type='delay', z=Z, name=nome, pauseType='delay', timeout=str(ms), timeoutUnits='milliseconds', rate='1', nbRateUnits='1', rateUnits='second', randomFirst='1', randomLast='5', randomUnits='seconds', drop=False, allowrate=False, outputs=1, wires=[[dest]], x=x, y=y)
delay('pat_delay450', 'espera 450 ms (> ciclo S7 200 ms)', 450, 'pat_le', 980, 360)
func('pat_le', 'pede a leitura de confirmacao', LE, 2, [['pat_s7r56'], ['pat_s7r400']], 1220, 360)
func('pat_confere', 'confere leitura x pedido', CONFERE, 3, [['pat_escreve'], ['pat_out'], ['pat_delay200']], 1500, 480)
delay('pat_delay200', 'retenta a confirmacao em 200 ms', 200, 'pat_le', 1220, 480)
delay('pat_delay_wd', 'vigia 7 s', 7000, 'pat_wd', 980, 420)
func('pat_wd', 'vigia: 503 de timeout', WD, 1, [['pat_out']], 1220, 420)
no(id='pat_catch', type='catch', z=Z, name='erro de escrita S7 -> 500', scope=None, uncaught=True, wires=[['pat_resp500']], x=700, y=560)
func('pat_resp500', 'resposta 500 (erro explicito)', r'''if (!msg._reqId) { node.warn('catch (sem requisicao): ' + (msg.error && msg.error.message)); return null; }
const ctx = flow.get('pat_ctx'); const cache = flow.get('pat_req_cache') || {}; const o = cache[msg._reqId]; if (!o) return null;
delete cache[msg._reqId]; flow.set('pat_req_cache', cache); if (ctx && ctx.reqId === msg._reqId) { flow.set('pat_ctx', null); flow.set('pat_ocupado', null); }
return { req: o.req, res: o.res, statusCode: 500, headers: { 'Content-Type': 'application/json' }, payload: { ok: false, erro: 'erro interno: ' + (msg.error && msg.error.message ? msg.error.message : 'desconhecido') } };''', 1, [['pat_out']], 980, 560)
json.dump(nos, open(DST, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(DST, 'a').write('\n'); print('ok', DST, len(nos), 'nos')
