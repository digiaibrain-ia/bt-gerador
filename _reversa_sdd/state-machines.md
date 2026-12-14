# Máquinas de estado

## 1. RNC (`rnc_core_v1.2`) 🟢
```mermaid
stateDiagram-v2
  [*] --> ABERTA: abrir (idempotency_key)
  ABERTA --> EM_REPARO: iniciar reparo (ação + responsável)
  EM_REPARO --> AGUARDANDO_RETESTE: concluir reparo
  AGUARDANDO_RETESTE --> LIBERADO: reteste APROVADO
  AGUARDANDO_RETESTE --> EM_REPARO: reteste REPROVADO
  LIBERADO --> [*]
```
Regras: `rev` velha recusada; não pula estado; ABERTA já bloqueia expedição; série liberada só com todas as RNCs LIBERADO.

## 2. Comunicação 1515↔banco (FB101) 🟢
Estados `0 PUT → 1 aguarda → 2 GET → 3 aguarda NDR → 4 pausa 100 ms` (ver `flowcharts/plc-comunicacao-et200-1200.md`). Saída: `ComOk` = `Hab ∧ jaLeu ∧ ¬tVida.Q`.

## 3. Supervisão da chave (`fb_supervisaoChaves16`) 🟢
```mermaid
stateDiagram-v2
  [*] --> Normal
  Normal --> FalhaRetorno: Q=1 e Aux=0 por T (2 s)
  Normal --> ContatorColado: Q=0 e Aux=1 por T
  FalhaRetorno --> Normal: borda de subida de Cmd com Aux=0
  ContatorColado --> Normal: Aux=0 e novo comando
```
Reiniciar a CPU zera as falhas (NON_RETAIN). 🟡 a transição de saída de ContatorColado é inferida do texto "rearme só por novo comando".

## 4. Seletor de leitura DSE → DB2000 🟢
`DESLIGADO (0)` ⇄ `AUTOMÁTICO (1, 2 s)`; `LER AGORA (2)` não muda o automático. Começa DESLIGADO.

## 5. Fila de escrita do Node-RED 🟢
`livre → ocupada → (conferência) → livre`; trava > 10 s é liberada; prioridade para desligar/ZERAR; cancelados respondem. Quarentena por variável 10 s.

## 6. Banco/Chave no Setup 🟡
`ChaveSel = 0` (nenhuma) → seleciona (exige banco ligado e chave habilitada) → salvar (exige `TensaoSel` 1..3) → desmarcar. "Setup em andamento" bloqueia ligar outras chaves.

## 7. FB mãe do Patamar (medidor) 🟡
Armar → degraus (com pausas) → FALHA se DSE sem resposta → rearme explícito (DEC-010). Detalhes em `dashboard/modulos-fonte/fbs_virtuais_v0.14.js` (🔴 não lido a fundo).
