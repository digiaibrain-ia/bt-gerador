#!/usr/bin/env python3
"""Gera totem/dist/pacote_totem_v0.2.zip (PC touch). Inclui toda a pasta totem/public. Nao inclui totem.env nem IPs."""
import zipfile, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parents[2]; T = R/'totem'
itens = sorted(p for p in (T/'public').rglob('*') if p.is_file()) + [T/'servidor/totem-server.js', T/'pm2/ecosystem.totem.config.js', T/'LEIA-ME.md']
ip = re.compile(r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b')
out = T/'dist/pacote_totem_v0.2.zip'; out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in itens:
        if ip.search(f.read_text(encoding='utf-8').replace('127.0.0.1', '')): sys.exit('IP encontrado em ' + str(f))
        z.write(f, str(f.relative_to(T)))
    z.write(R/'config/totem.env.example', 'config/totem.env.example')
print('Gerado:', out.relative_to(R), len(itens) + 1, 'arquivos')
