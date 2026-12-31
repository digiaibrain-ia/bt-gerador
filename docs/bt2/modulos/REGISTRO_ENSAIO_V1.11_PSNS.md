# Registro do ensaio v1.11 + DB2100 v0.3: PS/NS, PN e NS no PLC

**Estado: PREPARADO, NADA APLICADO.** Muda PLC e Node-RED juntos: só com backup (TIA e Node-RED exportado) e **OK explícito do Reginaldo**.

## O que muda
Três campos do card *Dados do ensaio* passam a ir ao DB2100 (antes só ficavam no navegador). Entram **no fim do DB**; nenhum offset existente muda (DB: 812 → 890 bytes).

| Campo | Tipo | Endereço (S7) | Conteúdo |
|---|---|---|---|
| `psns` | String[32] | `DB2100,S812.32` | texto da plaqueta (ex.: `M9SGD40060019SDSWA00903`) |
| `pn`   | String[20] | `DB2100,S846.20` | PN (antes do S do serial) |
| `ns`   | String[20] | `DB2100,S868.20` | NS (do S em diante) |

Arquivos: `plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.3.db`, `nodered/flows/bt2/registro-ensaio-db2100-api-v1.11.json`. Gerados por `nodered/gerador/gerar_registro_ensaio_v1.11_v0.1.py` (não sobrescreve nada; a v0.2 e a v1.10 continuam como estão).

## Fluxo v1.11
- Cliente manda `psns`, `pn` e `nsTexto` em `campos` (o `ns` objeto da v1.10 = metadados da origem continua igual).
- Validador sanea (ASCII, maiúsculas, sem espaço e `*`, Ø→0, corta no tamanho do campo). Cliente antigo sem os campos grava vazio.
- Grava junto do preenchimento, **antes** de `preenchValido` subir; confere na leitura de volta; limpar zera; `GET snap` devolve `preenchimento.psns/pn/ns`.
- Resposta do snap: `flow: registro-ensaio-v1.5`.
- Cliente novo (medidor 1.10.254) funciona com a v1.10 (ignora os campos) e com a v1.11.

## Ordem de aplicação (só com OK)
1. Backup: TIA (projeto) e Node-RED (exportar fluxos).
2. PLC 1515: atualizar o DB2100 para a v0.3 (DB não otimizado; **recompilar e carregar o DB muda o layout**: confirme no TIA que o DB2100 não está em uso no momento e que os offsets 0–811 continuam iguais).
3. Node-RED: importar `registro-ensaio-db2100-api-v1.11.json` **com a aba v1.10 desativada** (mesmas URLs). Logo depois do passo 2.
4. Teste de bancada (carga DESACOPLADA): preencher o registro, conferir no TIA os 3 campos e o `GET /api/ensaio/snap`. Limpar e conferir vazio.
5. Reverter: reativar a aba v1.10 e restaurar o DB2100 v0.2 do backup.

## Provado × não provado
- Provado (Node-RED real + PLC simulado): `tests/integracao/f7c_registro_psns_v1.11.test.js` (6/6: endereços no fim, gravação, saneamento, cliente antigo, metadados v1.10 intactos, limpar). f7 e f7b (v1.9/v1.10) seguem passando.
- Não provado: DB2100 v0.3 compilado no TIA e carregado no 1515; fluxo no PC BT2.
- Depois desta etapa: criação do banco de dados (SQL Server) — fora do caminho de comando, gravação assíncrona, credenciais só em variável do PM2.
