# Fluxograma — plc-bancos-cargas (FB100 por ciclo)

```mermaid
flowchart TD
  A[Início do ciclo OB1 → fc_chamadasBancos_BT2] --> B[FB101/103: comunicação ET200]
  B --> C[FB100/102 setup]
  C --> D{Gerador desligou?}
  D -- sim --> E[BaseOK=FALSE, BaseKW=0]
  D -- não --> F{Operando e nenhuma SB ligada?}
  E --> F
  F -- sim --> G[BaseKW = 1ª leitura ou 0,8·BaseKW+0,2·kW]
  F -- não --> H
  G --> H{ChaveSel mudou?}
  H -- sim --> I[Zera CbLigar; liga nova se Habilitada]
  H -- não --> J
  I --> J{EnsaioAtivo?}
  J -- sim --> K[Zera CbLigar]
  J -- não --> L
  K --> L[Zera CbLigar de chave desabilitada ou reserva]
  L --> M{Borda ComandoSalvar, chave válida, BaseOK?}
  M -- não --> R
  M -- sim --> N{TensaoSel 1..3?}
  N -- não --> O[SalvarRecusado=TRUE]
  N -- sim --> P[kwReal=kW-Base; R=V²/kW·1000 se kwReal>0,05]
  P --> Q[SetupOk, data RD_SYS_T]
  O --> R
  Q --> R[Espelha linha da tensão ativa nos arrays 1D]
```
