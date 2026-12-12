#!/usr/bin/env python3
"""Gera os fluxos de chaves v3.21 (BC56 e BC400) a partir dos v3.19 (NAO do v3.20 DEV, que foi cancelado): confirmacao MAIS RAPIDA.
v0.1 (12/12/2026). NAO aplica nada: so grava JSON novo em nodered/flows/bt2/ (v3.19 fica intacto).
Motivo (log do Registro de tempos de 11/12): comando aceito em ~500 ms (450 ms de espera fixa + leitura) e casos de 1,4 s e 2 s quando o PLC nao mostrava o comando.
O que muda:
  1. espera entre escrever e ler de volta: 450 ms -> 150 ms (o s7 in le na hora; leitura que ainda nao bate ja era tratada pela janela e pela retentativa).
  2. retentativa da confirmacao: 200 ms -> 100 ms.
  3. REESCREVE_APOS_MS (variavel da aba): 800 -> 500 ms (escrita que nao apareceu e refeita mais cedo; continua idempotente, max 2 vezes).
  4. HABILITAR igual ao LIGAR/LOTE: janela de 6 s (CONF_JANELA_LOTE_MS), reescreve o mesmo pedido e NAO entra em quarentena (idempotente). Antes: 2 s, sem reescrita, 504 + 503 em sequencia.
  Nada muda no PLC, nos DBs, no telegrama nem nas rotas.
"""
import json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def troca(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:70]); return s.replace(a, b)

def gera(bc, p):
    src = os.path.join(RAIZ, 'nodered/flows/bt2/chaves-%s-api-v3.19.json' % bc)
    dst = os.path.join(RAIZ, 'nodered/flows/bt2/chaves-%s-api-v3.21.json' % bc)
    f = json.load(open(src, encoding='utf-8')); por = {n['id']: n for n in f}
    # 1 e 2) tempos
    d = por[p + '_delay']; assert d['timeout'] == '450'; d['timeout'] = '150'; d['name'] = 'espera 150ms (v3.21; era 450)'
    r = por[p + '_conf_retry']; assert r['timeout'] == '200'; r['timeout'] = '100'; r['name'] = 'retenta confirmacao em 100 ms (janela P3-A4)'
    # 3) variavel da aba
    tab = por[p + '_tab']; e = [x for x in tab['env'] if x['name'] == 'REESCREVE_APOS_MS'][0]; assert e['value'] == '800'; e['value'] = '500'
    # 4) HABILITAR como LIGAR/LOTE
    c = por[p + '_confere']['func']
    c = troca(c, "const JANELA = (ctx.rota === 'LOTE') ?", "const JANELA = (ctx.rota === 'LOTE' || ctx.rota === 'HABILITAR') ?")
    c = troca(c, "(ctx.rota === 'LIGAR' || ctx.rota === 'LOTE' || ctx.rota === 'BANCO') && falta", "(ctx.rota === 'LIGAR' || ctx.rota === 'LOTE' || ctx.rota === 'BANCO' || ctx.rota === 'HABILITAR') && falta")
    c = troca(c, "if (ctx.rota === 'BANCO') { ctx.lerAgora = false;", "if (ctx.rota === 'HABILITAR') { ctx.lerAgora = false; flow.set('" + p + "_ctx', ctx); corpo.incerto = true; corpo.erro = 'habilitar nao confirmado apos reescrita em ' + JANELA + ' ms (' + corpo.erro + ')'; return fim(504, corpo); }   // v3.21: habilitar e idempotente, SEM quarentena\n  if (ctx.rota === 'BANCO') { ctx.lerAgora = false;")
    # as 2 chamadas de nc() do HABILITAR passam a informar a chave que falta (para a reescrita)
    c = troca(c, "return nc({ ok: false, erro: 'leitura de volta nao conferiu: habilitada[' + ctx.esp.indice + ']' });", "return nc({ ok: false, erro: 'leitura de volta nao conferiu: habilitada[' + ctx.esp.indice + ']' }, [ctx.esp.indice]);")
    c = troca(c, "return nc({ ok: false, erro: 'o PLC do banco nao confirmou a habilitacao (habResp[' + ctx.esp.indice + '])' });", "return nc({ ok: false, erro: 'o PLC do banco nao confirmou a habilitacao (habResp[' + ctx.esp.indice + '])' }, [ctx.esp.indice]);")
    por[p + '_confere']['func'] = c
    m = por[p + '_monta']['func']
    m = troca(m, "ctx.rota !== 'LOTE' && ctx.rota !== 'BANCO'))", "ctx.rota !== 'LOTE' && ctx.rota !== 'BANCO' && ctx.rota !== 'HABILITAR'))")
    m = troca(m, "  else if (ctx.rota === 'BANCO') w.push({ variable: 'LigarBanco', payload: !!ctx.esp.v });", "  else if (ctx.rota === 'HABILITAR') { if (!ctx.esp.v) w.push({ variable: 'CbLigar' + ctx.esp.indice, payload: false }); w.push({ variable: 'Habilitada' + ctx.esp.indice, payload: !!ctx.esp.v }); }   // v3.21: mesmo pedido, idempotente\n  else if (ctx.rota === 'BANCO') w.push({ variable: 'LigarBanco', payload: !!ctx.esp.v });")
    por[p + '_monta']['func'] = m
    # rotulos
    tab['label'] = tab['label'].replace('v3.19', 'v3.21')
    cab = por[p + '_tab_nota_cab']; cab['name'] = cab['name'].replace('v3.19', 'v3.21')
    cab['info'] = (cab.get('info') or '') + '\n\n**v3.21 (12/12/2026):** confirmacao mais rapida: espera 450->150 ms, retentativa 200->100 ms, reescrita apos 500 ms (era 800); HABILITAR com janela de 6 s, reescreve e sem quarentena. PLC e DBs iguais aos da v3.19.'
    json.dump(f, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=4); print('gerado', dst, len(f), 'nos')

for bc, p in (('56', 'chv56'), ('400', 'chv400')):
    gera(bc, p)
