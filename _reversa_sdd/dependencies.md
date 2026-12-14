# Dependências — bt-gerador

> Scout, 2026-12-14. Fonte: `package.json` encontrados e CI.

## Gerenciador 🟢
npm, **sem** `package.json` na raiz; um por suíte de testes. `package-lock.json` existe em `tests/propriedades` e `tests/mutacao` 🟢.

| Pacote | Versão | Onde | Uso |
|---|---|---|---|
| fast-check | 3.23.2 | tests/propriedades | Testes de propriedades dos módulos puros do medidor |
| @stryker-mutator/core | 8.7.1 | tests/mutacao | Teste de mutação |
| (nós S7 de teste locais) | 0.1.0 | tests/integracao/nos_s7_teste | Imitam `s7 endpoint/in/out` sobre PLC simulado em memória |

## Runtime 🟢/🟡
- Node.js 20 (CI). 🟢
- Node-RED + nós S7 + Modbus TCP no PC BT2 de produção — versões 🔴 LACUNA (fora do repositório).
- Python 3 para geradores (versão 🔴 não declarada; sem `requirements.txt`).
- TIA Portal / SCL, S7-1515, 1200, ET200, DSE (Modbus) — externos ao repositório.
- Playwright usado nos testes e2e 🟡 (confirmar no Arqueólogo).
