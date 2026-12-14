# C4 — Componentes (nível 3)

## Node-RED: chaves-<banco>-api
```mermaid
flowchart LR
  HTTPin[http in 11 rotas] --> D3[guarda D3 Origin+JSON]
  D3 --> V[valida rota]
  V --> Q[fila serial + prioridade]
  Q --> Cap[capacidade C2 - registrar/recusar]
  Cap --> W[monta escritas por variável]
  W --> S7o[s7 out DB3000]
  S7o --> Cf[confere leitura x escrita]
  S7i[s7 in 200 ms] --> Cache[(cache flow chv_live)]
  Cache --> GET[GET chaves]
  Cf --> R[responde + libera fila / 504 quarentena]
  Vig[vigia HTML sumiu 30 s] --> Q
  Rea[reafirma segurança 1 s] --> Q
```
## PLC 1515
```mermaid
flowchart LR
  OB1 --> FCc[fc_chamadasBancos_BT2]
  FCc --> F101[FB101/103 comunicação ET200]
  FCc --> F100[FB100/102 setup chaves]
  F100 --> DBb[(db3000 chaves + db3002 setup por tensão)]
  F101 --> DBb
  DB52[(db52/2000 DSE)] --> F100
```
## Medidor HTML (módulos principais)
`20_servidor_e_url` (modos real/demo) · `21_ensaio_api_cliente` · `31_chaves_e_bancos_painel` · `33_patamar_guiado` + `fbs_virtuais` (FB mãe) · `01_rodizio_chaves` (puro) · `36_ocorrencias_e_alarmes` · `37_registro_do_ensaio` · `09_central_registros` · `40_robo_operador_secreto`.
