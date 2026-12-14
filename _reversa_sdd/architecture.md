# Arquitetura — bt-gerador (BT2)

**Visão 🟢:** `DSE ─Modbus TCP→ Node-RED (único cliente) ─→ Medidor HTML` e `Node-RED ⇄ DB do PLC 1515 ⇄ (S7 PUT/GET) ⇄ PLC do banco (ET200/1200) → contatoras`.
Segurança em camadas: PLC do banco (fail-safe) → FB101 do 1515 (intertravamento) → Node-RED (validação, fila, vigia) → HTML (conveniência). Ver `c4-*.md`, `domain.md`, `adrs/`.

## Integrações externas
| Integração | Protocolo | Sentido | Conf. |
|---|---|---|---|
| DSE | Modbus TCP FC03 (GenComm v2.267) | leitura | 🟢 |
| PLC 1515 | S7 (porta 102, rack 0 slot 1), nós S7 | leitura/escrita DB | 🟢 |
| 1515 ↔ banco | S7 PUT/GET, conexão `W#16#100` | ambos | 🟢 |
| HTML ↔ Node-RED | HTTP/JSON, `/api/gerador`, `/api/chaves/<b>`, `/api/ensaio/*`, `/api/logs/<b>`, `/api/dev/*`, `/api/rnc/*`, `/api/gerador/capacidade` | | 🟢 |
| GitHub → PC | `.zip` manual; CI `build-release.yml` (tag `medidor-v*`) | | 🟢 |

## Dívidas técnicas
| # | Dívida | Gravidade | Conf. |
|---|---|---|---|
| D1 | `EnsaioAtivo` fixo FALSE (tag inexistente); já listada em `ANALISE_CONCLUSAO_2026-11-10.md` | Alta | 🟢 |
| D2 | (CORRIGIDA) Cabeçalhos de SCL/DBs dizem "não compilado/não testado", mas os blocos já foram compilados e testados no PLC (Reginaldo, 14/12/2026). Dívida real: **documentação/cabeçalhos desatualizados** e prova não versionada | Média | 🟡 |
| D3 | FC4 do ET200 e OB1/FC100/DB52/DB20 fora do repositório | Média | 🟢 |
| D4 | 50 módulos JS em escopo global compartilhado | Média | 🟡 |
| D5 | Regras duplicadas (PLC, Node-RED, HTML) sem teste de paridade explícito (há `f11_front_contra_back`) | Média | 🟡 |
| D6 | Muitas versões vivas; 4 fluxos de chaves gerados de um molde (4 cópias) | Média | 🟢 |
| D7 | Sem `requirements.txt`; versão de Node-RED/nós S7 de produção fora do Git | Média | 🔴 |
| D8 | Dev-logs em memória; RNC em arquivo (sem banco) | Baixa (SQL é futuro) | 🟢 |
| D9 | Robô/modo dev embutidos no HTML de produção | Baixa/Média | 🟡 |
| D10 | `MANIFESTO_PLC_1515_BT2.md` retrata o PLC real, não o repositório (ver ACHADOS) | Baixa | 🟡 |
