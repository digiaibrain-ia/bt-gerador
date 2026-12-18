#!/usr/bin/env python3
"""gerar_totem_tudo_v0.4.py — junta UDT + 2 DBs + FB950 em UM arquivo .scl (plc/bt2/totem_1500_v0.4/totem_tudo_v0.4.scl), na ordem certa (o UDT primeiro).
PARA QUE SERVE (leigo): o TIA so cria o DB se o tipo "udt_TotemBanco" ja existir. Neste arquivo unico a ordem ja vem certa: importe so ele (Fontes externas > Gerar blocos).
Os arquivos separados continuam valendo; este e so atalho. Rodar de novo se algum deles mudar."""
import pathlib
P = pathlib.Path(__file__).resolve().parents[1] / 'totem_1500_v0.4'
ordem = ['udt_TotemBanco_v0.4.udt', 'db3950_TotemBC56_v0.4.db', 'db3960_TotemBC400_v0.4.db', 'fb950_totemEco_v0.4.scl']
cab = ('// totem_tudo_v0.4 (18/12/2026) - GERADO por plc/bt2/gerador/gerar_totem_tudo_v0.4.py: UDT + DB3950 + DB3960 + FB950 na ordem certa. RASCUNHO, nao compilado no TIA.\n'
       '// Depois de gerar os blocos: crie os DBs de instancia db3955i_totemEco_BC56 e db3965i_totemEco_BC400 e cole as chamadas de chamadas_totem_v0.4.scl no OB30 (SCL).\n\n')
(P / 'totem_tudo_v0.4.scl').write_text(cab + '\n\n'.join((P / f).read_text(encoding='utf-8').strip() + '\n' for f in ordem), encoding='utf-8')
print('Gerado: plc/bt2/totem_1500_v0.4/totem_tudo_v0.4.scl')
