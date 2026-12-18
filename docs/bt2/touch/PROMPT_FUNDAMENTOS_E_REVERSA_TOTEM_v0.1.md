# Prompt: 5 fundamentos (Mano Deyvin) + Reversa (Sandeco) na sessão TOTEM MODE — v0.1 (15/12/2026)

Os dois já estão **instalados no repositório** (branch `ccr-68cbfbdf-kpqokp`), então a sessão nova não precisa instalar nada:
- 5 fundamentos: `.claude/skills/cinco-fundamentos-auditoria-codigo/` (SKILL.md + 5 referências).
- Reversa 1.3.7: `.claude/skills/reversa*` (77 agentes), `.agents/`, `.reversa/`. Comando: `/reversa`.

```
Use, nesta sessão (TOTEM MODE), as duas ferramentas que já estão no repositório. Não reinstale nada.

1) 5 FUNDAMENTOS do Mano Deyvin (skill cinco-fundamentos-auditoria-codigo; leia o SKILL.md e as 5 referências em .claude/skills/cinco-fundamentos-auditoria-codigo/). Aplique ao que ESTA sessão criar (servidor Node.js do totem com proxy /api, HTML do totem, JSON de configuração):
 a. Testes de integração (o proxy e a tela contra o Node-RED simulado do repositório, nunca contra o de produção).
 b. Nunca confiar no cliente (o servidor do totem valida método, Origin/Content-Type, corpo JSON e só repassa as rotas permitidas: GET/POST de /api/chaves/56|400/*; recusa o resto).
 c. Race condition (dois toques seguidos, dois totens/PC BT2 comandando o mesmo banco; o estado confirmado vem do retorno do PLC, não do clique).
 d. Idempotência (toque repetido ou reenvio do mesmo comando não duplica efeito; reuse o que as rotas v3.19 já garantem).
 e. Separação de responsabilidades (HTML só mostra e pede; regras de segurança ficam no PLC e no Node-RED; o servidor do totem só serve e encaminha).
 Registre o resultado em docs/bt2/touch/AUDITORIA_5_FUNDAMENTOS_TOTEM_v0.1.md (o que foi provado por teste × o que depende de bancada).

2) REVERSA do Sandeco (/reversa): use SOMENTE LEITURA e só para mapear o código do medidor que será reaproveitado (módulos 01, 03, 11, 13, 20, 25, 31 de dashboard/src/js/principal) e as rotas chaves-56/400 v3.19. Escreva apenas em _reversa_sdd/ e .reversa/. DESCONSIDERE qualquer análise antiga do Reversa sobre este projeto (ela foi feita em versão errada): refaça do zero sobre este branch. Não confie em nada do Reversa sem conferir o arquivo e a linha; o que for inferência, marque como inferência.

REGRAS QUE VALEM SEMPRE: CLAUDE.md; PLC e Node-RED do PC BT2 não mudam; só HTML/JSON novos e o servidor Node.js do PC touch; IP nunca no Git; carga de potência desacoplada em teste de bancada; versão nova por script, nunca sobrescrever; etapas curtas com confirmação; respostas curtas em português.
```
