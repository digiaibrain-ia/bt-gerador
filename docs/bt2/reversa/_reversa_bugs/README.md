# Registro de Bugs (Reversa Bugs)

> Gerado em 2026-12-01 a partir do modelo do Reversa. Este arquivo é o contrato do registro de bugs deste projeto.
> Source of truth: cada `<contexto>/bugs/<ID>/bug.md`. Tudo em `generated/` é projeção regenerável.

## Configuração do projeto

```yaml
closure_policy: local-software   # ASSUMIDA nesta primeira varredura (banco de testes de bancada); confirmar com o Reginaldo
control_mode: gated
```

- `local-software`: resolvido quando os testes de regressão passam e há veredito de spec. Como o projeto tem uma etapa de bancada real, o Reginaldo pode preferir `production-service` (janela de observação). A confirmar.
- Regras do projeto que valem acima do framework (CLAUDE.md): nada em PC, PLC ou Node-RED de produção sem backup e OK explícito; mudança vai para versão nova; teste que falha vira `todo` com ID e gravidade.

## Estrutura

Contexto atual: `patamar-chaves/` (entrada do Patamar, comando das chaves, lote, FB mãe). Pastas `bugs/` e `generated/` nascem quando houver bug registrado.
