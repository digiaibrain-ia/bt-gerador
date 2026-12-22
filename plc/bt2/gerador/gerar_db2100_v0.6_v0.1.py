#!/usr/bin/env python3
"""DB2100 v0.6 (15/12/2026) = v0.5 sem comentario-titulo dentro do STRUCT (skill padrao-comentarios-scl, secao 12).
Layout e offsets IDENTICOS a v0.5 (psns S1192.40, pn S1234.40, ns S1276.40): o fluxo v1.13 nao muda. Nao sobrescreve a v0.5.
Uso: python3 plc/bt2/gerador/gerar_db2100_v0.6_v0.1.py"""
import os, re, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')) + '/plc/bt2/bancos_cargas/'
src, dst = R + 'db2100_BancoTeste2_SnapManual_v0.5.db', R + 'db2100_BancoTeste2_SnapManual_v0.6.db'
if os.path.exists(dst): sys.exit('ja existe: ' + dst)
L = open(src, encoding='utf-8').read().split('\n'); out = []; dentro = False
for l in L:
    if l.strip() == 'STRUCT': dentro = True
    if l.strip() == 'END_STRUCT;': dentro = False
    if dentro and (l.strip() == '' or l.strip().startswith('//')): continue   # sem titulo/linha vazia no STRUCT
    if l.startswith('TITLE ='): l = 'TITLE = db2100_BancoTeste2_SnapManual v0.6 (DB2100)'
    elif l.startswith('VERSION :'): l = 'VERSION : 0.6'
    elif l.startswith('//// db2100_BancoTeste2_SnapManual (DB2100)'):
        out.append(l); l = '//// VERSAO : 0.6 (15/12/2026) - tirados os comentarios-titulo do STRUCT; layout igual a v0.5. A versao fica AQUI porque o nome do bloco no TIA nao leva versao.'
    elif l.startswith('//// v0.5 (10/12/2026)'):
        l = '//// v0.5 (10/12/2026): todas as String[20] viram String[40] (offsets mudam a partir de serie); +psns, +pn, +ns (String[40]) no FIM: S1192.40, S1234.40, S1276.40. Fluxo v1.13 junto.'
        out.append(l); l = '//// v0.6 (15/12/2026): so comentarios do cabecalho; offsets iguais a v0.5.'
    elif l.startswith('//// Autor:'): l = '//// Autor: Reginaldo Lobo  -  Versao: 0.6  -  Projeto: Banco de Testes - Gerador Diesel'
    elif l.startswith('//// ESCRITOR UNICO'): l = '//// ESCRITOR UNICO : Node-RED de registro do ensaio (fluxo registro-ensaio-db2100 v1.13). O PLC e o HTML apenas leem.'
    out.append(l)
t = '\n'.join(out)
t = t.replace('\n\n\nBEGIN', '\n\nBEGIN')
assert all(ord(c) < 128 for c in t) and '/*' not in t
open(dst, 'w', encoding='utf-8', newline='\n').write(t)
print(dst)
