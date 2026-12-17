#!/usr/bin/env python3
"""gerar_totem_bits_v0.2.py — gera nodered/flows/bt2/totem-bits-api-v0.2.json a partir de totem/public/bancos/bc56.json e bc400.json.

PARA QUE SERVE (leigo): o totem liga/desliga UM BIT POR CHAVE em um DB do PLC de ensaio (um DB por banco). Este script monta o fluxo do Node-RED do totem:
  GET  /api/totem/bc56          -> devolve os 16 bits lidos do DB (cache da leitura S7 ciclica)
  POST /api/totem/bc56/chave    {indice:1..13, ligar:true|false} -> grava o bit e CONFIRMA pela releitura (ate 3 tentativas de 600 ms); 504 se o PLC nao mostrar o bit
O endereco de cada bit vem do JSON do banco (DB e primeiro bit); o IP do PLC vem da variavel de ambiente PLC_TOTEM_IP (nunca no Git).
Fluxo pequeno e proprio (nao e copia do v3.19): so le/escreve os bits. Sem fila, sem intertravas — o PLC nao tem logica sobre estes bits.
USO: python3 nodered/gerador/gerar_totem_bits_v0.2.py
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
    r, p = b['rota'], 'bit_' + b['rota'] + '_'          # prefixo dos ids: bit_bc56_
    tab = p + 'tab'; N = len(b['chavesKw']); db = b['plc']['db']
    vt = [{'name': 'ch%d' % n, 'addr': endereco(db, b['plc']['primeiroBit'], n)} for n in range(1, 17)]
    no = lambda **k: dict(k, z=tab) if k.get('type') != 'tab' and k.get('type') != 's7 endpoint' else k
    fx = 40
    f_get = (
        "const lido = flow.get('bits'), ts = flow.get('ts') || 0;\n"
        "msg.headers = { 'Content-Type': 'application/json' };\n"
        "if (!lido || Date.now() - ts > 2500) { msg.statusCode = 503; msg.payload = { ok: false, erro: 'PLC sem leitura recente (' + (ts ? Math.round((Date.now() - ts) / 1000) + ' s' : 'nenhuma ainda') + ') - verifique rede/PLC e o DB%d' }; return msg; }\n"
        "msg.statusCode = 200; msg.payload = { ok: true, flow: 'totem-bits-v0.2', banco: '%s', db: %d, bits: lido, idadeMs: Date.now() - ts };\n"
        "return msg;" % (db, b['id'], db))
    f_cache = ("const v = msg.payload || {}, bits = [];\n"
               "for (let i = 1; i <= 16; i++) bits.push(v['ch' + i] === true);\n"
               "flow.set('bits', bits); flow.set('ts', Date.now());\nreturn null;")
    f_post = (
        "const b = msg.payload || {}, N = %d;\n"
        "const falha = (code, t) => { msg.statusCode = code; msg.headers = { 'Content-Type': 'application/json' }; msg.payload = { ok: false, erro: t }; return [null, null, msg]; };\n"
        "if (!Number.isInteger(b.indice) || b.indice < 1 || b.indice > N) return falha(400, 'indice deve ser inteiro de 1 a ' + N);\n"
        "if (typeof b.ligar !== 'boolean') return falha(400, 'ligar deve ser true/false');\n"
        "const ts = flow.get('ts') || 0;\n"
        "if (!flow.get('bits') || Date.now() - ts > 2500) return falha(503, 'PLC sem leitura recente - comando NAO enviado');\n"
        "msg._i = b.indice; msg._ligar = b.ligar; msg._tent = 0;\n"
        "const w = { variable: 'ch' + b.indice, payload: b.ligar };           // 1 bit: ch<n> -> DB%d\n"
        "return [w, msg, null];" % (N, db))
    f_confere = (
        "const bits = flow.get('bits') || [], ok = bits[msg._i - 1] === msg._ligar;\n"
        "msg.headers = { 'Content-Type': 'application/json' };\n"
        "if (ok) { msg.statusCode = 200; msg.payload = { ok: true, indice: msg._i, ligar: msg._ligar, lido: bits[msg._i - 1] }; return [msg, null]; }\n"
        "if (++msg._tent < 3) return [null, msg];                               // ainda nao leu o bit novo: espera mais 600 ms\n"
        "msg.statusCode = 504; msg.payload = { ok: false, incerto: true, erro: 'comando enviado, mas o PLC nao mostrou o bit (lido ' + bits[msg._i - 1] + ', esperado ' + msg._ligar + ') - confira o estado antes de repetir' };\n"
        "return [msg, null];")
    saida += [
        {'id': tab, 'type': 'tab', 'label': 'TOTEM · %s (1 bit por chave, DB%d) v0.2' % (b['nome'], db), 'disabled': False, 'info': 'Gerado por nodered/gerador/gerar_totem_bits_v0.2.py a partir de totem/public/bancos/%s.json. IP do PLC: variavel PLC_TOTEM_IP.' % r, 'env': []},
        {'id': p + 'ep', 'type': 's7 endpoint', 'transport': 'iso-on-tcp', 'address': '${PLC_TOTEM_IP}', 'port': '102', 'rack': '0', 'slot': '1', 'localtsaphi': '01', 'localtsaplo': '00',
         'remotetsaphi': '01', 'remotetsaplo': '00', 'connmode': 'rack-slot', 'adapter': '', 'busaddr': '2', 'cycletime': '300', 'timeout': '2000', 'name': 'PLC de ensaio (DB%d)' % db, 'vartable': vt},
        no(id=p + 'in', type='s7 in', endpoint=p + 'ep', mode='all', variable='', diff=False, name='le DB%d (16 bits)' % db, x=200, y=60, wires=[[p + 'cache']]),
        no(id=p + 'cache', type='function', name='guarda os 16 bits (cache)', func=f_cache, outputs=1, noerr=0, initialize='', finalize='', libs=[], x=470, y=60, wires=[[]]),
        no(id=p + 'get', type='http in', name='GET /api/totem/%s' % r, url='/api/totem/%s' % r, method='get', upload=False, x=180, y=140, wires=[[p + 'getf']]),
        no(id=p + 'getf', type='function', name='monta resposta', func=f_get, outputs=1, noerr=0, initialize='', finalize='', libs=[], x=450, y=140, wires=[[p + 'resp']]),
        no(id=p + 'post', type='http in', name='POST /api/totem/%s/chave' % r, url='/api/totem/%s/chave' % r, method='post', upload=False, x=200, y=240, wires=[[p + 'postf']]),
        no(id=p + 'postf', type='function', name='valida e grava 1 bit', func=f_post, outputs=3, noerr=0, initialize='', finalize='', libs=[], x=470, y=240, wires=[[p + 's7w'], [p + 'atraso'], [p + 'resp']]),
        no(id=p + 's7w', type='s7 out', endpoint=p + 'ep', variable='', name='escreve o bit no DB%d' % db, x=760, y=200, wires=[]),
        no(id=p + 'atraso', type='delay', name='espera 600 ms (> ciclo S7 300 ms)', pauseType='delay', timeout='600', timeoutUnits='milliseconds', rate='1', nbRateUnits='1', rateUnits='second',
           randomFirst='1', randomLast='5', randomUnits='seconds', drop=False, outputs=1, x=770, y=260, wires=[[p + 'confere']]),
        no(id=p + 'confere', type='function', name='confere pela releitura', func=f_confere, outputs=2, noerr=0, initialize='', finalize='', libs=[], x=1050, y=260, wires=[[p + 'resp'], [p + 'atraso']]),
        no(id=p + 'resp', type='http response', name='HTTP response', statusCode='', headers={'Content-Type': 'application/json'}, x=1100, y=140, wires=[]),
    ]
txt = json.dumps(saida)
erros = []
if re.search(r'(?<![\w.])\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\w.])', txt): erros.append('IP no fluxo (IPs nao vao ao Git)')
if '${PLC_TOTEM_IP}' not in txt: erros.append('falta ${PLC_TOTEM_IP}')
ids = [n['id'] for n in saida]
if len(ids) != len(set(ids)): erros.append('ids duplicados')
if erros: sys.exit('ERRO: ' + '; '.join(erros))
dest = R / 'nodered/flows/bt2/totem-bits-api-v0.2.json'
dest.write_text(json.dumps(saida, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Gerado:', dest.relative_to(R), len(saida), 'nos')
