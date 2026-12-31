# Prompt para a sessao do Reversa (copiar e colar) - v0.1 - 14/12/2026

```
Contexto: sua analise foi revisada em docs/bt2/auditoria/REVISAO_REVERSA_v0.1.md (branch ccr-68cbfbdf-kpqokp). Leia esse arquivo e o CLAUDE.md antes.
Fatos do Reginaldo (14/12/2026): blocos compilados e testados no PLC; numeracao dos DBs ja atualizada (mapa: docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx).
Regras: SOMENTE LEITURA. Escreva apenas dentro de _reversa_sdd/. Nao altere PLC, Node-RED, DSE, pacote nem CLAUDE.md. Sem IP, senha ou token. Responda em portugues, curto.

Antes de tudo: puxe o branch ccr-68cbfbdf-kpqokp (o seu estava defasado: fluxos v3.21, BC550/595 v1.19, registro DB2100 v1.10, medidor 1.10.263, pacote v1.83; o 1200 e o DEV foram removidos).

Tarefas (cada afirmacao com arquivo:linha; marque a confianca; o que for inferencia diga que e inferencia):
1. Refaca a equivalencia dos 4 fluxos de chaves sobre as versoes ATUAIS (chaves-56/400 v3.21, chaves-550/595 v1.19) e liste toda diferenca de regra (nao so prefixo/DB/numero de chaves). Em especial: BC550/595 ainda trazem C1/C2 (capacidade) e BC56/400 nao.
2. Rastreie TODOS os escritores de CbLigar (db3000/db3100/db3200/db3300 .cb.ligar): FB100, FB101, FB105/106, FB108, Node-RED, HTML. Mostre se algum caminho pode ligar chave sem passar por habilitada/seletora/vida. Isto e leitura de codigo, sem executar nada.
3. Para o EnsaioAtivo do FB100 v0.4: liste quem hoje sabe que ha "ensaio em curso" (HTML? Node-RED? PLC?) e proponha, so como opcoes, onde um bit "ensaio em curso" poderia nascer sem zerar CbLigar do ensaio. Nao escolha por mim.
4. Leia o que voce nao leu: catalogo/, plc/bt2/variaveis/, plc/bt2/entrega_et200_v0.7, plc/bt2/patamar_plc_v0.4, plc/bt2/tempo_etapas_v0.7 e os 41 modulos dashboard/src/js/principal. Para cada pasta: o que faz, o que contradiz a documentacao, o que nao tem teste.
5. Regras R-01..R-22 do seu domain.md: reescreva cada uma com "vale hoje?" (sim/nao/inerte) e a prova. Marque R-03/R-04 (inertes no ET200: retorno = propria saida) e R-10/R-11 (quarentena e capacidade mudaram na v3.19+/v3.21).
6. Liste textos do repositorio que contradizem os fatos acima que eu nao achei (cabecalhos, LEIA-MEs, roteiros, skills em .claude/skills). Nao corrija; so liste com arquivo:linha.
7. Aponte o que voce NAO consegue provar so lendo o repositorio e que depende de TIA/bancada/TI.

Entregue em _reversa_sdd/REVISAO_2_RESPOSTA.md: tabela curta por tarefa + "o que mudou na sua analise anterior". Nao inclua mais de 150 linhas.
```
