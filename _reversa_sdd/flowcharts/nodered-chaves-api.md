# Fluxograma — nodered-chaves-api (escrita)

```mermaid
flowchart TD
  A[POST HTML] --> B{Valida rota}
  B -- inválido --> X[400/409/503]
  B -- ok --> C{Fila ocupada?}
  C -- sim --> D{Desligar banco ou ZERAR?}
  D -- sim --> E[Fura a fila e cancela dependentes]
  D -- não --> F[Entra no fim da fila]
  C -- não --> G[Escreve variáveis no DB]
  E --> G
  G --> H[Espera 450 ms e lê de volta]
  H --> I{Bateu?}
  I -- sim --> J[200 e libera fila]
  I -- não --> K{Dentro da janela 2 s?}
  K -- sim --> H
  K -- não --> L[504 incerto + quarentena 10 s]
  L --> M[Reafirma comando de segurança a cada 1 s]
```
