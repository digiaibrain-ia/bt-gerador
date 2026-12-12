#!/usr/bin/env python3
"""gerar_corrige_lote_visual_v0.1.py - corrige 3 coisas dos fluxos de chaves apos o teste de 02/12/2026 (noite)

1) LOTE VOLTA A SER UM PEDIDO S7 POR BIT (desfaz o gerar_lote_pdu_v0.1): no PLC real o pedido unico com varios bits foi recusado em TODOS os lotes
   com "PLC error [0x8104] This service is not implemented on the module or a frame error was reported" (HTTP 500 em ~6 ms, depois o HTML refazia chave a chave: 15 a 25 s por passo).
2) NOTA DE CABECALHO ("... vX.Y - leia o info") passa a ter a MESMA versao da aba (a nota ficava na versao antiga: v3.7 x aba v3.17).
3) VISUAL: o no "reserva de capacidade na saida da fila (C2)" estava por cima do "revalida na saida da fila" na area compartilhada; foi afastado (so a posicao x).
Versoes: chaves-56 v3.17 -> v3.18 | chaves-400 v3.16 -> v3.17 | chaves-550 v1.17 -> v1.18 | chaves-595 v1.17 -> v1.18 (as anteriores ficam intactas).
USO: python3 nodered/gerador/gerar_corrige_lote_visual_v0.1.py
"""
import json, os, re, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLUXOS = os.path.join(RAIZ, 'nodered', 'flows', 'bt2'); DATA = '02/12/2026'
PARES = [('chaves-56-api-v3.17', 'chaves-56-api-v3.18', 'chv56'), ('chaves-400-api-v3.16', 'chaves-400-api-v3.17', 'chv400'),
         ('chaves-550-api-v1.17', 'chaves-550-api-v1.18', 'chv550'), ('chaves-595-api-v1.17', 'chaves-595-api-v1.18', 'chv595')]
def tira_pdu(f):
    """remove as 2 linhas do lote-em-um-pedido (identificadas pelo comentario 'o LOTE vai num UNICO pedido' e 'reescrita do lote tambem num pedido so')"""
    ls = f.split('\n'); sai = []; i = 0; n = 0
    while i < len(ls):
        if 'o LOTE vai num UNICO pedido S7' in ls[i]: i += 2; n += 1; continue   # linha de comentario + linha do 'if' do lote
        if "reescrita do lote tambem num pedido so" in ls[i]: i += 1; n += 1; continue
        sai.append(ls[i]); i += 1
    assert n == 2, 'esperava remover 2 trechos, removi %d' % n
    return '\n'.join(sai)
def gera(de, para, pref):
    org, dst = os.path.join(FLUXOS, de + '.json'), os.path.join(FLUXOS, para + '.json')
    if os.path.exists(dst): sys.exit('JA EXISTE: ' + dst)
    nos = json.load(open(org, encoding='utf8')); por = {n['id']: n for n in nos}
    v = re.search(r'v\d+\.\d+', para.replace('chaves-', '').replace('-api-', ' ')).group(0)
    por[pref + '_monta']['func'] = tira_pdu(por[pref + '_monta']['func'])
    tab = next(n for n in nos if n['type'] == 'tab'); tab['label'] = re.sub(r'v\d+\.\d+', v, tab['label'])
    tab['info'] = ('%s (%s) - o LOTE volta a gravar um pedido S7 por bit (o pedido unico com varios bits foi recusado pelo PLC real: erro 0x8104). Nota de cabecalho com a versao certa; no "reserva de capacidade" afastado do "revalida" (visual). Resto igual a %s.\n\n' % (v, DATA, de)) + (tab.get('info') or '')
    cab = por[pref + '_tab_nota_cab']; cab['name'] = re.sub(r'v\d+\.\d+', v, cab['name'])
    por[pref + '_c2_reserva']['x'] = 1145
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', para)
if __name__ == '__main__':
    for de, para, pref in PARES:
        if not os.path.exists(os.path.join(FLUXOS, de + '.json')): sys.exit('falta ' + de)
    for de, para, pref in PARES: gera(de, para, pref)
