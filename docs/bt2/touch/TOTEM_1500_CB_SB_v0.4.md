# Totem — PLC 1500 de ensaio com CB / SB / habilitar — v0.4 (18/12/2026)

**Reset do projeto do totem (pedido do Reginaldo):** mantém o visual da tela; fluxo e DBs novos para o PLC 1500, com a estrutura do projeto principal (CB, SB, habilitar/desabilitar) e um FB que lê o CB e escreve o SB, só para validar pedido e resposta. Instalação e uso: `totem/LEIA-ME.md`.

| Peça | Arquivo |
|---|---|
| JSON por banco | `totem/public/bancos/bc56.json`, `bc400.json` (kW das chaves, tensões, DB e offsets cb/sb/habilitada) |
| UDT | `udt_TotemBanco_v0.4.udt`: a estrutura única `cb` / `sb` / `setup` (igual ao DB principal). Os dois DBs são criados dele e o FB recebe o banco inteiro neste tipo |
| DB por banco | `plc/bt2/totem_1500_v0.4/db3950_TotemBC56_v0.4.db`, `db3960_TotemBC400_v0.4.db`: `cb.ligar` X0.0 · `sb.ligada` X2.0 · `setup.habilitada` X4.0 (16 bits cada; 13 chaves reais) |
| FB | `fb950_totemEco_v0.4.scl`: lê CbLigar, escreve SbLigada após 300 ms (desligar imediato); chave desabilitada/reserva tem o CB zerado (como o FB100). Uma instância por banco (DBs de instância prontos, 3955 e 3965), chamadas no OB30 (`ob30_totem_v0.4.scl`, 100 ms): `ob30_totem_v0.4.scl` |
| Fluxo Node-RED | `nodered/flows/bt2/totem-1500-api-v0.3.json`, gerado por `nodered/gerador/gerar_totem_1500_v0.4.py` dos JSONs dos bancos. `GET /api/totem/bcXX` (cb, sb, hab) · `POST …/chave {indice, ligar}` (só dá 200 quando o SB confirma; senão 504) · `POST …/habilitar {indice, habilitada}`. IP do PLC: variável `PLC_TOTEM_IP` |
| Tela | verde = SB · laranja = CB enviado e SB ainda não confirmou · amarela = desabilitada (hab do PLC) · tracejada = sem leitura. Rota dos sinais: Simulação (padrão) ou PLC 1500 |

**Monitorar no TIA:** cb/sb/setup estão no DB do banco; o DB de instância do FB950 mostra só o que é do FB (VAR_IN_OUT guarda referência, não valor).

**Provado** (PLC simulado em memória com o FB emulado, Node-RED 5.0.9 real, Chromium 1024×768; 17 testes): toque → CB no DB → "FB" → SB → verde; FB parado ⇒ 504 e a tela não fica verde; habilitar/desabilitar no PLC; desabilitar chave ligada derruba CB e SB; pedidos inválidos 400; sem leitura 503 sem enviar; o fluxo só escreve cb e hab (nunca o SB); estrutura dos DBs igual à do DB3000 (conferida por teste).
**Não provado:** compilação dos DBs/FB no TIA, driver S7 real, rede Tanca→PLC (porta 102), tempo de resposta real.
**Fora (de propósito):** Seletora e Liga Comando no modo PLC (sem bit no DB; só na Simulação); tensão do gerador (só animação).
