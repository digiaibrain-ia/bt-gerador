# Permissões e papéis

🟡 Não há RBAC/login no código lido. O controle é por **ambiente e origem**, não por usuário.

| Mecanismo | Efeito | Conf. |
|---|---|---|
| Guarda D3 | POST/PUT/PATCH/DELETE só da mesma origem ou `BT2_ORIGENS_OK`, em JSON; senão 403 | 🟢 |
| Confirmação explícita | `salvar`, `etapa`, `limpar` exigem `confirmado:true` | 🟢 |
| Modos do medidor | `operador` (simplificado), `discreto`, `dev`, robô secreto | 🟡 |
| Credenciais | só variável de ambiente/PM2 (`PLC_IP`, `BT2_ORIGENS_OK`…); nunca no Git | 🟢 |
| `adminAuth`/HTTPS do Node-RED | 🔴 não verificado (fora do repositório) |
| Papéis humanos (CLAUDE.md) | Reginaldo = único que dá OK para mudar produção/PLC/Node-RED; "Gemini" encerrado | 🟢 |
| Ator no RNC | `actor` livre (texto, `maxNome` 60), sem autenticação | 🟡 |
