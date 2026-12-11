# Modo DEV "sem Ligar banco" — arquivos prontos, NADA aplicado (v0.1, 11/12/2026)

**Regras aprovadas pelo Reginaldo:** só com SIDSE · seletora em Manual (local) **não** é liberada · inclui o ET200 (carga DESACOPLADA) · DSE real derruba na hora (mesmo caminho da queda de comunicação).

## O que foi gerado (versões novas; as antigas ficam intactas)
| Onde | Arquivo | Mudança |
|---|---|---|
| Node-RED | `chaves-56-api-v3.20.json`, `chaves-400-api-v3.20.json` (`nodered/gerador/gerar_chaves_dev_sem_banco_v0.1.py`) | rota `POST /api/chaves/56|400/dev {ativo, fonte}`; o 409 "banco desligado" passa quando o PLC informa `DevAtivo`; GET devolve `devSemBanco`/`dseRealVisto`; vigia "HTML sumiu" derruba o modo |
| 1515 | `db3000_BC56_Chaves_v0.4.db`, `db3100_BC400_Chaves_v0.4.db` | `cbBanco.devSemBanco` X460.1, `devHb` X460.2; `sbBanco.devAtivo` X462.2, `dseRealVisto` X462.3. Offsets antigos não mudam |
| 1515 | `fb101_ComEt200_v0.9.scl` | liberado = ComOk E seletora Auto E (LigarBanco OU DevSemBanco). Watchdog do batimento (10 s). Envia o bit ao ET200 em DBX5.0 (telegrama continua com 10 bytes) |
| 1515 | `chamadas_BC56/BC400_ET200_v0.2.scl` | liga os parâmetros novos |
| ET200 | `db38_ComBC56_v0.6.scl`, `db39_ComBC400_v0.6.scl` | DBX5.0 = `devSemBanco` (era reserva). 24 bytes, offsets iguais |
| ET200 | `fb2_bancoEt200_16_v0.5.scl`, `fb3_bancosEt200_v0.3.scl` | saída da contatora = ComOk E (LigarBanco OU DevSemBanco) E seletora Auto E habilitada. A saída física "Ligar Banco"/ventilador continua só pelo LigarBanco real |
| Medidor | 1.10.259 | caixa DEV envia batimento a cada 2 s (só Demo/SIDSE e servidor real) |
Pasta dos blocos: `plc/bt2/entrega_dev_sem_banco_v0.1/` (gerada por `plc/bt2/gerador/gerar_dev_sem_banco_v0.1.py`).

## Quando o modo DEV cai (PLC é a autoridade)
DSE real presente · ComOk = FALSE · seletora fora de Auto · batimento parado por 10 s · HTML some (vigia) · caixa desligada. Ao cair: zera `DevSemBanco`, `LigarBanco` e todos os `CbLigar` no mesmo ciclo. Nada religa sozinho.

## Tag do "DSE real presente" — CONFIRMADO (11/12/2026)
`"db2000_BancoTeste2_DSE".bitsStatus.%X0` (leituraOk). Conferido nos fluxos: só o cliente do DSE real (`cliente-156-dse-plc-carga-v3`) grava esse bit; o simulador `simulador-dse-demo-v7` grava só ledManual, tensões e potenciaKw (teste estático garante que ele não escreve DB2000.X0.x). **Regra: o simulador nunca pode escrever leituraOk.** Ressalva: com o DSE real ligado mas sem leitura fresca (>10 s) o bit fica FALSE e o modo DEV não derruba; por isso o DSE real deve ficar desligado/desconectado durante o teste DEV.

## A conferir no TIA
1. `devSemBanco` = DBX5.0 e `habPed` = DBX6.0 nos db38/db39; X460.1/.2 e X462.2/.3 nos DBs 3000/3100.
2. ET200 é S7-300: o db38/39 v0.6 usa Bool a Bool (sem `%X`). Se o TIA mudar o layout, parar.

## Ordem de aplicação (CLAUDE.md) — só com backup e OK explícito, carga DESACOPLADA
1. Backup do TIA (1515 e ET200) e exportar o Node-RED.
2. 1515: DB3000/3100 v0.4 → FB101 v0.10 → chamadas v0.2. ET200: db38/39 v0.6 → FB16 v0.5 → fb3_bancosEt200 v0.3. Carregar os dois PLCs juntos.
3. Logo depois, importar `chaves-56` e `chaves-400` v3.20 (uma aba por vez).
4. Medidor 1.10.259 no PC; Detalhes › Ajustes › caixa DEV.
5. Bancada: (a) SIDSE + Auto: Sugerir/Aplicar liga chaves sem Ligar banco; (b) Manual: recusa; (c) soltar o batimento (fechar o navegador): cai em ~10 s; (d) bit do DSE real = TRUE: cai na hora e abre tudo.
**Reversão:** recarregar o backup do TIA e reimportar os fluxos v3.19.

## O que foi provado e o que não
- **Provado (Node-RED real + PLC simulado):** `tests/integracao/fase4/zz_dev_sem_banco.test.js` (BC56 e BC400): sem o modo 409; /dev grava o bit e inverte o batimento; com `DevAtivo` o lote passa a 200; Manual, DSE real e fonte ≠ SIDSE recusam 409; desligar sempre 200; sem origem da tela 403.
- **NÃO provado:** SCL compilado no TIA; watchdog e queda por DSE real no FB101; ET200 real; bancada. O PLC simulado não executa o FB101.

## v0.10 do FB101 (11/12/2026) — por que existe
Na bancada o `devSemBanco` não ficava TRUE no 1515. A v0.9 dependia do valor inicial da entrada `TempoDevHb` (T#10S): se a instância ficasse com 0, o watchdog dispararia na hora e zeraria o pedido a cada ciclo. A v0.10 usa 10 s se a entrada for 0 e ganha `DevMotivo` (ver na instância `db3005i`/`db3105i` no TIA): 0 nenhum · 1 DSE real · 2 seletora/comunicação · 3 batimento parado. Com isso, se o modo cair, o motivo fica à vista. (Causa ainda é hipótese: confirmar na bancada.)
