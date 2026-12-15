#!/usr/bin/env python3
"""Gera totem/dist/pacote_totem_v0.1.zip (PC touch). Nao inclui totem.env nem IPs."""
import zipfile, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parents[2]
itens = [R/'totem/servidor/totem-server.js', R/'totem/public/index.html', R/'totem/public/totem.config.json',
         R/'totem/pm2/ecosystem.totem.config.js', R/'totem/LEIA-ME.md', R/'config/totem.env.example']
ip = re.compile(r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b')
dest = {R/'config/totem.env.example': 'config/totem.env.example'}
out = R/'totem/dist/pacote_totem_v0.1.zip'; out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in itens:
        t = f.read_text(encoding='utf-8')
        if ip.search(t.replace('127.0.0.1', '')): sys.exit('IP encontrado em ' + str(f))
        z.write(f, dest[f] if f in dest else str(f.relative_to(R/'totem')))
print('Gerado:', out.relative_to(R))
