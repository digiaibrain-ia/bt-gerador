#!/usr/bin/env python3
"""gerar_unifica_versao_v0.1.py - os 4 fluxos de chaves no MESMO numero de versao (03/12/2026, pedido do Reginaldo)
chaves-56-api-v3.19 (base) | chaves-400-api-v3.18 -> v3.19 | chaves-550-api-v1.19 -> v3.19 | chaves-595-api-v1.19 -> v3.19
So mudam o rotulo da aba, a nota de cabecalho e a 1a linha do info; os nos (logica) sao IDENTICOS aos de origem. As versoes de origem ficam intactas.
USO: python3 nodered/gerador/gerar_unifica_versao_v0.1.py"""
import json, os, re, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); FL = os.path.join(RAIZ, 'nodered', 'flows', 'bt2'); V = 'v3.19'
PARES = [('chaves-400-api-v3.18', 'chaves-400-api-v3.19', 'BC400'), ('chaves-550-api-v1.19', 'chaves-550-api-v3.19', 'BC550'), ('chaves-595-api-v1.19', 'chaves-595-api-v3.19', 'BC59,5')]
for de, para, nome in PARES:
    dst = os.path.join(FL, para + '.json')
    if os.path.exists(dst): print('ja existe (mantido):', para); continue
    nos = json.load(open(os.path.join(FL, de + '.json'), encoding='utf8'))
    tab = next(n for n in nos if n['type'] == 'tab'); tab['label'] = re.sub(r'v\d+\.\d+', V, tab['label'])
    cab = next(n for n in nos if n['id'].endswith('_tab_nota_cab')); cab['name'] = re.sub(r'v\d+\.\d+', V, cab['name'])
    tab['info'] = '%s (03/12/2026) - numeracao UNIFICADA dos 4 bancos de chaves (BC56, BC400, BC550, BC59,5 = %s). Conteudo identico a %s.\n\n' % (V, V, de) + tab.get('info', '')
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', para)
