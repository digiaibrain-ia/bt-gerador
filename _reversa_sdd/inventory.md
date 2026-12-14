# Inventário — bt-gerador (BT2 banco de cargas)

> Gerado pelo Scout em 2026-12-14. Somente leitura do repositório. Escala: 🟢 confirmado · 🟡 inferido · 🔴 lacuna.

## Visão geral 🟢
Supervisão e controle de bancos de teste de geradores diesel (BT1 reservado, BT2 ativo):
`DSE ──Modbus TCP──► Node-RED (gateway único + API HTTP) ──► Dashboard HTML` e `Node-RED ──► DB do PLC Siemens` (fonte: `README.md`).
Total de arquivos versionados: **2154** (`git ls-files`).

## Linguagens (por extensão, arquivos versionados) 🟢
| Linguagem | Ext. | Arquivos |
|---|---|---|
| Markdown (docs, skills) | .md | 702 |
| SCL (PLC Siemens) | .scl | 275 |
| JavaScript | .js | 262 |
| Python (geradores/scripts) | .py | 189 |
| HTML (dashboard, ferramentas) | .html | 179 |
| YAML (maioria: skills Reversa) | .yaml | 167 |
| JSON (fluxos Node-RED etc.) | .json | 148 |
| DB do TIA (blocos de dados) | .db | 74 |

Linguagem principal do produto: **SCL + JavaScript** (Python gera os artefatos). 🟡

## Mapa de pastas 🟢
| Pasta | Arquivos | Papel |
|---|---|---|
| `plc/bt2/` | 402 | Blocos SCL/DB: `bancos_cargas/`, `comunicacao_et200/`, `plc_carga_1200/`, `gerador/` (gera entregas), `entrega_1200_v*`/`entrega_et200_v*` (pacotes por versão), `variaveis/`, `arquivo/` |
| `nodered/flows/` | 65 | Fluxos JSON: `bt2/` (vigentes), `arquivo/` (antigos), `rnc-api-v1.x`, `bt1/` (reservada) |
| `nodered/gerador/` | 31 | Scripts Python que geram os fluxos (um por versão) |
| `dashboard/` | 420 | `src/` (fonte), `build/build.js`, `modulos-fonte/` (módulos JS por versão), `gerador/`, `ferramentas/`, `pacotes/`, `arquivo/` |
| `docs/` | 301 | `bt2/` (contratos, plc, ensaio, migração, defeitos, decisões…), `geral/`, `padroes/`, `licoes/`, `modulos/` |
| `tests/` | 171 | `integracao/` (Node-RED real + PLC simulado), `e2e/`, `propriedades/` (fast-check), `mutacao/` (Stryker), `fb/`, `plc_modelo/`, `serie/`, `fixtures/` |
| `scripts/` | 46 | `pacote/`, `metodo/`, `notebook/`, `docs/`, inventário, diagnóstico |
| `catalogo/` | 6 | Catálogo de modelos de gerador (lido do `.dse`) |
| `config/` | 1 | `pc-bt2.env.example` |
| `referencias/` | 8 | Imagens e índice |

## Módulos identificados (candidatos à Fase 2) 🟡
1. **plc-bancos-cargas** — FBs/DBs de chaves (BC56, BC400, BC550, BC595), setup por tensão, `fc_chamadasBancos_BT2`.
2. **plc-comunicacao-et200** e **plc-carga-1200** — comunicação ET200/1200/1515.
3. **nodered-chaves-api** — fluxos `chaves-{56,400,550,595}-api` (fila de comandos, rodízio, confirmação).
4. **nodered-dse-gateway** — `servidor-deepsea-api-gerador`, `cliente-156-dse-plc-*`, `cliente-31-seletor-plc-db2000`.
5. **nodered-registro-ensaio** — `registro-ensaio-db2100/db53`, `dev-logs-api`, `rnc-api`, `gerador-capacidade-api`.
6. **dashboard-medidor** — `dashboard/src` + `modulos-fonte` + build (`medidor_gerador_vX.Y.Z.html`).
7. **geradores-python** — `nodered/gerador`, `plc/bt2/gerador`, `dashboard/gerador`, `scripts/`.
8. **testes** — integração, e2e, propriedades, mutação.
9. **simulador-dse-demo** — `simulador-dse-demo-v7.json` (NUNCA vai para produção, ver CLAUDE.md).

## Pontos de entrada e configuração 🟢
- Build do dashboard: `node dashboard/build/build.js` → `dashboard/dist/medidor_gerador_vX.Y.Z.html`.
- CI: `.github/workflows/build-release.yml` (tag `medidor-v*` e PR em `dashboard/**`; Node 20; roda testes rápidos, propriedades, build, publica Release).
- Config: `config/pc-bt2.env.example` (sem segredos), `.reversa/config.toml`.
- Sem Dockerfile/docker-compose. Sem `package.json` na raiz.

## Banco de dados 🟢/🟡
- Sem DDL/ORM versionado. SQL Server é **futuro** (CLAUDE.md: nada agora).
- "DBs" aqui são blocos de dados do PLC (`.db`, ex.: `db3000_BC56_Chaves_v0.3.db`, `db2100_BancoTeste2_SnapManual_v0.2.db`). Renumeração DB150→DB3000 em andamento (migração).

## Testes 🟢
- Runner: `node --test`. fast-check 3.23.2 (propriedades), Stryker 8.7.1 (mutação).
- 81 arquivos `*.test.*` versionados. Integração nunca aponta para PLC/DSE/Node-RED reais.

## Observações para as próximas fases
- 🟡 Versões antigas ficam em `arquivo/`; a regra do projeto é nunca sobrescrever (nova versão por script). O Arqueólogo deve tratar só as versões vigentes e citar as antigas como histórico.
- 🔴 Versão exata do Node-RED e do `node-red-contrib-s7` usados em produção não está em manifesto versionado (PC de produção não acessa o GitHub).
