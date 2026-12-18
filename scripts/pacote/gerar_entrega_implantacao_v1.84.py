#!/usr/bin/env python3
"""Entrega de implantacao BT2 v1.84 (16/12/2026): pacote de VOLTA no formato entrega_implantacao_bt2 (5 pastas). Substitui o gerador do pacote de volta v0.3.
Conteudo: ET200 (entrega v0.7, nome com numero), 1515 (db3000/3100 v0.3, fb101 v0.8, chamadas, DB2100 v0.6), Node-RED chaves 56/400 v3.19 + registro v1.13,
HTML (medidor 1.10.263 etc.) e documentos. Nao altera nada de producao; sem IP/senha/token. Fora do pacote: BC550/595, simulador, DEV.
Uso: python3 scripts/pacote/gerar_entrega_implantacao_v1.84.py <pasta_de_saida>   (nao sobrescreve)"""
import hashlib, os, re, sys, zipfile
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
E = 'plc/bt2/entrega_et200_v0.7/'
NUM = {'fb_supervisaoChaves16': 'fb1_supervisaoChaves16', 'fb_bancoEt200_16': 'fb2_bancoEt200_16', 'fb_bancosEt200': 'fb3_bancosEt200'}
P1515 = ['db3000_BC56_Chaves_v0.3.db', 'db3100_BC400_Chaves_v0.3.db', 'fb101_ComEt200_v0.8.scl', 'chamadas_BC56_ET200_v0.1.scl', 'chamadas_BC400_ET200_v0.1.scl']
PET = ['db38_ComBC56_v0.5.scl', 'db39_ComBC400_v0.5.scl', 'fb_supervisaoChaves16_v0.1.scl', 'fb_bancoEt200_16_v0.4.scl', 'fb_bancosEt200_v0.2.scl']
FLUXOS = ['chaves-56-api-v3.19.json', 'chaves-400-api-v3.19.json', 'registro-ensaio-db2100-api-v1.13.json']
OUT = [('dashboard/ferramentas/medidor_gerador_v1.10.263.html', '02_medidor/operacao/'), ('catalogo/catalogo_modelos_v0.1.csv', '02_medidor/operacao/'),
       ('dashboard/ferramentas/grafico_ensaio_v0.13.html', '02_medidor/operacao/'), ('dashboard/ferramentas/registro_tempos_chaves_v0.13.html', '02_medidor/operacao/'),
       ('plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.6.db', '03_plc/1515/'),
       ('plc/bt2/gerador/gerar_db2100_v0.6_v0.1.py', '04_geradores/'), ('scripts/pacote/gerar_entrega_implantacao_v1.84.py', '04_geradores/')]
DOCS = ['docs/bt2/arquitetura/arquitetura_bt2_v0.8_editavel.html', 'docs/bt2/plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html', 'dashboard/ferramentas/mapa_fbs_v0.19.html',
        'docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx', 'docs/bt2/migracao/CHECKLIST_BANCADA_v0.8.md', 'docs/bt2/migracao/ROTEIRO_IMPLANTACAO_REGINALDO_v0.4.md',
        'docs/bt2/modulos/REGISTRO_ENSAIO_V1.13_PSNS.md', 'docs/bt2/modulos/MAPA_FBS_v0.19.md', 'docs/bt2/passagem/PASSAGEM_SESSAO_2026-12-14_v0.1.md', 'BACKLOG_FORA_DE_ESCOPO.md']
LEIA = """ENTREGA DE IMPLANTACAO BT2 v1.84 (16/12/2026) - ULTIMO PACOTE VALIDO (unico) = pacote de volta v0.3
Nada daqui foi aplicado por mim. Quem aplica e o Reginaldo, com backup e carga de potencia DESACOPLADA. O simulador NAO esta neste pacote.

Pastas (5):
01_nodered      importar/: chaves-56 e chaves-400 v3.19 e registro-ensaio-db2100 v1.13 (importar uma aba por vez).
02_medidor      operacao/: medidor 1.10.263 (+ catalogo_modelos e grafico_ensaio na mesma pasta) e registro_tempos_chaves v0.13.
03_plc          et200/ (blocos do ET200, nome ja com o numero) e 1515/ (DBs, FB101, chamadas, DB2100 v0.6).
04_geradores    scripts que geram o DB2100 v0.6 e este pacote.
05_documentos   arquitetura v0.8, infografico de chamadas v0.8, mapa dos FBs v0.19, numeracao dos blocos, checklist de bancada, roteiro, backlog.

ORDEM (PLC e Node-RED mudam juntos):
 0. Backup: TIA (1515 e ET200) e Node-RED exportado.
 1. ET200 (External source files), nesta ordem: db38_ComBC56_v0.5, db39_ComBC400_v0.5, fb1_supervisaoChaves16_v0.1 -> fb2_bancoEt200_16_v0.4 -> fb3_bancosEt200_v0.2
    (os 4 avisos antigos do FB3 "output parameter ComOkBC56 is read" podem ser ignorados).
 2. 1515: db3000/db3100 v0.3, fb101_ComEt200_v0.8, chamadas_BC56/BC400_ET200_v0.1. Compilar e carregar.
 3. DB2100: trocar a fonte v0.2 pela db2100_BancoTeste2_SnapManual_v0.6.db (DB NAO otimizado; recarregar zera o snapshot).
    Logo depois, no Node-RED, importar registro-ensaio-db2100-api-v1.13 com a aba v1.10 DESATIVADA. DB v0.6 e fluxo v1.13 so funcionam juntos.
    Enderecos novos: psns = DB2100,S1192.40   pn = S1234.40   ns = S1276.40 (String[40]); serie e equipamentos tambem viraram String[40].
 4. Node-RED: chaves-56 e chaves-400 v3.19, uma aba por vez (substitui as v3.20).
 5. HTML: medidor na mesma pasta do catalogo e do grafico; registro de tempos abre em localhost:1880. O modo DEV foi removido.
 6. Conferir (CHECKLIST_BANCADA_v0.8): Ligar banco normal, habilitar e ligar uma chave, gravar um ensaio com PS/NS e ver psns, pn e ns no DB2100.
Reverter: reativar a aba v1.10 e recarregar o DB2100 v0.2 do backup.
Provado so em PLC simulado: DB compilado no TIA, fluxos no PC BT2 e bancada dependem do Reginaldo. Conferir com manifesto.sha256.
"""
R = 'entrega_implantacao_bt2/'
def nome_et(n):
    for a, b in NUM.items(): n = re.sub('^' + a + '_v', b + '_v', n)
    return n
def codigo_et(t):
    for a, b in NUM.items(): t = re.sub(r'(?<![A-Za-z0-9_])' + a + r'(?![A-Za-z0-9])', b, t)
    return t
def ler(p): return open(RAIZ + '/' + p, 'rb').read()
def main():
    if len(sys.argv) != 2: sys.exit(__doc__)
    saida = sys.argv[1]; os.makedirs(saida, exist_ok=True)
    z = os.path.join(saida, 'entrega_implantacao_bt2_v1.84.zip')
    if os.path.exists(z): sys.exit('ja existe: ' + z)
    arq = {'LEIA-ME_PRIMEIRO.txt': LEIA.encode('utf-8')}
    for n in PET: arq['03_plc/et200/' + nome_et(n)] = codigo_et(open(RAIZ + '/' + E + 'PLC_ET200/' + n, encoding='utf-8').read()).encode('utf-8')
    for n in P1515: arq['03_plc/1515/' + n] = ler(E + 'PLC_1515/' + n)
    for n in FLUXOS: arq['01_nodered/importar/' + n] = ler('nodered/flows/bt2/' + n)
    for o, d in OUT: arq[d + os.path.basename(o)] = ler(o)
    for o in DOCS: arq['05_documentos/' + os.path.basename(o)] = ler(o)
    for k, v in arq.items():
        if k.endswith(('.scl', '.db', '.json', '.py', '.txt', '.md')):
            if re.search(rb'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b', v): sys.exit('IP em ' + k)
            if re.search(rb'(?i)(password|senha|token)\s*[:=]\s*["\']?\w', v): sys.exit('segredo em ' + k)
    man = ''.join('%s  %s\n' % (hashlib.sha256(v).hexdigest(), k) for k, v in sorted(arq.items()))
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for k, v in arq.items(): zf.writestr(R + k, v)
        zf.writestr(R + 'manifesto.sha256', man)
    print(z); print(man)
main()
