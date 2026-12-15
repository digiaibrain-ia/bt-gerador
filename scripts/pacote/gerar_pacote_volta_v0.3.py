#!/usr/bin/env python3
"""Pacote FINAL = pacote de VOLTA v0.3 - 15/12/2026 (v0.2 + DB2100 v0.6 (offsets da v0.5) e registro-ensaio v1.13: PS/NS, PN e NS String[40]).
Reune as versoes que estavam funcionando (entrega ET200 v0.7 + fluxos v3.19). Blocos do ET200 saem com o NUMERO no nome (bloco e arquivo).
Nao altera nada de producao; sem IP/senha/token. Uso: python3 scripts/pacote/gerar_pacote_volta_v0.3.py <pasta_de_saida> (nao sobrescreve)"""
import hashlib, os, re, sys, zipfile
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
E = 'plc/bt2/entrega_et200_v0.7/'
NUM = {'fb_supervisaoChaves16': 'fb1_supervisaoChaves16', 'fb_bancoEt200_16': 'fb2_bancoEt200_16', 'fb_bancosEt200': 'fb3_bancosEt200'}
P1515 = ['db3000_BC56_Chaves_v0.3.db', 'db3100_BC400_Chaves_v0.3.db', 'fb101_ComEt200_v0.8.scl', 'chamadas_BC56_ET200_v0.1.scl', 'chamadas_BC400_ET200_v0.1.scl']
PET = ['db38_ComBC56_v0.5.scl', 'db39_ComBC400_v0.5.scl', 'fb_supervisaoChaves16_v0.1.scl', 'fb_bancoEt200_16_v0.4.scl', 'fb_bancosEt200_v0.2.scl']
HTML = [('dashboard/ferramentas/medidor_gerador_v1.10.263.html', 'medidor_gerador_v1.10.263.html'), ('catalogo/catalogo_modelos_v0.1.csv', 'catalogo_modelos_v0.1.csv'), ('dashboard/ferramentas/grafico_ensaio_v0.13.html', 'grafico_ensaio_v0.13.html'), ('dashboard/ferramentas/registro_tempos_chaves_v0.13.html', 'registro_tempos_chaves_v0.13.html')]
FLUXOS = ['chaves-56-api-v3.19.json', 'chaves-400-api-v3.19.json', 'registro-ensaio-db2100-api-v1.13.json']
LEIA = """PACOTE DE VOLTA v0.3 (15/12/2026) - ULTIMO PACOTE VALIDO (unico) - volta do DEV "sem Ligar banco" para o que funcionava
NADA foi aplicado por mim. Quem aplica e o Reginaldo, com backup, carga de potencia DESACOPLADA e ventiladores ligados nos testes.

ORDEM (PLC e Node-RED mudam juntos):
 0. Backup: TIA (1515 e ET200) e Node-RED exportado.
 1. ET200 (TIA, External source files), nesta ordem:
    01_ET200/db38_ComBC56_v0.5.scl, db39_ComBC400_v0.5.scl,
    fb1_supervisaoChaves16_v0.1.scl -> fb2_bancoEt200_16_v0.4.scl -> fb3_bancosEt200_v0.3.scl
    (nomes de bloco ja com o numero; os 4 avisos antigos do FB3 "output parameter ComOkBC56 is read" podem ser ignorados)
 2. 1515 (TIA): 02_1515/db3000_BC56_Chaves_v0.3.db, db3100_BC400_Chaves_v0.3.db, fb101_ComEt200_v0.8.scl,
    chamadas_BC56_ET200_v0.1.scl, chamadas_BC400_ET200_v0.1.scl. Compilar e carregar.
 3. Node-RED: 03_NODERED/chaves-56-api-v3.19.json e chaves-400-api-v3.19.json, uma aba por vez (substitui as v3.20).
 4. HTML (04_HTML): medidor_gerador_v1.10.263.html (+ catalogo_modelos_v0.1.csv e grafico_ensaio_v0.13.html na mesma pasta que ele)
    e registro_tempos_chaves_v0.13.html (ferramenta de medicao, abre em localhost:1880). O modo DEV foi removido do medidor.
 4b. DB2100 + registro (PS/NS, PN, NS): 02_1515/db2100_BancoTeste2_SnapManual_v0.6.db e 03_NODERED/registro-ensaio-db2100-api-v1.13.json
    SO JUNTOS (offsets mudam). Se o 1515 ja tem o DB2100 v0.5 e o Node-RED ja roda a aba v1.13, pule. psns=DB2100,S1192.40  pn=S1234.40  ns=S1276.40
 5. Conferir: Ligar banco normal, habilitar e ligar uma chave, ventiladores ligados.
Conferir o MANIFESTO.sha256 antes de aplicar. Fora do pacote: demais fluxos nao mudam.
"""
def nome_et(n):
    for a, b in NUM.items(): n = re.sub('^' + a + '_v', b + '_v', n)
    return n
def codigo_et(t):
    for a, b in NUM.items(): t = re.sub(r'(?<![A-Za-z0-9_])' + a + r'(?![A-Za-z0-9])', b, t)
    return t
def main():
    if len(sys.argv) != 2: sys.exit(__doc__)
    saida = sys.argv[1]; os.makedirs(saida, exist_ok=True)
    z = os.path.join(saida, 'pacote_volta_bt2_v0.3.zip')
    if os.path.exists(z): sys.exit('ja existe: ' + z)
    arq = {'LEIA-ME_VOLTA.txt': LEIA.encode('utf-8')}
    arq['02_1515/db2100_BancoTeste2_SnapManual_v0.6.db'] = open(RAIZ + '/plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.6.db', 'rb').read()
    for n in P1515: arq['02_1515/' + n] = open(RAIZ + '/' + E + 'PLC_1515/' + n, 'rb').read()
    for n in PET: arq['01_ET200/' + nome_et(n)] = codigo_et(open(RAIZ + '/' + E + 'PLC_ET200/' + n, encoding='utf-8').read()).encode('utf-8')
    for n in FLUXOS: arq['03_NODERED/' + n] = open(RAIZ + '/nodered/flows/bt2/' + n, 'rb').read()
    for o, d in HTML: arq['04_HTML/' + d] = open(RAIZ + '/' + o, 'rb').read()
    for k, v in arq.items():
        if k.startswith('04_HTML/'): continue
        if re.search(rb'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b', v) and k.endswith(('.scl', '.db', '.json')): sys.exit('IP em ' + k)
        if re.search(rb'(?i)(password|senha|token)\s*[:=]\s*["\']?\w', v): sys.exit('segredo em ' + k)
    man = ''.join('%s  %s\n' % (hashlib.sha256(v).hexdigest(), k) for k, v in sorted(arq.items()))
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for k, v in arq.items(): zf.writestr(k, v)
        zf.writestr('MANIFESTO.sha256', man)
    print(z); print(man)
main()
