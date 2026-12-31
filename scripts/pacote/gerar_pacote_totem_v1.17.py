#!/usr/bin/env python3
"""Gera totem/dist/pacote_totem_v1.17.zip (pequeno): tela, servidor, PM2, fluxo do Node-RED, DBs/FB do PLC e LEIA-ME. Extrair em C:\\BT2. Nao inclui totem.env nem IPs."""
import zipfile, pathlib, re, sys, subprocess
R = pathlib.Path(__file__).resolve().parents[2]; T = R/'totem'
subprocess.check_call([sys.executable, str(R/'scripts/totem/gera_config_embutida.py')]); subprocess.check_call([sys.executable, str(R/'nodered/gerador/gerar_totem_1500_v0.4.py')])
arq = [(p, 'totem/' + str(p.relative_to(T))) for p in sorted((T/'public').rglob('*')) if p.is_file()]
arq += [(T/'servidor/totem-server.js', 'totem/servidor/totem-server.js'), (T/'pm2/ecosystem.totem.config.js', 'totem/pm2/ecosystem.totem.config.js'), (T/'LEIA-ME.md', 'totem/LEIA-ME.md'),
        (R/'config/totem.env.example', 'totem/totem.env.example'), (R/'nodered/flows/bt2/totem-1500-api-v0.4.json', 'totem/nodered/totem-1500-flow_v0.4.json')]
# PLC: base v0.5 (UDT, DBs, OB30, instancias da ponte) + v0.6 (FB950 e instancias do eco) + v0.7 (FB951 com reescrita); o mais novo de cada bloco vence
plc = {}
for d in ("totem_1500_v0.5", "totem_1500_v0.6", "totem_1500_v0.7"):
    for p in sorted((R/"plc/bt2"/d).glob("*")):
        if p.name.startswith("fb951_"): plc = {k: v for k, v in plc.items() if not k.startswith("fb951_")}
        plc[p.name] = p
arq += [(p, "totem/plc/" + n) for n, p in sorted(plc.items())]
ip = re.compile(r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b'); out = T/'dist/pacote_totem_v1.17.zip'; out.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f, d in arq:
        if ip.search(f.read_text(encoding='utf-8').replace('127.0.0.1', '')): sys.exit('IP encontrado em ' + str(f))
        z.write(f, d)
print('Gerado:', out.relative_to(R), len(arq), 'arquivos', round(out.stat().st_size / 1e3), 'KB')
