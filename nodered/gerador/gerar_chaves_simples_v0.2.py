#!/usr/bin/env python3
"""gerar_chaves_simples_v0.2.py - (v0.2: + rotas banco, habilitar e selecionar; a v0.1 so tinha ligar/lote e NAO ligava o banco) fluxo SIMPLES das chaves do BC56 (so o acionamento) · 02/12/2026

PARA QUE SERVE (leigo): o fluxo de chaves v3.18 tem ~119 nos (fila, espera, leitura de volta, janela, reescrita, capacidade, Patamar, vigia...). Este recomeca do zero SO com o acionamento:
  clique -> escreve o bit CbLigar no DB3000 (s7 out) -> o s7 in ciclico (200 ms) mostra o que o PLC tem -> se ainda nao esta igual, escreve de novo (a cada 400 ms, ate 5 s) -> responde.
Nao ha fila nem espera de 450 ms: a mesma leitura ciclica que anima a tela e quem CONFIRMA. Quando o PLC mostra o valor pedido, o pedido sai da lista (nao reescreve mais: a seguranca/queda e do PLC).
O QUE FICA DE FORA (de proposito): capacidade, degrau, Patamar, setup, tensao, logs. Capacidade/Patamar pertencem ao PLC (FBs) e a fluxo separado.
ROTAS (as mesmas do v3.x, para o HTML e o teste de acionamento funcionarem): GET /api/chaves/56 | POST .../ligar {indice,ligar} | .../lote {ligar:[..],desligar:[..]} | .../banco {ligar} | .../habilitar {indice,habilitada} | .../selecionar {indice}.
ATENCAO: usa as MESMAS URLs do v3.18: importe com a aba v3.18 DESATIVADA (uma de cada vez). Importar a aba SIMPLES nao altera o PLC (so le o DB3000 e escreve CbLigar).
"""
import json, os, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FL = os.path.join(RAIZ, 'nodered', 'flows', 'bt2'); BASE = 'chaves-56-api-v3.18'; SAIDA = 'chaves-56-simples-v0.2'
USADOS = ('ChaveSel', 'CbLigar', 'Ligada', 'Habilitada', 'HabResp', 'FalhaRet', 'ContColado', 'LigarBanco', 'ComEt200Ok', 'SeletoraAuto', 'RespEcoOk')
D3 = open(os.path.join(os.path.dirname(__file__), '_d3_origem.js'), encoding='utf8').read() if os.path.exists(os.path.join(os.path.dirname(__file__), '_d3_origem.js')) else None

PEDE = r"""
// pede(lista de [variavel, alvo]): marca o desejado, escreve agora e segura a resposta ate o PLC mostrar (concilia) ou 5 s.
const live = flow.get('chs_live'), ts = flow.get('chs_ts') || 0;
if (!live || Date.now() - ts > 2500) { msg.statusCode = 503; msg.payload = { ok: false, erro: 'PLC sem leitura recente' }; return [null, msg]; }
const agora = Date.now(), d = flow.get('chs_desej') || {}, pend = flow.get('chs_pend') || [], escreve = [], alvo = {};
for (const [i, v] of lista) alvo[i] = v;
const faltam = Object.keys(alvo).filter(v => live[v] !== alvo[v]);
if (!faltam.length) { msg.statusCode = 200; msg.payload = { ok: true, reescritas: 0, ms: 0, ja: true }; return [null, msg]; }
const p = { msg, alvo, t0: agora, reesc: 0 };
for (const v of faltam) { d[v] = { alvo: alvo[v], t0: agora, ult: agora, p }; escreve.push({ variable: v, payload: alvo[v] }); }
pend.push(p); flow.set('chs_desej', d); flow.set('chs_pend', pend);
return [escreve, null];
"""
LIGAR = "const b = msg.payload || {}, i = Number(b.indice);\nif (!Number.isInteger(i) || i < 1 || i > 16 || typeof b.ligar !== 'boolean') { msg.statusCode = 400; msg.payload = { ok: false, erro: 'indice 1..16 e ligar true/false' }; return [null, msg]; }\nconst lista = [['CbLigar' + i, b.ligar]];" + PEDE
LOTE = ("const b = msg.payload || {}, ok = a => Array.isArray(a) && a.every(i => Number.isInteger(i) && i >= 1 && i <= 16);\n"
        "const lig = b.ligar === undefined ? [] : b.ligar, des = b.desligar === undefined ? [] : b.desligar;\n"
        "if (!ok(lig) || !ok(des) || !(lig.length + des.length) || lig.some(i => des.includes(i))) { msg.statusCode = 400; msg.payload = { ok: false, erro: 'lote: ligar/desligar com indices 1..16, sem repetir' }; return [null, msg]; }\n"
        "const lista = des.map(i => ['CbLigar' + i, false]).concat(lig.map(i => ['CbLigar' + i, true]));" + PEDE)

BANCO = r"""
// Ligar / Desligar o banco -> LigarBanco (DB3000,X460.0). Desligar e SEMPRE permitido (seguranca). Ligar exige comunicacao 1515-ET200 viva e seletora em Auto (o FB101 aplica a mesma regra no PLC).
const b = msg.payload || {}, live0 = flow.get('chs_live');
const falha = (t, c) => { msg.statusCode = c || 400; msg.payload = { ok: false, erro: t }; return [null, msg]; };
if (typeof b.ligar !== 'boolean') return falha('ligar deve ser true/false');
if (b.ligar) {
  if (!live0) return falha('aguardando a 1a leitura do PLC - tente de novo em instantes', 503);
  if (live0.ComEt200Ok !== true) return falha('sem comunicacao 1515-ET200 (FB101 ComOk = FALSE) - banco nao pode ligar', 409);
  if (live0.SeletoraAuto !== true) return falha('seletora do banco BC56 em Manual (local) - gire para Auto (remoto)', 409);
}
const lista = [['LigarBanco', b.ligar]];""" + PEDE
HABILITAR = r"""
// Habilitar / desabilitar uma chave (permissao de operacao) -> Habilitada<N>. A desabilitada nunca fica comandada (o FB100 zera o CbLigar).
const b = msg.payload || {};
if (!Number.isInteger(b.indice) || b.indice < 1 || b.indice > 13) { msg.statusCode = 400; msg.payload = { ok: false, erro: 'indice deve ser inteiro de 1 a 13' }; return [null, msg]; }
if (typeof b.habilitada !== 'boolean') { msg.statusCode = 400; msg.payload = { ok: false, erro: 'habilitada deve ser true/false' }; return [null, msg]; }
const lista = [['Habilitada' + b.indice, b.habilitada]];""" + PEDE
SELECIONAR = r"""
// Selecionar a chave a calibrar (0 = nenhuma) -> ChaveSel (INT). So com o banco ligado e a chave habilitada.
const b = msg.payload || {}, live0 = flow.get('chs_live');
const falha = (t, c) => { msg.statusCode = c || 400; msg.payload = { ok: false, erro: t }; return [null, msg]; };
if (!Number.isInteger(b.indice) || b.indice < 0 || b.indice > 13) return falha('indice deve ser inteiro de 0 a 13 (0 = nenhuma)');
if (b.indice > 0) {
  if (!live0) return falha('aguardando a 1a leitura do PLC - tente de novo em instantes', 503);
  if (live0.LigarBanco !== true) return falha('banco BC56 desligado - acione "Ligar banco" antes de calibrar (seletora em Auto)', 409);
  if (live0['Habilitada' + b.indice] !== true) return falha('chave ' + b.indice + ' esta desabilitada (habilite antes de selecionar)');
}
const lista = [['ChaveSel', b.indice]];""" + PEDE
CONCILIA = r"""
// A cada leitura do PLC (200 ms): guarda o cache e CONFERE os pedidos. Igual ao pedido -> tira da lista e responde 200.
// Diferente: escreve de novo a cada 400 ms. Passou de 5 s -> 504 (diz quais chaves faltaram). Depois de confirmado nao reescreve (queda e do PLC).
const JAN = 5000, REESC = 400, agora = Date.now(), live = msg.payload || {};
flow.set('chs_live', live); flow.set('chs_ts', agora);
const d = flow.get('chs_desej') || {}, pend = flow.get('chs_pend') || [], escreve = [], resp = [];
for (const i of Object.keys(d)) {
  const x = d[i];
  if (live[i] === x.alvo) { delete d[i]; continue; }
  if (agora - x.t0 > JAN) { delete d[i]; continue; }
  if (agora - x.ult >= REESC) { x.ult = agora; x.p.reesc++; escreve.push({ variable: i, payload: x.alvo }); }
}
const resto = [];
for (const p of pend) {
  const falta = Object.keys(p.alvo).filter(v => live[v] !== p.alvo[v]).map(v => /^CbLigar\d+$/.test(v) ? Number(v.slice(7)) : v);
  const m = p.msg, ms = agora - p.t0;
  if (!falta.length) { m.statusCode = 200; m.payload = { ok: true, reescritas: p.reesc, ms }; resp.push(m); }
  else if (ms > JAN) { m.statusCode = 504; m.payload = { ok: false, erro: 'o PLC nao mostrou o comando em ' + (JAN / 1000) + ' s', faltam: falta, reescritas: p.reesc, ms }; resp.push(m); }
  else resto.push(p);
}
flow.set('chs_desej', d); flow.set('chs_pend', resto);
return [escreve, resp];
"""
GET = r"""
const live = flow.get('chs_live'), ts = flow.get('chs_ts') || 0, idade = ts ? Date.now() - ts : null;
msg.headers = { 'Content-Type': 'application/json' };
if (!live || idade === null || idade > 2500) { msg.statusCode = 503; msg.payload = { ok: false, erro: 'PLC sem leitura recente', idadeMs: idade }; return msg; }
const a16 = p => { const a = []; for (let i = 1; i <= 16; i++) a.push(live[p + i] === true); return a; };
msg.statusCode = 200;
msg.payload = { flow: 'chaves-simples-v0.2', banco: '56', habilitada: a16('Habilitada'), ligada: a16('Ligada'), cbLigar: a16('CbLigar'), habResp: a16('HabResp'), falhaRetorno: a16('FalhaRet'), contatorColado: a16('ContColado'),
  chaveSel: live.ChaveSel || 0, respEcoOk: live.RespEcoOk === true, bancoLigado: live.LigarBanco === true, comEt200Ok: live.ComEt200Ok === true, seletora: live.ComEt200Ok === true ? (live.SeletoraAuto === true ? 'auto' : 'manual') : null, idadeMs: idade, lidoEm: new Date().toISOString() };
return msg;
"""
D3JS = r"""// "Nunca confie no cliente": POST so da propria tela (Origin/Referer = mesmo host ou BT2_ORIGENS_OK) e em JSON.
const h = (msg.req && msg.req.headers) || {}, host = String(h.host || '').toLowerCase();
const extras = String(env.get('BT2_ORIGENS_OK') || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const hostDe = u => { try { return new URL(String(u)).host.toLowerCase(); } catch (e) { return null; } };
const origemDe = u => { try { return new URL(String(u)).origin.toLowerCase(); } catch (e) { return null; } };
let motivo = null;
if (h.origin !== undefined) { const o = String(h.origin).toLowerCase(); if (!((host && hostDe(o) === host) || extras.includes(o))) motivo = 'origem_nao_permitida'; }
else if (h.referer !== undefined) { const r = origemDe(h.referer); if (!((host && hostDe(h.referer) === host) || (r && extras.includes(r)))) motivo = 'origem_nao_permitida'; }
else motivo = 'sem_origem';
if (!motivo && !/^application\/json\s*(;|$)/i.test(String(h['content-type'] || ''))) motivo = 'content_type_invalido';
if (motivo) { msg.statusCode = 403; msg.payload = { ok: false, codigo: 'D3_' + motivo, erro: 'pedido recusado: so da propria tela, em JSON (' + motivo + ')' }; return [null, msg]; }
return [msg, null];
"""
def main():
    dst = os.path.join(FL, SAIDA + '.json')
    if os.path.exists(dst): sys.exit('JA EXISTE: ' + dst)
    base = json.load(open(os.path.join(FL, BASE + '.json'), encoding='utf8')); por = {n['id']: n for n in base}
    ep = dict(por['chv56_ep']); ep['id'] = 'chs56_ep'; ep['vartable'] = [v for v in por['chv56_ep']['vartable'] if v['name'].rstrip('0123456789') in USADOS]
    ep['info'] = 'Conexao S7 com o PLC de Ensaio (1515). Endereco = variavel PLC_IP (rack 0, slot 1). So le/escreve o DB3000 do BC56 (CbLigar, leituras). Ao importar, confira o IP do endpoint.'
    z = 'chs56_tab'
    def fn(i, nome, func, x, y, saidas, fios, info):
        return {'id': i, 'type': 'function', 'z': z, 'name': nome, 'func': func, 'outputs': saidas, 'timeout': 0, 'noerr': 0, 'initialize': '', 'finalize': '', 'libs': [], 'x': x, 'y': y, 'wires': fios, 'info': info}
    nos = [
        {'id': z, 'type': 'tab', 'label': 'Chaves BC56 SIMPLES v0.2', 'disabled': False, 'info': 'v0.2 (02/12/2026) - fluxo SIMPLES so do acionamento das chaves do BC56 (ver nota). USA AS MESMAS URLs do v3.18: deixe a aba v3.18 DESATIVADA ao usar esta (e vice-versa). Sem capacidade, Patamar, setup, tensao nem logs.'},
        {'id': 'chs56_nota', 'type': 'comment', 'z': z, 'name': 'Chaves BC56 SIMPLES v0.2 — leia o info (ícone i)', 'info': 'Clique -> s7 out (CbLigar) -> o s7 in de 200 ms CONFIRMA; se ainda nao igual, escreve de novo a cada 400 ms, ate 5 s -> responde 200 (ou 504 com as chaves que faltaram). Sem fila, sem espera de 450 ms. Seguranca (SB some -> CB cai) e do PLC (FB100).', 'x': 250, 'y': 40, 'wires': []},
        ep,
        {'id': 'chs56_get', 'type': 'http in', 'z': z, 'name': 'GET /api/chaves/56', 'url': '/api/chaves/56', 'method': 'get', 'upload': False, 'wires': [['chs56_fget']], 'x': 190, 'y': 120, 'info': 'Estado das chaves lido do cache da leitura ciclica do PLC (503 se a leitura tem mais de 2,5 s).'},
        fn('chs56_fget', 'monta o estado (cache)', GET, 470, 120, 1, [['chs56_resp']], 'Responde do cache do s7 in: habilitada, ligada (SB), cbLigar (CB), habResp, falhaRetorno, contatorColado, bancoLigado, comEt200Ok, seletora.'),
        {'id': 'chs56_lig', 'type': 'http in', 'z': z, 'name': 'POST /api/chaves/56/ligar', 'url': '/api/chaves/56/ligar', 'method': 'post', 'upload': False, 'wires': [['chs56_d3a']], 'x': 190, 'y': 220, 'info': 'Corpo {indice 1..16, ligar true/false}.'},
        fn('chs56_d3a', 'so da propria tela (D3)', D3JS, 450, 220, 2, [['chs56_fligar'], ['chs56_resp']], 'Recusa 403 pedido que nao veio da propria tela em JSON.'),
        fn('chs56_fligar', 'ligar / desligar uma chave', LIGAR, 700, 220, 2, [['chs56_s7w'], ['chs56_resp']], 'Valida, marca o valor desejado e escreve CbLigar agora. A resposta fica retida ate o PLC mostrar o valor (200) ou 5 s (504).'),
        {'id': 'chs56_lote', 'type': 'http in', 'z': z, 'name': 'POST /api/chaves/56/lote', 'url': '/api/chaves/56/lote', 'method': 'post', 'upload': False, 'wires': [['chs56_d3b']], 'x': 190, 'y': 320, 'info': 'Corpo {ligar:[..], desligar:[..]}.'},
        fn('chs56_d3b', 'so da propria tela (D3)', D3JS, 450, 320, 2, [['chs56_flote'], ['chs56_resp']], 'Igual a rota ligar.'),
        fn('chs56_flote', 'lote: varias chaves', LOTE, 700, 320, 2, [['chs56_s7w'], ['chs56_resp']], 'Mesmo mecanismo da rota ligar para varias chaves; UM bit por pedido S7 (o pedido unico com varios bits foi recusado pelo PLC real: 0x8104). Uma resposta so, quando todas confirmam.'),
        {'id': 'chs56_bco', 'type': 'http in', 'z': z, 'name': 'POST /api/chaves/56/banco', 'url': '/api/chaves/56/banco', 'method': 'post', 'upload': False, 'wires': [['chs56_d3c']], 'x': 190, 'y': 420, 'info': 'Corpo {ligar true/false}: Ligar/Desligar banco.'},
        fn('chs56_d3c', 'so da propria tela (D3)', D3JS, 450, 420, 2, [['chs56_fbco'], ['chs56_resp']], 'Igual a rota ligar.'),
        fn('chs56_fbco', 'ligar / desligar o banco', BANCO, 700, 420, 2, [['chs56_s7w'], ['chs56_resp']], 'Desligar sempre permitido; ligar so com ComEt200Ok e seletora em Auto. Escreve LigarBanco e segura a resposta ate o PLC mostrar.'),
        {'id': 'chs56_hab', 'type': 'http in', 'z': z, 'name': 'POST /api/chaves/56/habilitar', 'url': '/api/chaves/56/habilitar', 'method': 'post', 'upload': False, 'wires': [['chs56_d3d']], 'x': 190, 'y': 520, 'info': 'Corpo {indice 1..13, habilitada true/false}.'},
        fn('chs56_d3d', 'so da propria tela (D3)', D3JS, 450, 520, 2, [['chs56_fhab'], ['chs56_resp']], 'Igual a rota ligar.'),
        fn('chs56_fhab', 'habilitar / desabilitar chave', HABILITAR, 700, 520, 2, [['chs56_s7w'], ['chs56_resp']], 'Escreve Habilitada<N> e segura a resposta ate o PLC mostrar.'),
        {'id': 'chs56_sel', 'type': 'http in', 'z': z, 'name': 'POST /api/chaves/56/selecionar', 'url': '/api/chaves/56/selecionar', 'method': 'post', 'upload': False, 'wires': [['chs56_d3e']], 'x': 190, 'y': 620, 'info': 'Corpo {indice 0..13}.'},
        fn('chs56_d3e', 'so da propria tela (D3)', D3JS, 450, 620, 2, [['chs56_fsel'], ['chs56_resp']], 'Igual a rota ligar.'),
        fn('chs56_fsel', 'selecionar chave (calibracao)', SELECIONAR, 700, 620, 2, [['chs56_s7w'], ['chs56_resp']], 'Escreve ChaveSel (0 = nenhuma). So com banco ligado e chave habilitada.'),
        {'id': 'chs56_s7w', 'type': 's7 out', 'z': z, 'endpoint': 'chs56_ep', 'variable': '', 'name': 'escreve CbLigar (DB3000)', 'wires': [], 'x': 1010, 'y': 270, 'info': 'Escreve o bit CbLigarN do DB3000 (msg.variable). Unico no que escreve no PLC.'},
        {'id': 'chs56_s7r', 'type': 's7 in', 'z': z, 'endpoint': 'chs56_ep', 'mode': 'all', 'variable': '', 'diff': False, 'name': 'le DB3000 (a cada 200 ms)', 'wires': [['chs56_conc']], 'x': 200, 'y': 720, 'info': 'Leitura ciclica: alimenta o GET, a animacao do HTML e a conferencia dos pedidos.'},
        fn('chs56_conc', 'confere pedidos / reescreve', CONCILIA, 470, 720, 2, [['chs56_s7w'], ['chs56_resp']], 'Cache + conferencia: igual ao pedido -> responde 200; diferente -> reescreve a cada 400 ms; passou de 5 s -> 504 com as chaves que faltaram.'),
        {'id': 'chs56_resp', 'type': 'http response', 'z': z, 'name': 'HTTP response', 'statusCode': '', 'headers': {'Content-Type': 'application/json'}, 'x': 1010, 'y': 150, 'wires': [], 'info': 'Devolve a resposta HTTP.'},
        {'id': 'chs56_catch', 'type': 'catch', 'z': z, 'name': 'erro nao tratado', 'scope': None, 'uncaught': True, 'wires': [['chs56_f500']], 'x': 200, 'y': 820, 'info': 'Qualquer erro vira 500 (estado seguro).'},
        fn('chs56_f500', 'resposta 500', "msg.statusCode = 500; msg.payload = { ok: false, erro: 'erro interno: ' + String((msg.error && msg.error.message) || 'desconhecido') }; return msg;", 470, 820, 1, [['chs56_resp']], 'Resposta de erro.'),
    ]
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', SAIDA, len(nos), 'nos')
main()
