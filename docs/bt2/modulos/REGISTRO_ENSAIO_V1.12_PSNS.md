# Registro do ensaio v1.12 + DB2100 v0.4: PS/NS, PN e NS no PLC (substitui a v1.11 / DB v0.3, que nao foram aplicadas)

**Estado: PREPARADO, NADA APLICADO.** Muda PLC e Node-RED juntos: só com backup (TIA e Node-RED exportado) e **OK explícito do Reginaldo**.

## O que muda
1. **Todas as String[20] viram String[40]**: `serie` e os 18 campos de equipamento (fabricante/modelo/serie de Motor, Alternador, Controlador, Retificador, RAT, Bateria). Strings maiores **deslocam os offsets** de tudo que vem depois (`serie` continua em S2, mas `versao` vai de S24 para S44 etc.). O DB passa de 812 para **1310 bytes**.
2. Três campos novos **no fim do DB**:

| Campo | Tipo | Endereço (S7) | Conteúdo |
|---|---|---|---|
| `psns` | String[32] | `DB2100,S1192.32` | texto da plaqueta (ex.: `M9SGD40060019SDSWA00903`) |
| `pn`   | String[40] | `DB2100,S1226.40` | PN sem o M inicial (`9SGD40060019`) |
| `ns`   | String[40] | `DB2100,S1268.40` | NS sem o S (`DSWA00903`) |

**ATENCAO: como os offsets mudam, o DB2100 v0.4 e o fluxo v1.12 SO funcionam juntos.** Fluxo v1.10 com DB v0.4 (ou o contrario) le/escreve no lugar errado. Qualquer outro leitor do DB2100 por offset (HMI, outro fluxo) tambem precisa ser revisto.

Arquivos: `plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.4.db`, `nodered/flows/bt2/registro-ensaio-db2100-api-v1.12.json`. Gerados por `nodered/gerador/gerar_registro_ensaio_v1.12_v0.2.py` (não sobrescreve nada; a v0.2 e a v1.10 continuam como estão).

## Fluxo v1.12
- Cliente manda `psns`, `pn` e `nsTexto` em `campos` (o `ns` objeto da v1.10 = metadados da origem continua igual).
- Validador sanea (ASCII, maiúsculas, sem espaço e `*`, Ø→0, corta no tamanho do campo). Cliente antigo sem os campos grava vazio.
- Grava junto do preenchimento, **antes** de `preenchValido` subir; confere na leitura de volta; limpar zera; `GET snap` devolve `preenchimento.psns/pn/ns`.
- Resposta do snap: `flow: registro-ensaio-v1.5`.
- Cliente novo (medidor 1.10.254) funciona com a v1.10 (ignora os campos) e com a v1.12.

## Ordem de aplicação (só com OK)
1. Backup: TIA (projeto) e Node-RED (exportar fluxos).
2. PLC 1515: atualizar o DB2100 para a v0.4 (DB não otimizado; **o layout muda**: confirme que nada mais lê o DB2100 por offset).
3. Node-RED: importar `registro-ensaio-db2100-api-v1.12.json` **com a aba v1.10 desativada** (mesmas URLs). Logo depois do passo 2.
4. Teste de bancada (carga DESACOPLADA): preencher o registro, conferir no TIA os 3 campos e o `GET /api/ensaio/snap`. Limpar e conferir vazio.
5. Reverter: reativar a aba v1.10 e restaurar o DB2100 v0.2 do backup.

## Provado × não provado
- Provado (Node-RED real + PLC simulado): `tests/integracao/f7d_registro_psns_v1.12.test.js` (7/7: novos offsets, gravação, saneamento, 40 caracteres em série e equipamentos, cliente antigo, metadados v1.10 intactos, limpar). f7 e f7b (v1.9/v1.10) seguem passando.
- Não provado: DB2100 v0.4 compilado no TIA e carregado no 1515; fluxo no PC BT2.
- Depois desta etapa: criação do banco de dados (SQL Server) — fora do caminho de comando, gravação assíncrona, credenciais só em variável do PM2.
