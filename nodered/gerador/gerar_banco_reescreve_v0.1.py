#!/usr/bin/env python3
"""gerar_banco_reescreve_v0.1.py - v3.19 (BC56) e v3.18 (BC400): LIGAR BANCO passa a reescrever; capacidade sai do fluxo (03/12/2026)

CAUSA (teste de Patamar 02/12/2026): o POST /banco escrevia cbBanco.ligar UMA vez. A 1a escrita perde o bit em ~7 % dos casos (visto nas chaves);
na rota BANCO isso virava 504 "PLC nao manteve o Ligar banco" + QUARENTENA de 10 s (o clique seguinte tomava 503): ~15 s para a tela voltar.
O FB101 so zera LigarBanco se seletora sai de Auto ou ComOk cai; nos DBs de 21:35 as duas estavam TRUE.
MUDANCAS (so nos nos 'confere' e 'monta' + aba; o resto fica igual):
 1) BANCO reescreve como LIGAR (REESCREVE_APOS_MS / REESCREVE_MAX); so reescreve a variavel LigarBanco (idempotente, mesmo valor).
 2) BANCO nao entra em quarentena (ligar/desligar banco e idempotente; nao deve travar o proximo clique). Chaves/lote seguem com quarentena.
 3) Mensagem do 504 passa a dizer "nao confirmado apos reescrita (escrita perdida, ou FB101 zerou: veja SeletoraAuto/ComOk)".
 4) CAPACIDADE (C1/C2) sai do fluxo: decisao do Reginaldo - limite/degrau ficam nos FBs do PLC, o fluxo so escreve e confere.
    Remove 4 nos C1 + grupo + c2_limite + c2_reserva e religa val_lig -> fila e revalida -> monta/wd. Medidor nao usa mais esse limite no Node-RED.
Versoes: chaves-56 v3.18 -> v3.19 | chaves-400 v3.17 -> v3.18 | chaves-550 v1.18 -> v1.19 | chaves-595 v1.18 -> v1.19 (as anteriores ficam intactas).
USO: python3 nodered/gerador/gerar_banco_reescreve_v0.1.py
"""
import json, os, re, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLUXOS = os.path.join(RAIZ, 'nodered', 'flows', 'bt2'); DATA = '03/12/2026'
PARES = [('chaves-56-api-v3.18', 'chaves-56-api-v3.19', 'chv56'), ('chaves-400-api-v3.17', 'chaves-400-api-v3.18', 'chv400'),
         ('chaves-550-api-v1.18', 'chaves-550-api-v1.19', 'chv550'), ('chaves-595-api-v1.18', 'chaves-595-api-v1.19', 'chv595')]   # 03/12/2026: decisao do Reginaldo - os 4 bancos
def troca(s, a, b, n=1):
    assert s.count(a) == n, 'esperava %d de %r, achei %d' % (n, a[:60], s.count(a)); return s.replace(a, b)
def gera(de, para, p):
    org, dst = os.path.join(FLUXOS, de + '.json'), os.path.join(FLUXOS, para + '.json')
    if os.path.exists(dst): print('ja existe (mantido):', para); return
    nos = json.load(open(org, encoding='utf8')); por = {n['id']: n for n in nos}
    v = re.search(r'v\d+\.\d+', para).group(0)
    # --- confere: BANCO reescreve, sem quarentena, mensagem nova
    c = por[p + '_confere']['func']
    c = troca(c, "(ctx.rota === 'LIGAR' || ctx.rota === 'LOTE') && falta", "(ctx.rota === 'LIGAR' || ctx.rota === 'LOTE' || ctx.rota === 'BANCO') && falta")   # v3.19
    c = troca(c, "  const q = flow.get('" + p + "_quar') || {};\n  const ate",
              "  if (ctx.rota === 'BANCO') { ctx.lerAgora = false; flow.set('" + p + "_ctx', ctx); corpo.incerto = true; corpo.erro = 'Ligar/Desligar banco nao confirmado apos reescrita (escrita perdida, ou FB101 zerou: veja SeletoraAuto/ComOk)'; return fim(504, corpo); }   // v3.19: banco e idempotente, SEM quarentena\n  const q = flow.get('" + p + "_quar') || {};\n  const ate")
    c = troca(c, "'leitura de volta nao conferiu: cbBanco.ligar ainda TRUE' });", "'leitura de volta nao conferiu: cbBanco.ligar ainda TRUE' }, ['LigarBanco']);")   # lista do que falta -> habilita a reescrita
    por[p + '_confere']['func'] = c
    # --- monta: guarda da reescrita aceita BANCO e escreve so LigarBanco
    m = por[p + '_monta']['func']
    m = troca(m, "(ctx.rota !== 'LIGAR' && ctx.rota !== 'LOTE'))", "(ctx.rota !== 'LIGAR' && ctx.rota !== 'LOTE' && ctx.rota !== 'BANCO'))")
    m = troca(m, "  if (ctx.rota === 'LIGAR') w.push({ variable: 'CbLigar' + ctx.esp.indice, payload: !!ctx.esp.v });\n", "  if (ctx.rota === 'LIGAR') w.push({ variable: 'CbLigar' + ctx.esp.indice, payload: !!ctx.esp.v });\n  else if (ctx.rota === 'BANCO') w.push({ variable: 'LigarBanco', payload: !!ctx.esp.v });   // v3.19: so o bit do banco\n")
    por[p + '_monta']['func'] = m
    # --- capacidade fora do fluxo: religa e remove
    por[p + '_val_lig']['wires'][0] = [por[p + '_c2_limite']['wires'][0][0]]
    por[p + '_revalida']['wires'][0] = list(por[p + '_c2_reserva']['wires'][0])
    sai = {i for i in por if i.startswith(p + '_c1_') or i in (p + '_c2_limite', p + '_c2_reserva')}
    nos = [n for n in nos if n['id'] not in sai]
    for n in nos:
        if n['type'] == 'group': n['nodes'] = [x for x in n['nodes'] if x not in sai]
    # --- aba/nota
    tab = next(n for n in nos if n['type'] == 'tab'); tab['label'] = re.sub(r'v\d+\.\d+', v, tab['label'])
    tab['info'] = ('%s (%s) - LIGAR BANCO reescreve como as chaves (escrita perdida nao vira 504) e nao entra em quarentena; capacidade/degrau saiu do fluxo (fica nos FBs do PLC). Resto igual a %s.\n\n' % (v, DATA, de.replace('chaves-', 'chaves-'))) + tab.get('info', '')
    cab = next(n for n in nos if n['id'] == p + '_tab_nota_cab'); cab['name'] = re.sub(r'v\d+\.\d+', v, cab['name'])
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', para, 'removidos', len(sai))
if __name__ == '__main__':
    for de, para, p in PARES:
        if not os.path.exists(os.path.join(FLUXOS, de + '.json')): sys.exit('falta ' + de)
    for de, para, p in PARES: gera(de, para, p)
