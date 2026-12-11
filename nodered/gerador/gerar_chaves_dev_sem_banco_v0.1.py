#!/usr/bin/env python3
"""Gera os fluxos de chaves v3.20 (BC56 e BC400) a partir dos v3.19: modo DEV "sem Ligar banco".
v0.1 (11/12/2026). NAO aplica nada: so grava JSON novo em nodered/flows/bt2/ (v3.19 fica intacto).
Regras (aprovadas pelo Reginaldo em 11/12/2026): so com SIDSE; seletora Manual (local) NAO e liberada; DSE real derruba na hora.
O que muda no fluxo:
  1. vartable: DevSemBanco (X460.1) e DevHb (X460.2) = pedido do HTML; DevAtivo (X462.2) e DseRealVisto (X462.3) = resposta do PLC.
  2. rota nova POST /api/chaves/<bc>/dev {ativo, fonte} (so da propria tela; ativo:true exige leitura fresca, ComEt200Ok, seletora Auto, sem DSE real, fonte SIDSE).
     Cada POST ativo:true e um "batimento": inverte DevHb. O PLC derruba o modo se o batimento parar (watchdog).
  3. a checagem "banco desligado" (409) passa quando LigarBanco OU DevAtivo (o PLC continua sendo a autoridade).
  4. GET devolve devSemBanco/dseRealVisto; vigia "HTML sumiu" tambem derruba o modo DEV.
"""
import json, re, sys, os
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BANCOS = [('56', 'chv56', '3000'), ('400', 'chv400', '3100')]

def gera(bc, p, db):
    src = os.path.join(RAIZ, 'nodered/flows/bt2/chaves-%s-api-v3.19.json' % bc)
    dst = os.path.join(RAIZ, 'nodered/flows/bt2/chaves-%s-api-v3.20.json' % bc)
    f = json.load(open(src, encoding='utf-8'))
    por = {n['id']: n for n in f}
    tab, ep = p + '_tab', p + '_ep'
    # 1) vartable (leitura e escrita usam o mesmo nome)
    vt = por[ep]['vartable']
    base = [v for v in vt if v['name'] == 'LigarBanco'][0]
    assert base['addr'] == 'DB%s,X460.0' % db, base
    for nome, addr in (('DevSemBanco', 'X460.1'), ('DevHb', 'X460.2'), ('DevAtivo', 'X462.2'), ('DseRealVisto', 'X462.3')):
        assert nome not in [v['name'] for v in vt]
        vt.append({'addr': 'DB%s,%s' % (db, addr), 'name': nome})
    # 2) checagem do banco desligado
    n_chk = 0
    for n in f:
        fn = n.get('func')
        if not fn: continue
        novo = fn.replace('live.LigarBanco !== true', '!(live.LigarBanco === true || live.DevAtivo === true)')   # v3.20: liberado = Ligar banco OU modo DEV (PLC decide)
        n_chk += fn.count('live.LigarBanco !== true')
        novo = novo.replace('bancoLigado: read.LigarBanco === true,', 'bancoLigado: read.LigarBanco === true, devSemBanco: read.DevAtivo === true, dseRealVisto: read.DseRealVisto === true,')
        if n['id'] == p + '_wd_html':
            a = 'const bancoLig = live.LigarBanco === true;'
            assert a in novo
            novo = novo.replace(a, 'const bancoLig = live.LigarBanco === true || live.DevAtivo === true;   // v3.20: modo DEV tambem conta')
        if n['id'] == p + '_monta':
            a = "writes.push({ variable: 'LigarBanco', payload: false });   // v2.4: vigia tambem desliga o banco"
            assert a in novo, 'ZERAR'
            novo = novo.replace(a, a + "\n  writes.push({ variable: 'DevSemBanco', payload: false });   // v3.20: vigia derruba tambem o modo DEV")
        n['func'] = novo
    assert n_chk == 6, n_chk
    # 3) rota nova /dev
    d3 = por[p + '_in_banco_d3']['func']
    val = r"""// v3.20 (11/12/2026) - modo DEV "sem Ligar banco" (so teste com SIDSE; nunca em producao com DSE real).
// ativo:true  = pedido + batimento (o HTML repete a cada 2 s). Exige leitura fresca, comunicacao 1515-ET200, seletora em Auto,
//               DSE real ausente e fonte SIDSE. O PLC repete as mesmas regras e e a autoridade (watchdog de 10 s).
// ativo:false = sempre permitido (seguranca). Nao liga nem desliga chave: so libera o comando das chaves.
const b = msg.payload || {};
const falha = (t, code) => { msg.statusCode = code || 400; msg.headers = { 'Content-Type': 'application/json' }; msg.payload = { ok: false, erro: t }; return [null, msg]; };
if (typeof b.ativo !== 'boolean') return falha('ativo deve ser true/false');
const w = [];
if (b.ativo) {
  const live = flow.get('P_live'); const ts = flow.get('P_live_ts') || 0;
  if (!live) return falha('aguardando a 1a leitura do PLC - tente de novo em instantes', 503);
  if (Date.now() - ts > 2500) return falha('sem leitura recente do PLC - modo DEV NAO enviado', 503);
  if (b.fonte !== 'SIDSE') return falha('modo DEV so com a fonte SIDSE (simulador ideal)', 409);
  if (live.DseRealVisto === true) return falha('DSE real presente - modo DEV recusado', 409);
  if (live.ComEt200Ok !== true) return falha('sem comunicacao 1515-ET200 - modo DEV recusado', 409);
  if (live.SeletoraAuto !== true) return falha('seletora do banco BCBC em Manual (local) - o modo DEV nao libera a seletora', 409);
  const hb = !flow.get('P_devhb'); flow.set('P_devhb', hb);
  w.push({ variable: 'DevSemBanco', payload: true }, { variable: 'DevHb', payload: hb });
} else {
  w.push({ variable: 'DevSemBanco', payload: false });
}
msg.statusCode = 200; msg.headers = { 'Content-Type': 'application/json' };
msg.payload = { ok: true, pedido: b.ativo };
return [w, msg];
""".replace('P_live_ts', p + '_live_ts').replace('P_live', p + '_live').replace('P_devhb', p + '_devhb').replace('BCBC', 'BC' + bc)
    ids = {k: '%s_dev_%s' % (p, k) for k in ('in', 'd3', 'val', 'w', 'lo')}
    G = p + '_dev_g'
    novos = [
        {'id': ids['in'], 'type': 'http in', 'z': tab, 'name': 'POST /api/chaves/%s/dev' % bc, 'url': '/api/chaves/%s/dev' % bc, 'method': 'post', 'upload': False, 'wires': [[ids['d3']]], 'x': 265, 'y': 1560, 'g': G},
        {'id': ids['d3'], 'type': 'function', 'z': tab, 'name': 'guarda escrita (D3)', 'func': d3, 'outputs': 2, 'timeout': 0, 'noerr': 0, 'initialize': '', 'finalize': '', 'libs': [], 'wires': [[ids['val']], [ids['lo']]], 'x': 520, 'y': 1560, 'g': G},
        {'id': ids['val'], 'type': 'function', 'z': tab, 'name': 'valida DEV sem Ligar banco', 'func': val, 'outputs': 2, 'timeout': 0, 'noerr': 0, 'initialize': '', 'finalize': '', 'libs': [], 'wires': [[ids['w']], [ids['lo']]], 'x': 790, 'y': 1560, 'g': G,
         'info': 'Modo DEV (so SIDSE). Grava DevSemBanco/DevHb no PLC (DB%s, X460.1/X460.2), fora da fila de comandos de chave. O PLC decide e derruba o modo sozinho.' % db},
        {'id': ids['w'], 'type': 's7 out', 'z': tab, 'endpoint': ep, 'variable': '', 'name': 'escreve DEV (DB%s)' % db, 'wires': [], 'x': 1100, 'y': 1540, 'g': G},
        {'id': ids['lo'], 'type': 'link out', 'z': tab, 'name': '→ HTTP response', 'links': [p + '_tab_li_2'], 'x': 1100, 'y': 1590, 'wires': [], 'g': G, 'mode': 'link'},
    ]
    # a validacao devolve [escritas, resposta]: a resposta tambem precisa chegar ao link out
    por[ids['val']] = novos[2]
    novos[2]['wires'] = [[ids['w']], [ids['lo']]]
    f.extend(novos)
    f.append({'id': G, 'type': 'group', 'z': tab, 'name': 'POST /api/chaves/%s/dev (v3.20, modo DEV sem Ligar banco)' % bc, 'style': {'label': True, 'fill': '#fef3c7', 'stroke': '#64748b'}, 'nodes': list(ids.values()), 'x': 125, 'y': 1500, 'w': 1200, 'h': 140})
    por[p + '_tab_li_2']['links'].append(ids['lo'])
    # 4) rotulos de versao
    por[tab]['label'] = por[tab]['label'].replace('v3.19', 'v3.20')
    cab = por[p + '_tab_nota_cab']
    cab['name'] = cab['name'].replace('v3.19', 'v3.20')
    cab['info'] = (cab.get('info') or '') + '\n\n**v3.20 (11/12/2026):** modo DEV "sem Ligar banco" (so SIDSE): rota POST /api/chaves/%s/dev; a recusa 409 "banco desligado" passa quando o PLC informa DevAtivo. Exige FB101 v0.10 + DB%s v0.4 no PLC (aplicar JUNTOS, com backup e OK).' % (bc, db)
    json.dump(f, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=4)
    print('gerado', dst, len(f), 'nos')

for bc, p, db in BANCOS:
    gera(bc, p, db)
