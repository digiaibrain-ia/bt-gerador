#!/usr/bin/env python3
"""Pacote do fluxo v3.21 (chaves BC56 e BC400, confirmacao mais rapida). Uso: python3 scripts/pacote/gerar_pacote_fluxo_v321_v0.1.py <pasta> (nao sobrescreve). Sem IP/senha."""
import hashlib, os, re, sys, zipfile
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); F = ['chaves-56-api-v3.21.json', 'chaves-400-api-v3.21.json']
L = """FLUXO v3.21 (12/12/2026) - confirmacao mais rapida. NADA foi aplicado por mim.
Substitui chaves-56 e chaves-400 v3.19 (so os fluxos; PLC e DBs nao mudam). Backup do Node-RED antes; importe UMA ABA POR VEZ; carga DESACOPLADA no teste.
Muda: espera de 450 para 150 ms; retentativa de 200 para 100 ms; reescrita apos 500 ms (era 800); HABILITAR com janela de 6 s, reescreve e sem quarentena.
Provado so em Node-RED real + PLC simulado (ligar e lote de 600 para 200 ms). Tempo real do PLC/ET200 depende da bancada.
Voltar: reimportar chaves-56/400 v3.19 (pacote_volta_bt2_v0.1.zip).
"""
s = sys.argv[1]; os.makedirs(s, exist_ok=True); z = os.path.join(s, 'fluxo_chaves_v3.21_pacote.zip'); assert not os.path.exists(z), z
a = {'LEIA-ME.txt': L.encode()}
for n in F: a[n] = open(os.path.join(R, 'nodered/flows/bt2', n), 'rb').read(); assert not re.search(rb'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b', a[n].replace(b'127.0.0.1', b'')), 'IP em ' + n
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
    for k, v in a.items(): zf.writestr(k, v)
    zf.writestr('MANIFESTO.sha256', ''.join('%s  %s\n' % (hashlib.sha256(v).hexdigest(), k) for k, v in sorted(a.items())))
print(z)
