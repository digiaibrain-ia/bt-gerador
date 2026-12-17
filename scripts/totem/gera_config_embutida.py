#!/usr/bin/env python3
"""Gera totem/public/js/00_config_embutida.js a partir de totem/public/totem.config.json + bancos/*.json (fonte unica).
Serve so para a PRE-VISUALIZACAO da tela aberta direto do arquivo (file://), onde o navegador bloqueia o fetch do JSON.
Rodar sempre que o totem.config.json mudar (os scripts de pacote ja rodam)."""
import json, pathlib
T = pathlib.Path(__file__).resolve().parents[2]/'totem'/'public'
cfg = json.loads((T/'totem.config.json').read_text(encoding='utf-8'))
cfg['bancos'] = [json.loads((T/f).read_text(encoding='utf-8')) for f in cfg['bancos']]   # resolve bancos/bcXX.json
(T/'js'/'00_config_embutida.js').write_text('/* GERADO por scripts/totem/gera_config_embutida.py a partir de totem.config.json — nao editar. Usado so em pre-visualizacao (file://). */\nwindow.TOTEM_CFG_EMBUTIDA = ' + json.dumps(cfg, ensure_ascii=False) + ';\n', encoding='utf-8')
print('Gerado: totem/public/js/00_config_embutida.js')
