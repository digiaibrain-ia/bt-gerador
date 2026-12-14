# Domínio — Bancos de teste de geradores (BT2)

> Detective, 2026-12-14. 🟢 confirmado · 🟡 inferido · 🔴 lacuna. Fontes: código, `docs/geral/`, `docs/bt2/decisoes/DEC-001..012`, `docs/bt2/promessas/PRM-001..006`.

## Glossário
| Termo | Significado | Conf. |
|---|---|---|
| BT1 / BT2 | Bancos de teste de gerador. BT2 ativo; BT1 reservado ("nunca se misturam") | 🟢 |
| Banco de carga (BC56, BC400, BC550, BC595) | Conjunto de resistores chaveados por contatora; nome = kW total aprox. (59,5 → BC595) | 🟢/🟡 |
| Chave | Uma contatora do banco (BC56 e BC400: 13; BC550: 12; BC595: 18) | 🟢 |
| CB (`cb.ligar`) | Comando da chave | 🟢 |
| SB (`sb.ligada`) | Retorno/feedback da chave (contato auxiliar) | 🟢 |
| Setup | Calibração: mede kW real e R de cada chave por tensão (220/380/440 V) | 🟢 |
| BaseKW | kW sem carga (média móvel) subtraído do kW medido no Setup | 🟢 |
| Patamar | Sequência guiada de degraus de carga do ensaio | 🟢 |
| FB mãe/filhos | Máquina que comanda o Patamar (hoje em JavaScript no medidor; futuro PLC) | 🟢 |
| DSE | Controlador do gerador (DeepSea), lido por Modbus TCP | 🟢 |
| 1515 | PLC Siemens S7-1515 (ensaio); ET200 IM151-8 / S7-1200 = PLC do banco | 🟢 |
| RNC | Registro de Não Conformidade (qualidade/retrabalho) | 🟢 |
| NS | Número de série do gerador (decodificado, ex. MWM) | 🟢 |
| Snapshot do ensaio | Registro gravado no DB2100 (6 etapas × 13 grandezas) | 🟢 |
| Pacote | `.zip` de implantação levado ao PC BT2 (o PC não acessa o GitHub) | 🟢 |

## Regras de negócio e segurança (principais)
| ID | Regra | Onde | Conf. |
|---|---|---|---|
| R-01 | Sem vida do 1515 por 2 s, o banco derruba saídas e "Ligar banco"; nada religa sozinho (PRM-001) | ET200 `fb_bancoEt200_*` | 🟢 |
| R-02 | Sem vida do ET200 por 3 s: ComOk FALSE, SbLigada zerado, banco desligado | FB101 | 🟢 |
| R-03 | SB some (T = 2 s) → CB cai; falha travada; rearme só por novo comando | `fb_supervisaoChaves16` | 🟢 |
| R-04 | Contator colado (SB=1 sem comando por T) trava e recusa ligar | idem + API `CONTATOR_COLADO` | 🟢 |
| R-05 | Chave desabilitada/reserva nunca fica comandada | FB100 | 🟢 |
| R-06 | Salvar calibração só com chave válida, BaseOK e tensão 220/380/440; kW real > 0,05 | FB100 | 🟢 |
| R-07 | `R = V²/(kW·1000)` (estrela por fase); R teórico descontinuado (0,0) | FB100 | 🟢 |
| R-08 | Desligar banco fura a fila e cancela dependentes | Node-RED | 🟢 |
| R-09 | Sem HTML por 30 s o Node-RED zera CbLigar | vigia | 🟢 |
| R-10 | Comando sem confirmação em 2 s → 504 incerto + quarentena de 10 s + reafirmação | Node-RED | 🟢 |
| R-11 | Recusa por capacidade: 110 % do kW a 100 % do gerador; único limite; degrau descartado (DEC-008); modo `recusar` só após bancada e ~1 semana em `registrar` (DEC-009) | C2 | 🟢 |
| R-12 | DSE sem resposta derruba todas as chaves e exige rearme (DEC-010, PRM-005) | FB mãe | 🟢 |
| R-13 | Sugerir chaves só com cronômetro parado (DEC-005) | medidor ≥1.10.222 | 🟢 |
| R-14 | Tolerância de carga 3 pontos percentuais (DEC-003) | medidor | 🟢 |
| R-15 | Gerador desligar no meio do ensaio descarta o ensaio | medidor | 🟢 |
| R-16 | Servidor DSE é somente leitura (FC03); `ok` = blocos A e B ≤ 10 s | gateway | 🟢 |
| R-17 | Falha de leitura do DSE não sobrescreve medidas no DB2000 (só status) | cliente | 🟢 |
| R-18 | Rotas de escrita exigem Origin/Referer da mesma origem e JSON (D3) | todos os fluxos v3+ | 🟢 |
| R-19 | RNC: só libera com reteste APROVADO; série liberada só com todas LIBERADO | rnc_core | 🟢 |
| R-20 | `preenchValido` sobe por último no snapshot | registro | 🟢 |
| R-21 | Carga de potência DESACOPLADA em qualquer teste de bancada | CLAUDE.md | 🟢 |
| R-22 | Mudança vai para versão nova, gerada por script; nunca sobrescrever | CLAUDE.md | 🟢 |

## Lacunas 🔴 do domínio
- Tag real de "ensaio ativo" no PLC (já registrada: `ANALISE_CONCLUSAO_2026-11-10.md` item 5).
- Alarme da água 90/95 °C provisório; kW a 100 % de cada gerador (catálogo) e 110 % contra datasheet.
- Regex do serial RNC assumida (23 caracteres de exemplo).
- Registro versionado da prova no PLC real (os blocos foram compilados e testados, confirmado pelo Reginaldo em 14/12/2026, mas o repositório não guarda esse resultado).
