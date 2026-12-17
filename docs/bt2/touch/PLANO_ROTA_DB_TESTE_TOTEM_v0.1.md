# Rota "DB de teste" do TOTEM — plano e como aplicar — v0.1 (16/12/2026)

**Estado: código e testes prontos; NADA foi aplicado em PLC, no Node-RED nem no PC BT2.** A aplicação no PLC depende de backup e de OK explícito do Reginaldo (CLAUDE.md). Pedido do Reginaldo em 16/12/2026: validar o totem (pedido e resposta) sem o PC BT2, sem comandar carga.

## O que é
Uma terceira "rota dos sinais" no totem, ao lado de **Simulação** (só animação) e **PC BT2** (produção, ainda não liberado):

```
 tela do totem ──▶ servidor do totem (/api-teste/…) ──▶ Node-RED DO TOTEM (Tanca) ──S7──▶ PLC: DBs de TESTE 3950/3952 (BC56) · 3960/3962 (BC400)
       ▲                                                                                              │
       └───────────────── resposta (GET: ligada[] = retorno) ◀──── fb950/fb951 copia cb → sb ◀─────────┘
```
- **Fluxo do Node-RED do totem:** `nodered/flows/bt2/totem-chaves-api-v0.1.json`, **gerado por script** (`nodered/gerador/gerar_totem_chaves_v0.1.py`) a partir do v3.19 de produção (fila, idempotência, guarda D3, confirmação pela releitura). Trocas: DB3000→3950, 3002→3952, 3100→3960, 3102→3962; `${PLC_IP}`→`${PLC_TOTEM_IP}`; ids `chv`→`tot`; campo `flow` das respostas vira `totem-chaves-v2.x`. Mesmas rotas e regras: a tela não muda.
- **Blocos do PLC:** `plc/bt2/totem_db_teste_v0.1/` (gerado por `plc/bt2/gerador/gerar_totem_db_teste_v0.1.py`): 4 DBs de teste com o **mesmo layout** dos de produção (offsets iguais, conferido por teste), `fb950_totemEcoBC56` e `fb951_totemEcoBC400` (cópia do `fb900_simBanco` apontando para os DBs de teste) e `chamadas_totem_v0.1.scl`. O bloco **só copia o comando (`cb.ligar`, `cbBanco.ligar`) para o retorno (`sb.ligada`) dentro do próprio DB de teste** depois de 300 ms. Não lê entrada, não escreve saída, não toca DB de produção.
- **Proteções na tela:** a rota de teste **recusa** qualquer resposta cujo `flow` não comece com `totem-` (impede apontar o teste para o Node-RED de produção por engano); a rota `PC BT2` só aparece se constar em `chaves.rotas` do `totem.config.json` e pede confirmação.

## Números usados (livres no projeto)
DBs 3950, 3952, 3960, 3962 · instâncias 3955, 3965 · FB 950, 951. (3900/3999 são da simulação PLCSim e do diagnóstico de bit.) Conferir contra a planilha de numeração antes de importar.

## Provado × não provado
| Provado (PLC simulado em memória; Node-RED 5.0.9 real com o fluxo gerado) | Depende do PLC real / bancada / TI |
|---|---|
| tela → proxy → Node-RED → DB3950/3960 → eco → verde só com retorno; Liga Comando; habilitar; toque duplo = 1 comando | blocos SCL **não compilados no TIA**; offsets a conferir na coluna "Deslocamento" |
| nenhuma escrita fora dos DBs de teste (fluxo e emulador) | PUT/GET habilitado no PLC e DBs com acesso otimizado **desligado** |
| fluxo e DBs gerados em dia com os de produção; layout idêntico | rede Tanca → PLC (porta 102) e conexões S7 livres no CPU (+4: 2 endpoints por banco) |
| Node-RED real sobe com o fluxo e os nós S7 reais (PLC inexistente → 503 "sem leitura"; sem editor; só 127.0.0.1) | tempo de resposta real do driver S7 |

## Ordem de aplicação (cada passo com OK do Reginaldo)
1. **Backup** do projeto TIA (e do Node-RED do PC BT2, por precaução; nada nele muda).
2. **Escolher o PLC:** de preferência um PLC/PLCSim **de bancada**. Se for o 1515 de produção: só **blocos novos** (nenhum bloco existente é alterado) e chamar os FBs de um **OB cíclico de interrupção novo** (ex.: OB30), não do OB1. Confirmar com a manutenção se a fábrica admite o download em RUN — decisão de vocês, não minha.
3. TIA: importar `db3952`, `db3950`, `db3962`, `db3960` (acesso otimizado **desligado**), depois `fb950`, `fb951`; criar os DBs de instância `db3955i_totemEcoBC56` e `db3965i_totemEcoBC400`; colar as chamadas do `chamadas_totem_v0.1.scl`; compilar; conferir os offsets.
4. PC touch: `INSTALAR_NODERED.cmd` (pacote offline v1.0) → grava `PLC_TOTEM_IP` no `totem.env` (fora do Git) e sobe o `totem-nodered` no PM2.
5. Totem: **⚙ Chaves › Rota dos sinais › DB de teste**. Esperado: selo "TESTE · DB DO TOTEM", chaves com leitura, Liga Comando liga o banco, toque = laranja até o retorno e depois verde.
6. Para testar bloqueios: forçar `SeletoraAuto`/`ComEt200Ok` = FALSE nas chamadas (tabela de observação) e ver o aviso na tela.
Carga de potência continua **desacoplada** em qualquer teste de bancada.

## Desfazer
Totem: trocar para "Simulação" (e retirar `teste` de `chaves.rotas` se quiser esconder). PLC: apagar as chamadas e os blocos 3950–3965/FB950–951 (ninguém de produção os referencia). Node-RED do totem: `pm2 delete totem-nodered`.

## Pontos em aberto
- ~~Qual PLC recebe os DBs de teste?~~ **Decidido (17/12/2026): o 1515 (produção).** Roteiro com travas, verificações e desfazer: `ROTEIRO_APLICACAO_1515_TOTEM_v0.1.md`.
- O vigia "HTML sumiu" (30 s) do fluxo copiado derruba o banco de teste se o totem parar de consultar; é o comportamento desejado.
- Rota `PC BT2` no totem fica desligada (`chaves.rotas` = `["local","teste"]`) até o PC BT2 estar disponível.
