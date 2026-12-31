#!/usr/bin/env python3
"""analisa_perda_bit_v0.1.py - le os CSV dos fluxos diag-perda-bit-* e responde: a perda vem da COMUNICACAO ou do PROGRAMA do PLC? (03/12/2026)
So biblioteca padrao. NAO fala com o PLC. Uso:
  python3 analisa_perda_bit_v0.1.py rotulo=escritas.csv [rotulo=escritas.csv ...] [--leituras rotulo=leituras.csv ...] [--ciclo-ms 200]
  ex.: python3 analisa_perda_bit_v0.1.py scratch_unica=su_esc.csv scratch_sep=ss_esc.csv real_unica=ru_esc.csv
O 'rotulo' e livre (aparece na tabela). Com 2 ou mais rodadas imprime a comparacao e a leitura da matriz de hipoteses."""
import csv, math, sys
from collections import Counter, defaultdict

def wilson(k, n, z=1.96):
    if n == 0: return (0, 0)
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); a = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (max(0, (c - a) / d), min(1, (c + a) / d))

def z2(k1, n1, k2, n2):
    if not n1 or not n2: return 0.0
    p = (k1 + k2) / (n1 + n2); se = math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)) if 0 < p < 1 else 0
    return 0.0 if se == 0 else (k1 / n1 - k2 / n2) / se

def ler(arq):
    with open(arq, encoding='utf-8') as f: return list(csv.DictReader(f))

def ruim(r): return r['classe'] in ('perdida', 'voltou')

def resumo(rot, L, ciclo):
    n = len(L); k = sum(ruim(r) for r in L); c = Counter(r['classe'] for r in L); lo, hi = wilson(k, n)
    print('\n== %s ==  escritas=%d  perdida/voltou=%d (%.1f %%, IC95 %.1f-%.1f %%)  %s' % (rot, n, k, 100 * k / max(n, 1), 100 * lo, 100 * hi, dict(c)))
    t = sorted(int(r['tOkMs']) for r in L if r['tOkMs'] != '')
    if t: print('   tempo ate o bit aparecer na leitura (ms): p50=%d p95=%d max=%d' % (t[len(t) // 2], t[min(len(t) - 1, int(.95 * len(t)))], t[-1]))
    for ch in ('alvo',):
        d = defaultdict(lambda: [0, 0])
        for r in L: d[r[ch]][0] += 1; d[r[ch]][1] += ruim(r)
        print('   por alvo: ' + '  '.join('%s: %d/%d' % ('ligar' if a == '1' else 'desligar', v[1], v[0]) for a, v in sorted(d.items())))
    pb = defaultdict(lambda: [0, 0])
    for r in L: pb[r['nome']][0] += 1; pb[r['nome']][1] += ruim(r)
    if len(pb) > 1: print('   por bit: ' + '  '.join('%s %d/%d' % (b, v[1], v[0]) for b, v in sorted(pb.items())))
    pbyte = defaultdict(lambda: [0, 0])
    for r in L: pbyte[r['byte']][0] += 1; pbyte[r['byte']][1] += ruim(r)
    if len(pbyte) > 1: print('   por byte: ' + '  '.join('byte%s %d/%d' % (b, v[1], v[0]) for b, v in sorted(pbyte.items())))
    # repeticao: perda puxa perda?
    seq = [ruim(r) for r in L]; aposperda = [seq[i] for i in range(1, n) if seq[i - 1]]; aposok = [seq[i] for i in range(1, n) if not seq[i - 1]]
    if aposperda and aposok: print('   P(perda | anterior perdeu)=%.0f %% (%d)   P(perda | anterior ok)=%.0f %% (%d)  -> se muito diferentes, a perda vem em rajada' % (100 * sum(aposperda) / len(aposperda), len(aposperda), 100 * sum(aposok) / len(aposok), len(aposok)))
    # fase em relacao ao ciclo (tMs mod ciclo): concentra em alguma fase?
    ph = defaultdict(lambda: [0, 0]); q = max(1, ciclo // 4)
    for r in L: f = (int(r['tMs']) % ciclo) // q; ph[f][0] += 1; ph[f][1] += ruim(r)
    print('   por fase do ciclo de %d ms (4 faixas, so indicativo: o relogio do PC nao e o do PLC): ' % ciclo + '  '.join('%d-%d ms: %d/%d' % (f * q, (f + 1) * q, v[1], v[0]) for f, v in sorted(ph.items())))
    return n, k

def confere_leituras(rot, esc, arq):
    """conferencia independente: usa o CSV de leituras para recalcular a 1a leitura pos-escrita e a estabilidade."""
    with open(arq, encoding='utf-8') as f: rd = list(csv.DictReader(f))
    ts = [int(r['tMs']) for r in rd]; n1 = 0; stale = 0
    for w in esc:
        t = int(w['tMs']); col = w['nome']
        i = next((j for j, x in enumerate(ts) if x > t), None)
        if i is None: continue
        if int(rd[i][col]) == int(w['alvo']): n1 += 1
        else: stale += 1
    print('   [leituras] 1a leitura depois da escrita ja mostra o alvo em %d de %d escritas; %d mostraram valor antigo (leitura velha ou escrita perdida)' % (n1, len(esc), stale))

def leitura_matriz(runs):
    print('\n== LEITURA DA MATRIZ (so vale com amostra suficiente: ~100+ escritas por rodada) ==')
    g = lambda nome: next((v for k, v in runs.items() if nome in k), None)
    su, ss, ru, rs = g('scratch_unica'), g('scratch_sep'), g('real_unica'), g('real_sep')
    tem = False
    def cmp(a, b, ta, tb, sig_diff, sig_igual):
        nonlocal tem
        if a and b:
            tem = True; z = z2(a[1], a[0], b[1], b[0]); p = lambda x: 100 * x[1] / max(x[0], 1)
            print(' * %s %.1f %% x %s %.1f %% (z=%.1f): %s' % (ta, p(a), tb, p(b), z, sig_diff if abs(z) >= 2 else sig_igual))
    cmp(su, ru, 'DB de teste', 'DB real', 'DIFERENTE -> o programa do PLC mexe no bit (H1); veja o FB107 (nSubidas/quedas)', 'parecido -> o programa do PLC NAO e a causa (H1 descartada); a perda e de comunicacao (H2/H3/H4)')
    cmp(su, ss, 'mesma conexao', 'conexao separada', 'DIFERENTE -> a leitura ciclica na conexao de escrita atrapalha (H3)', 'parecido -> H3 (colisao na mesma conexao) nao se sustenta')
    cmp(ru, rs, 'real/mesma conexao', 'real/separada', 'DIFERENTE -> mesma conclusao de H3 no DB real', 'parecido')
    if not tem: print(' (precisa de 2 rodadas comparaveis; use rotulos scratch_unica, scratch_sep, real_unica, real_sep)')
    print(' * Bit mesmo_byte x bytes_diferentes: rode os dois padroes no mesmo alvo/conexao e compare (H4: perda maior no mesmo byte). Rotulos livres.')
    print(' * Se perdida=0 e ok_tarde alto: nao e perda, e leitura atrasada (H2): o bit chegou, o s7 in demorou a mostrar.')

def main(a):
    if not a or a[0] in ('-h', '--help'): print(__doc__); return 0
    ciclo = 200; leit = {}; pos = []; i = 0
    while i < len(a):
        if a[i] == '--ciclo-ms': ciclo = int(a[i + 1]); i += 2
        elif a[i] == '--leituras':
            i += 1
            while i < len(a) and not a[i].startswith('--') and '=' in a[i]: k, v = a[i].split('=', 1); leit[k] = v; i += 1
        elif '=' in a[i]: pos.append(a[i].split('=', 1)); i += 1
        else: print('argumento desconhecido:', a[i]); return 2
    runs = {}
    for rot, arq in pos:
        L = ler(arq); runs[rot] = resumo(rot, L, ciclo)
        if rot in leit: confere_leituras(rot, L, leit[rot])
    if len(runs) > 1: leitura_matriz(runs)
    return 0

if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
