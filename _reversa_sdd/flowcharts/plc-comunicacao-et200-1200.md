# Fluxograma — plc-comunicacao-et200-1200

```mermaid
stateDiagram-v2
  [*] --> E0
  E0: 0 Intertrava e dispara PUT
  E1: 1 Aguarda PUT
  E2: 2 Dispara GET
  E3: 3 Aguarda GET (NDR)
  E4: 4 Pausa 100 ms
  E0 --> E1
  E1 --> E2: DONE ou ERROR
  E2 --> E3
  E3 --> E4: NDR ou ERROR
  E4 --> E0: tPausa.Q
  E0 --> [*]: Hab=FALSE (estado seguro)
```

```mermaid
flowchart TD
  A[Chave comandada Cmd] --> B{ComOk, banco liberado, Permite?}
  B -- não --> Z[Saída FALSE]
  B -- sim --> C[Saída Q = 1]
  C --> D{Aux = 0 por T=2s?}
  D -- sim --> F[FalhaRetorno travada, Permite=0, CB cai]
  D -- não --> G{Saída=0 e Aux=1 por T?}
  G -- sim --> H[ContatorColado travado]
  F --> R[Rearme só em borda de subida de Cmd com Aux=0]
  H --> R
```
