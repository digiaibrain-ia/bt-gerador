# Lacunas (🔴/🟡 relevantes) por severidade

## Crítico
- G1 Tag de "ensaio ativo" inexistente → trava do FB100/102 inativa. (Conhecido.)
- G2 (CORRIGIDO) Os cabeçalhos dos SCL/DBs dizem 'não compilado/não testado', mas o Reginaldo confirmou que todos os blocos já foram compilados e testados no PLC. A lacuna real é de **documentação**: cabeçalhos e registro da prova estão desatualizados.
- G3 FC4 do ET200 e OB1/FC100/DB52/DB20 fora do repositório; a proteção do BC56/BC400 no ET200 depende deles.

## Moderado
- G4 PRM-001 diz que no ET200 o retorno é a própria saída (provisório) enquanto `fb_supervisaoChaves16` (rascunho v0.1) supõe contato auxiliar real: confirmar qual está ativo hoje (ver ACHADOS A13).
- G5 Paridade das regras PLC×Node-RED×HTML sem teste dedicado conhecido.
- G6 Versão de Node-RED, nós S7 e Python em produção fora do Git.
- G7 Qual fluxo de registro (DB53 v1.4 ou DB2100 v1.10) está ativo; ambos expõem as mesmas rotas.
- G8 Servidor RNC: `actor` sem autenticação; regex do serial assumida.

## Cosmético
- G9 `VERSION : 0.1` com título v0.2 no `fc_chamadasBancos_BT2`; comentários do FB100 com DB154/DB162.
- G10 Manifesto do PLC desatualizado em relação aos arquivos vigentes.
- G11 `rTeoricoOhm` ainda exposto (0,0).

## Atualização (14/12/2026)
- G12 Numeração já atualizada no PLC (Reginaldo); pendente só a documentação: nomes antigos no SCL (`db52_...`, DB154/DB162), MANIFESTO e roteiros de implantação; pendências 12–14 da planilha v7.3 a revalidar.
