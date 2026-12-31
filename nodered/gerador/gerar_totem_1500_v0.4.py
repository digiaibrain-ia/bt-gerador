#!/usr/bin/env python3
"""gerar_totem_1500_v0.4.py — gera nodered/flows/bt2/totem-1500-api-v0.4.json a partir de totem/public/bancos/bc56.json e bc400.json.

PARA QUE SERVE (leigo): fluxo do Node-RED DO TOTEM para o PLC 1500 de ensaio. Cada banco tem um DB com a mesma estrutura do projeto principal:
  cb.ligar[1..16] = COMANDO · sb.ligada[1..16] = RETORNO · setup.habilitada[1..16] = habilitar/desabilitar.
O FB950 do PLC copia o CB para o SB (so para validar pedido e resposta). Este fluxo:
  GET  /api/totem/bc56               -> {ok, cb[16], sb[16], hab[16]} (cache da leitura S7 ciclica, 300 ms)
  POST /api/totem/bc56/chave         {indice:1..13, ligar} -> grava cb[n]; so responde 200 quando o RETORNO (sb[n]) confirma (ate 4 x 600 ms); se o PLC MANTEM o cb mas o sb so atrasou: 202 {pendente:true} (a tela segue lendo); se o cb foi recusado/derrubado: 504 "incerto"
  POST /api/totem/bc56/habilitar     {indice:1..13, habilitada} -> grava setup.habilitada[n] e confere pela releitura
Os enderecos vem do JSON do banco (DB e primeiro bit de cb, sb e habilitada). O IP do PLC vem da variavel de ambiente PLC_TOTEM_IP (nunca no Git).
Regras minimas (sem fila nem intertravas de producao): indice valido, ligar so em chave habilitada, leitura recente (<= 2,5 s).
USO: python3 nodered/gerador/gerar_totem_1500_v0.4.py
"""
import json, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parents[2]
BANCOS = [json.loads((R / 'totem/public/bancos' / f).read_text(encoding='utf-8')) for f in ('bc56.json', 'bc400.json')]
saida = []

def endereco(db, primeiro, n):
    m = re.fullmatch(r'X(\d+)\.(\d)', primeiro); assert m, primeiro
    off = int(m.group(1)) * 8 + int(m.group(2)) + (n - 1)
    return 'DB%d,X%d.%d' % (db, off // 8, off % 8)

for b in BANCOS:
    r, p = b['rota'], 'tot_' + b['rota'] + '_'
    tab = p + 'tab'; N = len(b['chavesKw']); pl = b['plc']; db = pl['db']
    vt = []
    for pref, campo in (('cb', 'cb'), ('sb', 'sb'), ('hab', 'habilitada')):
        vt += [{'name': '%s%d' % (pref, n), 'addr': endereco(db, pl[campo], n)} for n in range(1, 17)]
    no = lambda **k: dict(k, z=tab)
    f_cache = ("const v = msg.payload || {}, lista = p => { const a = []; for (let i = 1; i <= 16; i++) a.push(v[p + i] === true); return a; };\n"
               "flow.set('cb', lista('cb')); flow.set('sb', lista('sb')); flow.set('hab', lista('hab')); flow.set('ts', Date.now());\nreturn null;")
    f_get = ("const ts = flow.get('ts') || 0;\nmsg.headers = { 'Content-Type': 'application/json' };\n"
             "if (!flow.get('cb') || Date.now() - ts > 2500) { msg.statusCode = 503; msg.payload = { ok: false, erro: 'PLC sem leitura recente (' + (ts ? Math.round((Date.now() - ts) / 1000) + ' s' : 'nenhuma ainda') + ') - verifique rede/PLC e o DB%d' }; return msg; }\n"
             "msg.statusCode = 200; msg.payload = { ok: true, flow: 'totem-1500-v0.4', banco: '%s', db: %d, cb: flow.get('cb'), sb: flow.get('sb'), hab: flow.get('hab'), idadeMs: Date.now() - ts };\nreturn msg;" % (db, b['id'], db))
    comum = ("const b = msg.payload || {}, N = %d;\n"
             "const falha = (code, t) => { msg.statusCode = code; msg.headers = { 'Content-Type': 'application/json' }; msg.payload = { ok: false, erro: t }; return [null, null, msg]; };\n"
             "if (!Number.isInteger(b.indice) || b.indice < 1 || b.indice > N) return falha(400, 'indice deve ser inteiro de 1 a ' + N);\n"
             "if (!flow.get('cb') || Date.now() - (flow.get('ts') || 0) > 2500) return falha(503, 'PLC sem leitura recente - comando NAO enviado');\n" % N)
    f_chave = (comum +
               "if (typeof b.ligar !== 'boolean') return falha(400, 'ligar deve ser true/false');\n"
               "if (b.ligar && flow.get('hab')[b.indice - 1] !== true) return falha(400, 'chave ' + b.indice + ' esta desabilitada (habilite antes de ligar)');\n"
               "msg._tipo = 'chave'; msg._i = b.indice; msg._v = b.ligar; msg._tent = 0;\n"
               "return [{ variable: 'cb' + b.indice, payload: b.ligar }, msg, null];     // grava o COMANDO (cb) no DB%d" % db)
    f_hab = (comum +
             "if (typeof b.habilitada !== 'boolean') return falha(400, 'habilitada deve ser true/false');\n"
             "msg._tipo = 'hab'; msg._i = b.indice; msg._v = b.habilitada; msg._tent = 0;\n"
             "return [{ variable: 'hab' + b.indice, payload: b.habilitada }, msg, null];  // grava habilitar/desabilitar no DB%d" % db)
    f_conf = ("const cb = flow.get('cb') || [], sb = flow.get('sb') || [], hab = flow.get('hab') || [], i = msg._i - 1, v = msg._v;\n"
              "msg.headers = { 'Content-Type': 'application/json' };\n"
              "const ok = msg._tipo === 'chave' ? (cb[i] === v && sb[i] === v) : (hab[i] === v);     // chave: so vale quando o RETORNO (sb) confirma\n"
              "if (ok) { msg.statusCode = 200; msg.payload = msg._tipo === 'chave' ? { ok: true, indice: msg._i, ligar: v, cb: cb[i], sb: sb[i] } : { ok: true, indice: msg._i, habilitada: v }; return [msg, null]; }\n"
              "if (++msg._tent < 4) return [null, msg];                                              // ainda nao leu o valor novo: espera mais 600 ms\n"
              "if (msg._tipo === 'chave' && cb[i] === v) { msg.statusCode = 202; msg.payload = { ok: true, pendente: true, indice: msg._i, ligar: v, cb: cb[i], sb: sb[i], aviso: 'comando mantido no PLC (cb ' + cb[i] + '), mas o retorno (SB) ainda nao confirmou (sb ' + sb[i] + ') - continue lendo o estado' }; return [msg, null]; }   // v0.4: so atrasou: NAO e erro\n"
              "msg.statusCode = 504; msg.payload = { ok: false, incerto: true, erro: msg._tipo === 'chave' ? 'o PLC nao manteve o comando (cb ' + cb[i] + ', sb ' + sb[i] + ', esperado ' + v + ') - recusado ou derrubado, confira o estado antes de repetir' : 'habilitar/desabilitar enviado, mas o PLC nao mostrou o bit (lido ' + hab[i] + ', esperado ' + v + ')' };\n"
              "return [msg, null];")
    saida += [
        {'id': tab, 'type': 'tab', 'label': 'TOTEM · %s (CB / SB / habilita, DB%d) v0.4' % (b['nome'], db), 'disabled': False, 'info': 'Gerado por nodered/gerador/gerar_totem_1500_v0.4.py a partir de totem/public/bancos/%s.json. IP do PLC: variavel PLC_TOTEM_IP.' % r, 'env': []},
        {'id': p + 'ep', 'type': 's7 endpoint', 'transport': 'iso-on-tcp', 'address': '${PLC_TOTEM_IP}', 'port': '102', 'rack': '0', 'slot': '1', 'localtsaphi': '01', 'localtsaplo': '00',
         'remotetsaphi': '01', 'remotetsaplo': '00', 'connmode': 'rack-slot', 'adapter': '', 'busaddr': '2', 'cycletime': '300', 'timeout': '2000', 'name': 'PLC 1500 de ensaio (DB%d)' % db, 'vartable': vt},
        no(id=p + 'in', type='s7 in', endpoint=p + 'ep', mode='all', variable='', diff=False, name='le DB%d (cb, sb, hab)' % db, x=200, y=60, wires=[[p + 'cache']]),
        no(id=p + 'cache', type='function', name='guarda cb / sb / hab (cache)', func=f_cache, outputs=1, noerr=0, initialize='', finalize='', libs=[], x=470, y=60, wires=[[]]),
        no(id=p + 'get', type='http in', name='GET /api/totem/%s' % r, url='/api/totem/%s' % r, method='get', upload=False, x=180, y=140, wires=[[p + 'getf']]),
        no(id=p + 'getf', type='function', name='monta resposta', func=f_get, outputs=1, noerr=0, initialize='', finalize='', libs=[], x=450, y=140, wires=[[p + 'resp']]),
        no(id=p + 'post', type='http in', name='POST /api/totem/%s/chave' % r, url='/api/totem/%s/chave' % r, method='post', upload=False, x=200, y=240, wires=[[p + 'postf']]),
        no(id=p + 'postf', type='function', name='valida e grava CB', func=f_chave, outputs=3, noerr=0, initialize='', finalize='', libs=[], x=470, y=240, wires=[[p + 's7w'], [p + 'atraso'], [p + 'resp']]),
        no(id=p + 'posth', type='http in', name='POST /api/totem/%s/habilitar' % r, url='/api/totem/%s/habilitar' % r, method='post', upload=False, x=210, y=340, wires=[[p + 'posthf']]),
        no(id=p + 'posthf', type='function', name='valida e grava habilitada', func=f_hab, outputs=3, noerr=0, initialize='', finalize='', libs=[], x=480, y=340, wires=[[p + 's7w'], [p + 'atraso'], [p + 'resp']]),
        no(id=p + 's7w', type='s7 out', endpoint=p + 'ep', variable='', name='escreve no DB%d' % db, x=780, y=290, wires=[]),
        no(id=p + 'atraso', type='delay', name='espera 600 ms (> ciclo S7 300 ms)', pauseType='delay', timeout='600', timeoutUnits='milliseconds', rate='1', nbRateUnits='1', rateUnits='second',
           randomFirst='1', randomLast='5', randomUnits='seconds', drop=False, outputs=1, x=790, y=360, wires=[[p + 'confere']]),
        no(id=p + 'confere', type='function', name='confere pela releitura (SB)', func=f_conf, outputs=2, noerr=0, initialize='', finalize='', libs=[], x=1070, y=360, wires=[[p + 'resp'], [p + 'atraso']]),
        no(id=p + 'resp', type='http response', name='HTTP response', statusCode='', headers={'Content-Type': 'application/json'}, x=1120, y=140, wires=[]),
    ]
txt = json.dumps(saida)
erros = []
if re.search(r'(?<![\w.])\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\w.])', txt): erros.append('IP no fluxo (IPs nao vao ao Git)')
if '${PLC_TOTEM_IP}' not in txt: erros.append('falta ${PLC_TOTEM_IP}')
if re.search(r'DB(3000|3002|3100|3102)\b', txt): erros.append('endereco de DB do projeto principal')
ids = [n['id'] for n in saida]
if len(ids) != len(set(ids)): erros.append('ids duplicados')
if erros: sys.exit('ERRO: ' + '; '.join(erros))
dest = R / 'nodered/flows/bt2/totem-1500-api-v0.4.json'
dest.write_text(json.dumps(saida, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Gerado:', dest.relative_to(R), len(saida), 'nos')
