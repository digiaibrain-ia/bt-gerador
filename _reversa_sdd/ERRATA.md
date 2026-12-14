# ERRATA — leia antes de usar o `_reversa_sdd/`

**Fonte da correção:** Reginaldo, 14/12/2026 — *"Todos os blocos já foram compilados e testados no PLC."* e *"A numeração já está atualizada; há uma planilha na documentação."*

## O que estava errado nas primeiras versões
| Afirmação do Reversa | Estado correto |
|---|---|
| Blocos SCL/DB "não compilados no TIA / não testados" (risco de execução) | **Compilados e testados no PLC.** O texto "NÃO compilado / RASCUNHO" nos cabeçalhos e em PRM/ANALISE está **desatualizado** |
| "O PLC real ainda usa DB150/DB52" | **Errado.** A numeração já está atualizada no PLC (Reginaldo, 14/12/2026). Mapa: `docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.x.xlsx`. O repositório não registra a execução (data/blocos); manifesto de 02/11 e roteiros ainda a tratam como futura |
| "Migração é o momento crítico; só com bancada" (avaliação em chat) | Baseada nas duas afirmações acima; **inválida** como conclusão |
| Tarefas "compilar/validar FB no TIA" | Substituídas por "atualizar cabeçalho e registrar a prova" |

## Por que o erro aconteceu (causa raiz)
O Reversa leu os **comentários dos arquivos** e documentos antigos (02/11 a 21/11/2026) como se fossem o estado de hoje. O repositório **não guarda o registro da compilação e dos testes no PLC**, então a documentação contradiz a realidade.

## O que ainda vale
Lógica dos blocos, regras de domínio, API Node-RED, DEC/PRM e achados A1, A3–A11, A13–A15 (ver `ACHADOS_PARA_SESSAO_PRINCIPAL.md`, já ajustado). Qualquer item com "🟡" sobre execução deve ser lido como "provado no PLC por confirmação do Reginaldo, sem registro versionado".

## Ação recomendada (para a sessão principal, por versão nova e com OK do Reginaldo)
Corrigir na origem os textos desatualizados (cabeçalhos SCL/DB, nomes antigos no SCL, MANIFESTO, ANALISE_CONCLUSAO, IMPLANTACAO_ROTEIRO, PRM-001, pendências 12–14 da planilha v7.3 etc.) e registrar a prova da compilação/teste (data, versão do TIA, blocos, resultado).

## Revisão 2 (14/12/2026)
A primeira análise foi feita na branch errada (versões antigas). A releitura sobre `ccr-68cbfbdf-kpqokp` (commit `b7fca32`) está em `REVISAO_2_RESPOSTA.md`: **onde ela contradiz este `_reversa_sdd/`, vale a REVISAO_2**. Pontos principais: capacidade (R-11) não existe mais nos 4 fluxos; R-03/R-04 inertes no ET200; A9 superado; versões vigentes são v3.21 / v1.19; 41 módulos JS (não 50); não existe bit de "ensaio em curso".
