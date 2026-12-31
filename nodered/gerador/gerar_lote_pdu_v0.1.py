#!/usr/bin/env python3
"""gerar_lote_pdu_v0.1.py — o LOTE passa a ser UM unico pedido S7 (varios bits no mesmo PDU) · 02/12/2026

PARA QUE SERVE (leigo): na bancada, ~7 % de CADA bit escrito nao "pega" na primeira tentativa (individual ~5 %, grupo de 3 ~25 %, grupo de 8 ~50 %: bate com 1-(0,93)^N). O lote
mandava N pedidos S7 separados e paralelos (um por bit). Agora manda UM pedido so com todos os bits (o 's7 out' aceita lista de variaveis + lista de valores): o PLC trata o pedido de
uma vez, na ordem (desligar primeiro, depois ligar). E um EXPERIMENTO com ganho certo (menos pedidos, mais rapido): se a perda por bit cair, a causa eram pedidos paralelos; se continuar ~7 % por bit, nao eram.
O QUE MUDA (so rota LOTE e a reescrita do lote): no 'monta escritas por variavel', o lote e a reescrita do lote saem como 1 mensagem {variable:[...], payload:[...]}. O resto (janela, quarentena, reescrita, 504) fica igual.
Versoes: chaves-56 v3.15 -> v3.16 | chaves-400 v3.14 -> v3.15 | chaves-550 v1.15 -> v1.16 | chaves-595 v1.15 -> v1.16 (as anteriores ficam intactas).
USO: python3 nodered/gerador/gerar_lote_pdu_v0.1.py
"""
import json, os, re, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLUXOS = os.path.join(RAIZ, 'nodered', 'flows', 'bt2')
DATA = '02/12/2026'
PARES = [('chaves-56-api-v3.15', 'chaves-56-api-v3.16', 'chv56'), ('chaves-400-api-v3.14', 'chaves-400-api-v3.15', 'chv400'),
         ('chaves-550-api-v1.15', 'chaves-550-api-v1.16', 'chv550'), ('chaves-595-api-v1.15', 'chaves-595-api-v1.16', 'chv595')]
A1 = "return [writes, { payload: null, _reqId: ctx.reqId }, null, w2, null];"
N1 = ("// v%(v)s: o LOTE vai num UNICO pedido S7 (varios bits no mesmo PDU, na ordem: desligar primeiro) em vez de N pedidos paralelos\n"
      "if (rota === 'LOTE' && writes.length > 1) { const um = { variable: writes.map(x => x.variable), payload: writes.map(x => x.payload), _reqId: ctx.reqId }; writes.length = 0; writes.push(um); }\n" + A1)
A2 = "  return [w, { payload: null, _reqId: ctx.reqId }, null];   // escreve -> espera 450 ms -> le -> confere (mesmo caminho da escrita normal)"
N2 = ("  if (ctx.rota === 'LOTE' && w.length > 1) { const um = { variable: w.map(x => x.variable), payload: w.map(x => x.payload), _reqId: ctx.reqId }; w.length = 0; w.push(um); }   // v%(v)s: reescrita do lote tambem num pedido so\n" + A2)

def troca(t, a, b, onde):
    assert t.count(a) == 1, 'ancora nao bate (%s)' % onde
    return t.replace(a, b)

def gera(de, para, pref):
    org, dst = os.path.join(FLUXOS, de + '.json'), os.path.join(FLUXOS, para + '.json')
    if os.path.exists(dst): sys.exit('JA EXISTE: ' + dst)
    nos = json.load(open(org, encoding='utf8')); por = {n['id']: n for n in nos}
    v = re.search(r'v\d+\.\d+', para.replace('chaves-', '').replace('-api-', ' ')).group(0); d = {'v': v[1:]}
    m = por[pref + '_monta']; m['func'] = troca(troca(m['func'], A1, N1 % d, 'monta fim'), A2, N2 % d, 'monta reescreve')
    tab = next(n for n in nos if n['type'] == 'tab'); tab['label'] = re.sub(r'v\d+\.\d+', v, tab['label'])
    tab['info'] = ('%s (%s) - o LOTE (e a reescrita do lote) vai num UNICO pedido S7 com todos os bits, em vez de um pedido por bit. Nada mais mudou em relacao a %s.\n\n' % (v, DATA, de)) + (tab.get('info') or '')
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', para)

if __name__ == '__main__':
    for de, para, pref in PARES:
        if not os.path.exists(os.path.join(FLUXOS, de + '.json')): sys.exit('falta ' + de)
    for de, para, pref in PARES: gera(de, para, pref)
