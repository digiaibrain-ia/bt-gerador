# Passagem de sessão — 14/12/2026 — v0.1 (para a próxima sessão)

Leia primeiro o `CLAUDE.md`. Este arquivo resume o estado e o que NÃO fazer. Escrito para o Reginaldo e para a próxima sessão.

## 1. Estado vigente (o que vale)
| Parte | Versão | Observação |
|---|---|---|
| **Pacote válido (único)** | `pacote_volta_bt2_v0.2.zip` (gerado por `scripts/pacote/gerar_pacote_volta_v0.2.py`) | é o estado de 11/12/2026 em que tudo funcionava, mais o HTML novo. Nada mais de pacote v1.x |
| ET200 (TIA) | `db38/db39 v0.5`, `fb1_supervisaoChaves16 v0.1`, `fb2_bancoEt200_16 v0.4`, `fb3_bancosEt200 v0.2` (+ `fc5` v0.7 e `ibancosEt200` já no TIA) | blocos com o NÚMERO no nome |
| 1515 (TIA) | `db3000/db3100 v0.3`, `fb101_ComEt200 v0.8`, `fb100_setupChaves v0.4`, chamadas `chamadas_BC56/400_ET200_v0.1` | numeração nova já aplicada no PLC (Reginaldo, 14/12) |
| Node-RED chaves | `chaves-56-api-v3.19`, `chaves-400-api-v3.19` (BC550/595 v3.19 no repositório) | a v3.21 e o DEV "sem Ligar banco" foram **apagados** |
| Medidor (HTML) | `1.10.263` | modo DEV removido; build em `dashboard/ferramentas/` |
| Registro de tempos | `registro_tempos_chaves_v0.13.html` | Patamar real, 10 sorteados, novo sorteio |
| Testes | 264/264 (suíte) · 8/8 (lote) · e2e do registro todos passaram | PLC **simulado**; nada disso prova a bancada |

## 2. Regras desta fase (decididas por Reginaldo em 14/12)
- **PLC e Node-RED ficam como em 11/12.** Só **HTML** pode mudar, e só o que a sessão aceitar. Qualquer mudança de PLC/Node-RED = versão nova por script + plano + backup + OK explícito.
- **O trabalho do Reversa (`/reversa`) é DESCONSIDERADO.** Não usar `_reversa_sdd/`, `REVISAO_REVERSA_v0.1.md` nem o prompt dele como base. Ficaram no repositório só como consulta (instalação em `.agents`, `.claude/skills`, `.reversa`, e os itens `BK-*` da revisão no backlog, que estão marcados para decisão e **não** são para aplicar).
- Assunto **Alexandre / PLC de carga 1200**: removido do repositório; quando voltar, começa **do zero**.
- Assunto **SQL Server**: nada agora (fora do caminho de comando, gravação assíncrona, credenciais só em variável do PM2).
- **IPs de equipamentos não vão para o Git.** Vêm de variável do PM2 / arquivo de ambiente local (modelo: `nodered/config/pc-bt2.env.example`).
- Carga de potência sempre **DESACOPLADA** em teste de bancada. O simulador (`simulador-dse-demo-v7`) **nunca** vai ao PC de produção (só liga com `BT2_BANCADA=1`).

## 3. Pendências abertas (sem pressa; só com OK)
- Habilitar na v3.19: falhas 503/504 e ~18 % de passos lentos (BK-ECO-01); a v3.21 melhorava, foi descartada de propósito.
- Texto velho "Sugerido 79 kW…" no card do Patamar (HTML; próxima versão do medidor).
- `EnsaioAtivo` fixo FALSE no FB100: **não ligar a tag** (derrubaria a carga). Ver BK-ENS-01.
- BK-NS-02 (DB2100 v0.5 aguardando OK), BK-PAT-03/04/06/07, DEIF aguardando prints.
- Documentos com texto desatualizado ("rascunho", "não compilado", DB150/DB52): ver `docs/bt2/auditoria/REVISAO_REVERSA_v0.1.md` §3 só como lista; **não corrigir sem OK**.

## 4. Como a sessão trabalha (resumo do jeito do Reginaldo)
Respostas curtas, em português. Menos texto na tela; explicações em ícone "i"; não mexer no layout sem pedir. Sem código repetido. Nunca falar de IHM. Entregar `.zip` (o PC não acessa o GitHub). Arquivos com data `AAAAMMDD_HHMMSS` em hora local (os logs do medidor estão em UTC; local = UTC−3). Medidor: editar `dashboard/src` e gerar com `node dashboard/build/build.js --saida dashboard/ferramentas/medidor_gerador_v<versao>.html`; nova versão = `versao.json` + item no topo de `HISTORICO` (`19_historico_de_versoes.js`); nunca editar o `.html` gerado.

## 5. Próximo desafio
**PC Monitor Touch** — ver `docs/bt2/touch/PROMPT_PC_MONITOR_TOUCH_v0.1.md` (e o plano anterior `docs/bt2/migracao/PLANO_ESTACAO_TOUCH_BC56_BC400_v0.1.md`).
