#!/usr/bin/env python3
"""Entrega de implantacao BT2 v1.85 (21/12/2026): organizacao da v1.79 (pastas numeradas), conteudo = pacote de VOLTA v0.3 (so o que vale).
Fora: pacote do Alexandre/1200, DEV 'sem Ligar banco', RNC, BC550/595, simulador de DSE (fluxo). Dentro: ET200 numerado, 1515, DB2100 v0.6, fluxos 56/400 v3.19 + registro v1.13,
medidor 1.10.263 e demais HTML, catalogo_ferramentas.js GERADO (sem RNC), documentos. Substitui o gerador v1.84. Sem IP/senha/token.
Uso: python3 scripts/pacote/gerar_entrega_implantacao_v1.85.py <pasta_de_saida>   (nao sobrescreve)"""
import hashlib, importlib.util, os, re, subprocess, sys, zipfile
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FL, E = 'nodered/flows/bt2/', 'plc/bt2/entrega_et200_v0.7/'
NUM = {'fb_supervisaoChaves16': 'fb1_supervisaoChaves16', 'fb_bancoEt200_16': 'fb2_bancoEt200_16', 'fb_bancosEt200': 'fb3_bancosEt200'}
P1515 = ['db3000_BC56_Chaves_v0.3.db', 'db3100_BC400_Chaves_v0.3.db', 'fb101_ComEt200_v0.8.scl', 'chamadas_BC56_ET200_v0.1.scl', 'chamadas_BC400_ET200_v0.1.scl']
PET = ['db38_ComBC56_v0.5.scl', 'db39_ComBC400_v0.5.scl', 'fb_supervisaoChaves16_v0.1.scl', 'fb_bancoEt200_16_v0.4.scl', 'fb_bancosEt200_v0.2.scl']
FT = 'dashboard/ferramentas/'
DEV = ['medidor_gerador_v1.10.263.html', 'gerenciador_logs_v1.10.html', 'grafico_ensaio_v0.13.html', 'mapa_fbs_v0.19.html', 'maquete_layout_v0.5.html', 'api_cards_visor_v0.5.html',
       'amostras_simulador_v0.7.html', 'registro_tempos_chaves_v0.13.html', 'index_v0.8.html']
ARQ = [(FL + n, '01_fluxos_importar/' + n) for n in ('chaves-56-api-v3.19.json', 'chaves-400-api-v3.19.json', 'registro-ensaio-db2100-api-v1.13.json')]
ARQ += [(FT + n, '03_front_operacao/' + n) for n in ('medidor_gerador_v1.10.263.html', 'grafico_ensaio_v0.13.html', 'registro_tempos_chaves_v0.13.html')] + [('catalogo/catalogo_modelos_v0.1.csv', '03_front_operacao/catalogo_modelos_v0.1.csv')]
ARQ += [(FT + n, '06_front_desenvolvimento/' + ('index.html' if n.startswith('index_') else n)) for n in DEV] + [('catalogo/catalogo_modelos_v0.1.csv', '06_front_desenvolvimento/catalogo_modelos_v0.1.csv')]
ARQ += [('docs/bt2/arquitetura/arquitetura_bt2_v0.8_editavel.html', '06_front_desenvolvimento/arquitetura_bt2_v0.8_editavel.html'), ('docs/bt2/plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html', '06_front_desenvolvimento/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html'),
        ('config/pc-bt2.env.example', '04_config/pc-bt2.env.example'),
        (FL + 'teste-s7-isolado-v0.1.json', '07_diagnostico/teste-s7-isolado-v0.1.json'), (FL + 'diag-perda-bit-todas-v0.9.json', '07_diagnostico/diag_perda_bit/diag-perda-bit-todas-v0.9.json'),
        ('plc/bt2/diagnostico_perda_bit_v0.1/db3999_diagBit_v0.1.db', '07_diagnostico/diag_perda_bit/db3999_diagBit_v0.1.db'),
        ('scripts/catalogo/catalogo_dse_v0.1.py', '10_catalogo_dse/catalogo_dse_v0.1.py'),
        ('catalogo/exemplo_SINTETICO_amostras.csv', '14_exemplo_sintetico/exemplo_SINTETICO_amostras.csv'),
        ('plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.6.db', 'plc_et200/PLC_1515/db2100_BancoTeste2_SnapManual_v0.6.db'),
        ('plc/bt2/gerador/gerar_db2100_v0.6_v0.1.py', '17_geradores/gerar_db2100_v0.6_v0.1.py'), ('scripts/pacote/gerar_entrega_implantacao_v1.85.py', '17_geradores/gerar_entrega_implantacao_v1.85.py'),
        ('nodered/gerador/gerar_registro_ensaio_v1.13_v0.3.py', '17_geradores/gerar_registro_ensaio_v1.13_v0.3.py')]
for n in PET: ARQ.append((E + 'PLC_ET200/' + n, 'plc_et200/PLC_ET200/' + n))
for n in P1515: ARQ.append((E + 'PLC_1515/' + n, 'plc_et200/PLC_1515/' + n))
for sub, dst in (('plc/bt2/diagnostico_cb_v0.1', '16_diagnostico_cb/plc_diagnostico'), ('plc/bt2/tempo_etapas_v0.7', '18_tempo_etapas')):
    for n in sorted(os.listdir(os.path.join(RAIZ, sub))):
        if n.startswith(('fb102_', 'fb105_', 'SUBSTITUIDO')) or n in ('chamadas_diagCb_v0.1.scl', 'chamadas_diagCb_v0.2.scl'): continue
        if n.endswith(('.scl', '.db', '.udt', '.md')): ARQ.append((sub + '/' + n, dst + '/' + n))
        elif n.startswith('nomes_tabela_observacao_') and n.endswith('.txt'): ARQ.append((sub + '/' + n, dst + '/' + re.sub(r'^nomes_tabela_observacao_(.+)_(v[\d.]+)\.txt$', r'wt_\1_\2.txt', n)))
D = 'docs/bt2/'
for o in ('plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx', 'plc/ET200_BLOCOS_E_DBS_DO_PROJETO_v0.1.md', 'plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html', 'migracao/CHECKLIST_BANCADA_v0.8.md', 'migracao/ROTEIRO_IMPLANTACAO_REGINALDO_v0.4.md',
          'migracao/HANDOFF_IMPLANTACAO_v0.8.md', 'migracao/IMPLANTACAO_ROTEIRO_v0.11.md', 'modulos/REGISTRO_ENSAIO_V1.13_PSNS.md', 'modulos/MAPA_FBS_v0.19.md', 'modulos/DADOS_ENSAIO_POR_NS_v0.1.md',
          'arquitetura/arquitetura_bt2_v0.8_editavel.html', 'arquitetura/RESUMO_ARQUITETURA_REUNIAO_v0.1.md', 'passagem/PASSAGEM_SESSAO_2026-12-14_v0.1.md'): ARQ.append((D + o, '05_documentos/' + os.path.basename(o)))
ARQ.append(('BACKLOG_FORA_DE_ESCOPO.md', '05_documentos/BACKLOG_FORA_DE_ESCOPO.md'))
vend = subprocess.run(['git', '-C', RAIZ, 'ls-files', 'dashboard/vendor/'], capture_output=True, text=True, check=True).stdout.split()
ARQ += [(v, '13_vendor/' + v[len('dashboard/vendor/'):]) for v in vend]
fontes = subprocess.run(['git', '-C', RAIZ, 'ls-files', 'dashboard/src/'], capture_output=True, text=True, check=True).stdout.split()
ARQ += [(f, '09_fontes_js_atuais/' + f[len('dashboard/src/'):]) for f in fontes]
LEIA = """ENTREGA DE IMPLANTACAO BT2 v1.85 (21/12/2026) - ULTIMO PACOTE VALIDO (unico) - organizacao da v1.79, conteudo do pacote de volta
Nada daqui foi aplicado por mim. Quem aplica e o Reginaldo, com backup e carga de potencia DESACOPLADA.

*** ATENCAO *** 06_front_desenvolvimento/amostras_simulador_v0.7.html e so para o banco de teste, NUNCA no PC de PRODUCAO. O simulador de DSE (fluxo) NAO esta neste pacote.

PASTAS
01_fluxos_importar        chaves-56 e chaves-400 v3.19, registro-ensaio-db2100 v1.13 (uma aba por vez).
03_front_operacao         PC de operacao: medidor 1.10.263, catalogo_modelos, grafico_ensaio, registro_tempos_chaves v0.13 e catalogo_ferramentas.js.
04_config                 exemplo de variaveis do PC (pc-bt2.env.example).
05_documentos             arquitetura v0.8, infografico de chamadas v0.8, mapa dos FBs, numeracao dos blocos, checklist de bancada, roteiros.
06_front_desenvolvimento  index.html + catalogo_ferramentas.js + todas as ferramentas HTML (copie index.html E catalogo_ferramentas.js JUNTOS para a pasta public\\html).
07_diagnostico            fluxos e DB de diagnostico (so bancada, abas desativadas).
09_fontes_js_atuais       fonte modular do medidor (dashboard/src).   10_catalogo_dse, 13_vendor, 14_exemplo_sintetico: apoio.
16_diagnostico_cb, 18_tempo_etapas   blocos que ja estao no PLC (referencia).   17_geradores: scripts.
plc_et200/PLC_ET200       blocos do ET200 (nome ja com o numero).   plc_et200/PLC_1515  DBs, FB101, chamadas e DB2100 v0.6.

INDEX AINDA MOSTRA RNC? O menu le o catalogo_ferramentas.js que esta na MESMA pasta do index.html. Se aparece RNC, a pasta tem o catalogo antigo:
substitua por 06_front_desenvolvimento/catalogo_ferramentas.js (gerado neste pacote, sem RNC) e recarregue com Ctrl+F5.

ORDEM (PLC e Node-RED mudam juntos)
 0. Backup: TIA (1515 e ET200) e Node-RED exportado.
 1. ET200 (External source files): db38_ComBC56_v0.5, db39_ComBC400_v0.5, fb1_supervisaoChaves16_v0.1 -> fb2_bancoEt200_16_v0.4 -> fb3_bancosEt200_v0.2.
 2. 1515: db3000/db3100 v0.3, fb101_ComEt200_v0.8, chamadas_BC56/BC400_ET200_v0.1. Compilar e carregar.
 3. DB2100: trocar a fonte v0.2 por db2100_BancoTeste2_SnapManual_v0.6.db (NAO otimizado; recarregar zera o snapshot). Logo depois importar registro-ensaio-db2100 v1.13 com a aba v1.10 DESATIVADA (so funcionam juntos).
    psns = DB2100,S1192.40   pn = S1234.40   ns = S1276.40 (String[40]).
 4. Node-RED: chaves-56 e chaves-400 v3.19, uma aba por vez.
 5. HTML: 03_front_operacao no PC de operacao; 06_front_desenvolvimento so no desenvolvimento.
 6. Conferir (CHECKLIST_BANCADA_v0.8). Reverter: reativar a aba v1.10 e recarregar o DB2100 v0.2 do backup.
Provado so em PLC simulado; TIA, PC BT2 e bancada dependem do Reginaldo. Conferir com manifesto.sha256.
"""
IP = re.compile(rb'\b(10|172\.(1[6-9]|2[0-9]|3[01])|192\.168)\.\d{1,3}\.\d{1,3}(\.\d{1,3})?\b')
def nome_et(n):
    for a, b in NUM.items(): n = re.sub('^' + a + '_v', b + '_v', n)
    return n
def codigo_et(t):
    for a, b in NUM.items(): t = re.sub(r'(?<![A-Za-z0-9_])' + a + r'(?![A-Za-z0-9])', b, t)
    return t
def main():
    if len(sys.argv) != 2: sys.exit(__doc__)
    saida = os.path.abspath(sys.argv[1]); os.makedirs(saida, exist_ok=True)
    z = os.path.join(saida, 'entrega_implantacao_bt2_v1.85.zip')
    if os.path.exists(z): sys.exit('ja existe: ' + z)
    itens = [('leia-me_primeiro.txt', LEIA.encode('utf-8'))]
    for o, d in ARQ:
        p = os.path.join(RAIZ, o); assert os.path.exists(p), 'falta ' + o
        b = open(p, 'rb').read()
        if d.startswith('plc_et200/PLC_ET200/'): d = d.rsplit('/', 1)[0] + '/' + nome_et(os.path.basename(d)); b = codigo_et(b.decode('utf-8')).encode('utf-8')
        if d.endswith(('.json', '.md', '.txt', '.scl', '.db', '.example', '.py')):
            assert not IP.search(b), 'IP real em ' + o
            assert not re.search(rb'(?i)(password|senha|token)\s*[:=]\s*["\']?\w', b), 'segredo em ' + o
        itens.append((d, b))
    sp = importlib.util.spec_from_file_location('cat', os.path.join(RAIZ, 'dashboard', 'gerador', 'gerar_catalogo_auto_v0.2.5.py')); cat = importlib.util.module_from_spec(sp); sp.loader.exec_module(cat)
    dev = [d.split('/')[-1] for d, _ in itens if d.startswith('06_front_desenvolvimento/')]
    cj = cat.monta(open(os.path.join(cat.PASTA, cat.BASE), encoding='utf-8').read(), dev, 'pacote v1.85').encode('utf-8')
    assert b'rnc' not in cj.lower(), 'RNC no catalogo'
    itens += [('06_front_desenvolvimento/catalogo_ferramentas.js', cj), ('03_front_operacao/catalogo_ferramentas.js', cj)]
    man = ''.join('%s  %s\n' % (hashlib.sha256(b).hexdigest(), d) for d, b in sorted(itens))
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for d, b in itens: zf.writestr('entrega_implantacao_bt2/' + d, b)
        zf.writestr('entrega_implantacao_bt2/manifesto.sha256', man)
    print(z, len(itens), 'arquivos')
main()
