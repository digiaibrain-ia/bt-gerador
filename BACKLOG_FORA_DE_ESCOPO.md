# Backlog fora de escopo (regra 5)

Achados que **não** são corrigidos durante a Fase 1. Ficam aqui para tratarmos depois, em passo próprio e com "OK".
Achados que os testes da Fase 1 revelaram aparecem como testes **pendentes** (`todo`) com o ID; o comportamento esperado continua escrito no teste.

## Achados da Fase 1 (testes pendentes)

| ID | Gravidade | Onde | O que acontece | O que deveria acontecer | Teste |
|---|---|---|---|---|---|
| F4-2 | **Alta** | `POST /api/chaves/{56,400,550,595}/tensao`, fluxo `chaves-*` | Com o PLC sem resposta, a rota responde **erro 500** ("leitura de volta nao conferiu"), mas o chaveamento **já foi gravado** no PLC. A conferência lê o cache parado, não o PLC. O operador vê erro e o estado mudou. | Se a resposta é erro, o PLC não pode ter mudado. Conferir no PLC, não no cache. | `f4_setup_tensao.test.js` (ACHADO F4-2) |
| F4-1 | Média | mesma rota | A validação aceita dado de até **5 s** de idade (DB3002), enquanto o `GET` já recusa com **2,5 s**. Entre 2,5 e 5 s o POST tenta escrever sem PLC. | Recusar com 503 antes de escrever, com a mesma regra de idade do `GET`. | `f4_setup_tensao.test.js` (ACHADO F4-1) |
| F2-1 | Baixa | `http in` de todas as rotas de chaves | JSON malformado no corpo volta como **500** ("Internal Server Error"): erro do cliente tratado como erro do servidor. | 400. | `f2_comando_chaves.test.js` (ACHADO F2-1) |

## Achados do F11 (para a Fase 2)

| ID | Gravidade | Onde | Observação |
|---|---|---|---|
| F2-3 | ~~Média~~ **resolvido no Portão 1 (medidor 1.10.167)** | `medidor_gerador_v1.10.166.html` (antes) | O HTML traz **fixo o endereco real do DSE** (`[IP_PC_BT2]:1880`) e tenta falar com ele a cada consulta. Durante o teste o navegador foi bloqueado (a trava funcionou), mas o cliente conhece um endereco de producao. Tema da Fase 2 (nunca confiar no cliente). |

## Outros achados (anotados, sem teste ainda)

| ID | Gravidade | Onde | Observação |
|---|---|---|---|
| D-1 | Baixa | cabeçalho do fluxo `chv56_wd_html` (vigia "HTML sumiu") | O texto diz que o vigia só zera `CbLigar`. O código também desliga o banco (`LigarBanco`, v2.4). Corrigir o texto (documentação), não o código. |
| D-2 | Baixa | `WD_HTML_S` (tempo do vigia) | O limite é lido da **variável da aba** (Propriedades da aba). Conferir no PC BT2 que a aba tem o valor certo (padrão 30 s). |
| D-3 | Média | `s7 in` de todos os fluxos | O teste roda com o **Node-RED 5.0.9**. A versão do PC BT2 não foi confirmada; comportamento pode diferir. |

## Fase 2 - Portao 3 (D3): limites registrados

| ID | Gravidade | Onde | Observacao |
|---|---|---|---|
| D-4 | Media | rotas de escrita (D3) | A guarda de Origin/Content-Type **nao e login**. Continua dependendo da TI: `adminAuth` no `settings.js` e rede. Confirmar no PC. |
| D-5 | Baixa | rotas de escrita (D3) | DNS rebinding passa na comparacao Origin = Host. Mitigacao de rede/nome (TI). |
| D-6 | Baixa | uso do medidor como arquivo local | `Origin: null` e barrado; abrir pelo endereco do servidor. `BT2_ORIGENS_OK=null` existe mas libera paginas isoladas de qualquer site (nao recomendado). |
| D-7 | Baixa | `dev-logs` e simulador | Rotas de log/simulador estao sob a mesma guarda; o simulador continua so para bancada (D4). |

## Fase 3 - observacoes do Portao 1 (a CONFIRMAR no Portao 2; nada foi corrigido)

| ID | Observacao (explorando o BC56 v3.2 com a instrumentacao) | Estado |
|---|---|---|
| P3-o1 (confirmado como P3-A4) | Com latencia de escrita de **700 ms** (> espera de 450 ms do fluxo), os 6 comandos `habilitar` simultaneos responderam **500** (leitura de volta nao conferiu) enquanto o PLC simulado aplicou as escritas (5 de 6 ja aplicadas quando a resposta saiu, a 6a ainda em voo). Sinal de resposta **antes** da escrita terminar / falso erro que levaria o cliente a repetir. Relaciona-se a R2, R6 e ao F4-2. | hipotese; caracterizar no Portao 2 |
| P3-o2 | Com 6 comandos simultaneos e escrita serial, a fila atendeu **um por vez** (sem sobreposicao), com ~570 ms por comando (a ultima resposta a ~3,5 s). | informativo (I1 ok neste cenario) |

## Fase 3 - Portao 2: achados CONFIRMADOS (testes `todo` em `tests/integracao/concorrencia/c2_caracterizacao.test.js`; nada corrigido)

| ID | Gravidade | Hipotese | Onde | O que acontece (reproduzido) | O que deveria acontecer |
|---|---|---|---|---|---|
| ~~P3-A1~~ **corrigido na Etapa 4a** | **Alta** | R5/R1 | `chaves-*`, `fila` (prioridade do "Desligar banco") | "Ligar banco" aceito antes e "Desligar banco" depois: o desligar **fura a fila** (`unshift`) e o ligar mais antigo executa **depois**. As 3 respostas sao 200 e o banco termina **LIGADO**. | O ultimo comando aceito prevalece (banco desligado). |
| ~~P3-A2~~ **corrigido na Etapa 4a** | Media | R1 | `chaves-*`, `valida selecionar` fora da fila | `selecionar` e validado com a chave habilitada; um `habilitar:false` que ja estava na frente executa antes. Termina `ChaveSel=3` com `Habilitada3=false`. | Revalidar ao sair da fila ou recusar. |
| ~~P3-A3~~ **corrigido na Etapa 4a** | **Alta*** | R1+R5 | `chaves-*`, `valida ligar` + prioridade | `ligar chave` validado com banco ligado executa **depois** do "Desligar banco" prioritario: `CbLigar2=TRUE` com `LigarBanco=FALSE`. *Gravidade a confirmar com o FB101 no PLC (ele pode zerar). | Revalidar ao sair da fila. |
| ~~P3-A4~~ **corrigido na Etapa 4b** | Media | R2/R6 | `chaves-*`, espera de 450 ms + `confere` | Escrita mais lenta que 450 ms: resposta **500** ("leitura de volta nao conferiu") e a escrita e **aplicada depois** (9 s no teste). Falso erro: o cliente repete ou desiste. Ja tinha sido visto como P3-o1; relaciona-se ao F4-2 (mesmo padrao na rota `tensao`). | Resposta coerente com o estado final (ou "estado desconhecido, releia"). |
| ~~P3-A5~~ **corrigido na Etapa 4b** | **Alta (condicional ao driver)** | R2/R5, modo concorrente | `chaves-*` + driver S7 | So se o driver real aplicar escritas **concorrentes**: escrita antiga atrasada ultrapassa a nova e `CbLigar1` termina TRUE depois de `ligar:false` responder 200. No modo serial (suposicao) nao ocorre. | Confirmar o comportamento do driver S7 no PC; se concorrente, versionar/descartar escrita antiga. |
| ~~P3-B1~~ **corrigido na Etapa 4c** | Media | R7 | `registro-ensaio-db2100-api`, rota `preenchimento` | `preenchValido=TRUE` e gravado **primeiro**. Com queda do PLC apos 2 escritas ele fica TRUE, a serie gravada e o resto vazio (snapshot parcial "valido"). A `etapa` esta correta (bit Salva por ultimo). | Gravar `preenchValido` **por ultimo** (correcao possivel so no fluxo). Atomicidade total pode exigir mudanca de layout do DB2100: **limite de arquitetura (decisao do Gemini): so registrar**. |
| ~~P3-C1~~ **corrigido na Etapa 4c** | Baixa | R8 | `dev-logs-api` | Dedup por "maior n ja aceito": se o lote 4-6 chega antes do lote 1-3 (dois POSTs em voo), os eventos 1-3 sao **descartados em silencio** como duplicados. | Dedup por conjunto de n (ou aceitar fora de ordem). |
| ~~P3-C2~~ **corrigido na Etapa 4c** | Baixa | R8 | `dev-logs-api`, `GET /api/dev/logs` | Cursor `desde` **a frente** do ultimo seq (ex.: apos reinicio do Node-RED) devolve lista vazia sem sinal; so o campo `boot` permite perceber. | Sinalizar (`cursorAdiante`/`reiniciado`). |

**Etapa 4a (Fase 3):** P3-A1, A2 e A3 corrigidos nas versoes `chaves-56/400 v3.3` e `chaves-550/595 v1.4` (expurgo na fila + revalidacao na saida; testes `concorrencia/c3_etapa4a.test.js` nos 4 bancos; os mesmos testes **falham** nas versoes anteriores). Falta no PC: confirmar no TIA que o FB101 zera CbLigar com banco desligado (A3) e a importacao pela TI. O ramo `LEITURA_VELHA` (cache do PLC com mais de 2,5 s na saida da fila) so tem verificacao estatica; nao reproduzi de forma deterministica.

**Etapa 4b (Fase 3):** P3-A4 e P3-A5 corrigidos em `chaves-56/400 v3.4` e `chaves-550/595 v1.5` (gerador `gerar_fluxos_portao4b_v0.1.py`; testes `concorrencia/c4_etapa4b.test.js` nos 4 bancos; falham nas versoes anteriores). Variaveis da aba novas: `CONF_JANELA_MS` (2000) e `QUARENTENA_MS` (10000). **Limites desta etapa (a validar no PC):** (a) a reafirmacao limita o tempo com a chave indevidamente ligada (~1 a 3 s no teste), nao o elimina: uma escrita tardia ja enviada nao pode ser recolhida; (b) o `s7 in` de teste so emite por ciclo e ignora o gatilho de leitura: no PC o "retenta" forca uma leitura imediata, caminho nao exercitado pelo simulador (a avaliacao ocorre pela leitura ciclica); (c) quarentena e reafirmacao ficam so em memoria (somem no reinicio do Node-RED, como a fila); (d) `SALVAR` nao usa a janela (SetupOk e decisao do PLC) e a rota `tensao` nao foi tocada (F4-1/F4-2); (e) erro EXPLICITO de escrita agora responde 500 definitivo pelo `catch` (os pedidos de escrita passaram a carregar o `_reqId`), sem quarentena.

**Etapa 4c (Fase 3):** P3-B1, P3-C1 e P3-C2 corrigidos em `registro-ensaio v1.8` e `dev-logs v1.3` (gerador `gerar_fluxos_portao4c_v0.1.py`; testes `concorrencia/c5_etapa4c.test.js` e `c2`; falham nas versoes anteriores). **Limites:** (a) P3-B1: os dados em si continuam nao atomicos; o contrato e "so ler o snapshot quando `preenchValido=TRUE`" e **precisa ser confirmado no TIA** nos consumidores do DB2100 (atomicidade total exigiria mudar o layout: limite de arquitetura registrado, nao tocado); o preenchimento leva ~3 s; (b) P3-C1: a janela de dedup e de 500 `n` por sessao (n mais de 500 atras do maior e tratado como duplicado); eventos de lote antigo ganham `seq` maior (ordem de chegada; `n` e `t` corretos); (c) P3-C2: o gerenciador de logs ainda nao usa os sinais `cursorAdiante`/`reiniciado` (so o servidor foi alterado; ajuste do gerenciador seria uma versao nova do HTML, fora desta etapa).

**Situacao ao fim da Etapa 4c:** todos os achados P3-A1..A5, B1, C1, C2 estao corrigidos nas versoes novas; continuam pendentes **apenas** F2-1, F4-1 e F4-2 (mantidos de proposito). Falta a Etapa 5 (estresse, roteiro de implantacao v0.5) e a validacao no PC.

Comportamentos **corretos** confirmados (testes verdes): fila FIFO para comandos comuns sob jitter nos dois modos de escrita; fila liberada depois de falso 500 e depois de timeout 503 de 8 s, sem resposta duplicada; comandos absolutos idempotentes (chaves e registro); `etapa` sem estado parcial; registro serializado com estado final do ultimo aceito; logs sem perda com 30 lotes concorrentes, reenvio deduplicado e `limpar` sem ressuscitar eventos.

**Caracterizado, nao e achado:** cliente que desiste (aborta) com o comando ja na fila: o comando **ainda executa** (R9).

**Nao reproduzivel de forma deterministica (R4):** o vigia "HTML sumiu" so gera o `ZERAR` com a fila livre; a unica janela e de um tick entre a checagem do vigia e a entrada na `fila`. Analise por leitura: o `ZERAR` tambem tem prioridade (`unshift`), mesma mecanica do P3-A1/A3. Nao ha teste.

**Observacao sobre a `TRAVA_MAX` de 10 s:** o vigia de 8 s libera a fila antes; a trava antiga so seria "roubada" se o vigia falhasse. Nao reproduzido (fora do alcance sem falha do proprio Node-RED).

## Fase 3 - Etapa 5 (estresse): achados novos, observacoes e LIMITES DE ARQUITETURA

| ID | Gravidade | Onde | O que acontece (reproduzido) | O que deveria acontecer |
|---|---|---|---|---|
| P3-E1 | Media | `chaves-*`, fila + vigia de 8 s | Com o PLC sem leitura, o 1o comando comum espera o vigia de 8 s (503) e o 2o fica parado ate a leitura voltar (12,1 s no teste) ou ao proprio vigia. O front desiste aos 10 s e o comando ainda executa depois (R9). Teste `todo` em `concorrencia/e5c_estresse_queda_registro.test.js`. | Falha rapida para os comandos da fila quando a leitura esta velha (os de seguranca tentam mesmo assim). |
| P3-E2 | Baixa/Media (cond.) | `registro-ensaio-db2100-api` | Sem janela de confirmacao (so as chaves tem): `limpar` (42 variaveis) com 80 ms por escrita responde 500 e termina depois. Teste `todo`. | Janela de confirmacao como a das chaves. |
| P3-E3 | Observacao | `chaves-595`, janela de 2 s | "Desligar banco" do BC595 escreve 33 variaveis; com ~80 ms por variavel passa de 2 s e responde 504. Depende do tempo real do driver S7. | Medir na bancada e ajustar `CONF_JANELA_MS` da aba. |
| P3-E4 | Observacao | `registro-ensaio v1.8` | Cada chamada leva ~4 s (preenchimento era ~2 s; minha estimativa de ~3 s estava baixa). O front serializa as gravacoes do ensaio (OK); 3 operacoes simultaneas de clientes diferentes chegam a ~12 s (v1.7: ~10 s). | Aceitavel com um cliente; reavaliar se houver dois operadores gravando. |

**Limites de arquitetura (nao resolvidos no Node-RED; dependem de PLC/TI):**
1. **Driver S7 real:** nao sabemos se aplica escritas em serie ou em paralelo, nem o tempo real de escrita (decide P3-A5, P3-E3). Validar na bancada com a TI.
2. **FB101 (TIA):** confirmar que `CbLigar` e zerado com o banco desligado (P3-A3). O intertravamento definitivo deve estar no PLC (cb/sb); o Node-RED so mitiga.
3. **Consumidores do DB2100 (TIA):** confirmar que leem o snapshot **somente** com `preenchValido=TRUE` (P3-B1). Atomicidade total dos dados exigiria mudar o layout do DB (nao feito).
4. **Reafirmacao** limita (nao elimina) o tempo de chave ligada por escrita tardia: uma escrita ja enviada nao pode ser recolhida.
5. **Fila, quarentena e reafirmacao so em memoria** (somem se o Node-RED reiniciar).
6. **PLC simulado:** nao reproduz driver, tempo real do 1515/ET200 nem o Node-RED do PC (versao nao confirmada: D-3).
7. **Guarda de origem nao e login** (D-4) e **DNS rebinding** (D-5): TI.
8. **Itens mantidos de proposito:** F2-1, F4-1, F4-2 e a rota `tensao` (mesmo padrao do P3-A4).
9. `rid`/Idempotency-Key (etapa 4d) **adiado** por decisao: 504 `incerto`, quarentena e reafirmacao cobrem as repeticoes.

## CONGELAMENTO (decisao apos a Etapa 5)
Codigo congelado no commit `51481df`. **P3-E1 e P3-E2 permanecem abertos de proposito** (testes `todo`) ate haver os numeros reais da bancada (checklist `docs/bt2/migracao/CHECKLIST_BANCADA_v0.1.md`, itens 2.4 e 6.1). Proximo passo: validacao de bancada com o roteiro v0.5; so depois reavaliar E1/E2, F2-1, F4-1, F4-2.

## Itens já listados antes (sem mudança nesta fase)

- **Tipo `Remote` em `VAR_INPUT`** nos FBs de comunicação (FB101/FB103): a confirmar no TIA.
- **`EnsaioAtivo` fixo em FALSE** nas chamadas: a tag real ainda não existe no PLC.
- **FB100 v0.4 e FB102 v0.2:** os arquivos existem, mas a decisão de subir ao PLC é sua.
- **Gerador `gerar_banco`:** ainda não gera o FB100 v0.4 nem o FB102 v0.2 (só os FBs do ET200 v0.2).
- **Robô do Operador secreto:** 8 falhas no popup Setup, porque ele não informa o chaveamento (220/380/440 V) antes de selecionar a chave.
- **Cópia do gráfico embutida no medidor:** ainda na v0.10 (a versão separada é a v0.11).
- **FC de chamadas dos bancos:** nomes de instância genéricos no comentário.

## Limites da Fase 1 (o que os testes NÃO provam)
- O PLC é uma **simulação em memória**, não o driver S7 real nem o tempo real do 1515 ou do ET200.
- O **F11** (front real contra o Node-RED local, com Playwright) **ainda não foi feito**: fica para depois dos F1–F10.
- Segurança da senha de testes e rotas sem login são da **Fase 2**, não entram aqui.

## Achados da bancada (06/11/2026) — lições do teste do Setup
- **BANC-1 · Ventilador do banco sem monitoramento** (gravidade alta, só decisão de projeto): no Setup, uma chave foi ligada com o ventilador desligado e não há sinal do ventilador. Levar à reunião: monitoramentos e intertravamentos (ventilador, temperatura, proteção) têm de ser previstos e tratados no PLC 1200 do banco de cargas, não na tela.
- **BANC-2 · Comando sem retorno (CB sem SB) reenergiza sozinho** (gravidade alta, proposta em análise): com o SB bloqueado, o CB ficou em 1; ao liberar o SB, a chave voltou sozinha (partida automática). Proposta do Reginaldo: perdeu o SB, derruba o CB, com tempo de verificação. Falha travada, que só rearma com novo clique. Detalhes na análise de 06/11. Depende de mudança no PLC (backup e OK) e no fluxo.
- **BANC-3 · Chave não aceita mais o clique depois do teste acima** (gravidade média, causa não confirmada): faltam a mensagem da tela, o JSON de `/api/chaves/56` (cb/sb/hab) e o log do momento do clique.
- **BANC-4 · Tabela de potência do HTML mostra duas potências diferentes na mesma linha** (gravidade baixa): o Reginaldo vai enviar o print da tela. Os valores da `TAB60` já conferem com a foto da tabela da empresa.

## Fase 4 / Portao A - estado dos achados nos fluxos (06/11/2026)
- **F4-1, F4-2, P3-E1: corrigidos** em `chaves-56-api-v3.5` e `chaves-400-api-v3.5` (gerador `nodered/gerador/gerar_fluxos_fase4a_v0.1.py`; testes `tests/integracao/fase4/a2_sbret.test.js`, que falham na v3.4). `chaves-550/595` continuam na v1.5 (entram com as Etapas 2 e 3).
- **F2-1: NAO corrigivel no fluxo.** O no `http in` do Node-RED responde 500 fixo a corpo JSON invalido (errorHandler do proprio no). So muda com `httpNodeMiddleware` no `settings.js`, que nao tocamos. Continua `todo`.
- **P3-E2 (registro, `limpar`):** continua aberto (opcional).
- Codigos de ocorrencia: `CHV-006` ja existia (banco sem leitura). A falha de retorno e `CHV-007` e o contator colado `CHV-008` (os documentos da Fase 4 foram corrigidos).

## Revisão universal de HTML (07/11/2026) — itens abertos (desktop 1280×800 e celular Poco X6 Pro; viewport CSS do Poco ainda não confirmado: hipóteses 407×904 e 444×986)
Corrigidos na medidor 1.10.176 / maquete v0.5 / mapa v0.16 / gerenciador v1.8 / api_cards_visor v0.4 / gráfico v0.12 / index v0.3: janela saía da tela ao arrastar (✕ inalcançável), arrasto por toque, faixa de erro vazia por cima de campo, menu Exportar da maquete aberto cobrindo botões, cópia (clipboard) com erro, ícone "i" do mapa com 7 px, Ajuda sem arrastar/sem ✕. Relatórios: `tests/integracao/revisao/resultados/`.
- **REV-1 · Dados do ensaio (PC): campo do catálogo coberto pelo rodapé fixo** (gravidade média, causa não confirmada): só aparece depois de a revisão mexer no tamanho/zoom da janela pelo painel ⤢ (a janela fica com a altura menor que o conteúdo e o rodapé `.jbtns` sobrepõe o último campo). Janela recém-aberta está certa. Teste: `revisao.js --paginas medidor --perfis desktop --demo`.
- **REV-2 · Visor da API (celular): ✕ da Ajuda não fechou em um teste de toque** (gravidade média, não reproduzido isolado): isolado funciona; só falha dentro da sequência da revisão. Teste: `revisao.js --paginas apicards --perfis pocoA`.
- **REV-3 · Balão "ⓘ" do modo (medidor) só fecha com toque fora** (gravidade baixa, UX): enquanto aberto cobre o botão "Alterar"; o primeiro toque fora fecha o balão mas não aciona o botão de baixo.
- **REV-4 · Alvos de toque ainda abaixo de 44 px** (gravidade baixa): botões do cabeçalho do medidor (40 px, não 44) e caixas de marcar (22 px). Decisão de layout (ficaria apertado), não aplicada.
- **REV-5 · Mapa dos FBs no celular**: o desenho é reduzido para caber na largura (texto pequeno). Uma versão com rolagem horizontal pede decisão de layout.
- **REV-6 · (FECHADO em 08/11/2026, medidor 1.10.190 — era defeito do robô, não do card)**: fase Patamar mostrava "Alvo 30 kW" nos chips 50/100/107 % durante o teste sem ensaio iniciado (mostra o mesmo alvo nos 4 chips). Conferir com o Reginaldo se é esperado antes do ensaio.
- Limite honesto do teste: arrasto/toque reais só em Chromium (Playwright); não substitui o Poco real nem o Safari/Firefox.
- **REV-7 · Menu do botão direito (toque longo) no celular** (gravidade baixa, decisão do Reginaldo em 07/11/2026): "não ficou legal e não funciona direito". Não será ajustado agora ("bobagem gastar token"); o Dev/Operador oculto continua cobrindo só o menu de clique direito do PC.

## BKL — IP real ainda no Git (10/11/2026)
Documentos (.md/.scl) foram limpos: IPs viraram [IP_1515], [IP_ET200], [IP_PC_BT2]; usuário do Windows virou [USUARIO_WINDOWS]. **Continuam com IP real, de propósito, por precisarem dele ou serem histórico:**
- `tests/integracao/t0_trava_producao.test.js` (lista de bloqueio dos endereços de produção: sem o IP a trava não funciona).
- `nodered/flows/bt2/cliente-31-*.json`, `chaves-56-api-v2.6.json`, `chaves-400-api-v2.6.json` e outros fluxos antigos (IP dentro da configuração do nó). Regra do projeto: endereço vem de variável do PM2 (`PLC_IP`, `DSE_URL`). Trocar exige fluxo novo e **OK do Reginaldo** (produção).
- `dashboard/src/index.html` e HTML/pacotes antigos (`dashboard/arquivo`, `dashboard/pacotes`, `medidor_gerador_v1.10.1xx`): versões entregues, não alterar. O medidor atual (1.10.191) não tem IP.
- O histórico do Git ainda contém os IPs antigos. Reescrever histórico exige OK explícito.

## Decisões do Reginaldo (10/11/2026) — IP em fluxos antigos e FB100/FB102
- **IP em fluxos antigos (opção A):** 3 fluxos sem uso foram movidos para `nodered/flows/arquivo/` com o IP trocado por `${PLC_IP}`/`${IP_PC_BT2}`: `chaves-56-api-v2.6`, `cliente-156-dse-plc-carga-v1`, `cliente-31-seletor-plc-db52-v2`. **NÃO foram movidos** (geradores e testes ainda os leem como base; mover quebraria a regressão): `chaves-400-api-v2.6` (gerar_banco v0.2/v0.3), `chaves-56/400-api-v3.0`, `chaves-550/595-api-v1.1`, `cliente-156-...-v2`, `cliente-31-...-db2000-v3` (gerar_fluxos_portao2; teste `s1_dse_sem_ip_fixo`). Para tirá-los seria preciso mudar esses geradores/testes (passo próprio). O histórico do Git continua com os IPs.
- **HTML com IP** (`gerenciador_logs` v1.7/v1.8, `grafico_ensaio` v0.11/v0.12, `dashboard/src/index.html`, `medidor` ≤ 1.10.166): pendente, precisa de versão nova sem o IP.
- **FB100 v0.4: SIM** (entra no 1515, entrega 1200 v0.8, pacote da TI v1.2). **FB102 v0.2: NÃO** (só BC59,5, que não existe; fica no repositório).
- **(10/11/2026) HTML sem IP:** gerados `gerenciador_logs_v1.9.html` e `grafico_ensaio_v0.13.html` (gerador `dashboard/gerador/gerar_gerenciador_grafico_sem_ip_v0.1.py`; teste `tests/integracao/fase4/h_paginas_sem_ip.test.js`, falha nas versões antigas). **Pendente:** o `catalogo_ferramentas_v0.7.js` ainda aponta para `gerenciador_logs_v1.8` e `grafico_ensaio_v0.12` (o menu ☰ abre as antigas); trocar exige catálogo v0.8 e medidor novo. Restam com IP: `medidor` ≤ 1.10.166 (versões antigas) e `dashboard/src/index.html`.
- **(10/11/2026) Catálogo v0.8 e medidor 1.10.192 gerados** (`dashboard/gerador/gerar_catalogo_v0.8_e_medidor_v1.10.192_v0.1.py`; teste `fase4/i_catalogo_v08.test.js`, falha no catálogo v0.7/medidor 1.10.190). **Pendente:** `dashboard/ferramentas/index.html` (e `index_v0.2/0.3`) ainda cita `catalogo_ferramentas_v0.7.js` em vários pontos; precisa de versão própria do index. **CPU do banco = 1214FC** (decidido): documentos atualizados; `plc/bt2/plc_carga_1200/` (pacote antigo) ainda diz 1215 FC.
- **(10/11/2026) Front de operação x desenvolvimento (opção A):** pacote da TI v1.3 separa `03_front_operacao` (medidor 1.10.192 + `catalogo_modelos_v0.1.csv`) de `06_front_desenvolvimento`. Achados: (1) o gráfico do "Analisar" é uma cópia EMBUTIDA no medidor (v0.10), então o medidor funciona sozinho; (2) o `catalogo_modelos_v0.1.csv` é dado de operação (o medidor o carrega da mesma pasta) e **faltava** no pacote v1.2; (3) o gráfico embutido (v0.10) é mais antigo que o arquivo `grafico_ensaio_v0.13`: atualizar a cópia embutida exige medidor novo (não feito). Corrigido o `index_v0.6.html` (usa o catálogo v0.8). Teste: `fase4/j_pacote_operacao.test.js` (falha sem o CSV).
- **(10/11/2026) Teste intermitente:** `concorrencia/c2_caracterizacao.test.js` › "a fila NAO fica presa depois de um 504..." (C2 R2/R3/R6 BC56) falhou 1 vez na regressão completa com o medidor 1.10.193 (esperado 200, veio 504) e 1 vez de 4 repetições isoladas; nas outras passou. Ele só exercita o fluxo `chaves-56` com PLC simulado e atraso de escrita, depende do tempo (janela de confirmação de 2 s) e não usa o HTML. Causa não identificada (hipótese: carga de CPU do ambiente). Não foi enfraquecido; investigar em passo próprio. Regressão 1.10.193: 310 testes, 303 passam, 1 intermitente, 6 `todo`.
- **(10/11/2026) Renomeado:** "pacote da TI" → **pacote de implantação** (v1.4, mesmo conteúdo da v1.3). Os textos antigos que dizem "pacote da TI" (BACKLOG, análise de conclusão, handoffs e LEIA-MEs anteriores) ficam como histórico.
- **(10/11/2026) Catálogo x medidor:** o `catalogo_ferramentas_v0.8.js` lista o medidor 1.10.192 e o medidor 1.10.193 carrega esse catálogo; a cada medidor novo o catálogo fica um passo atrás (a entrada "medidor" aponta para a versão anterior). Solução permanente (a decidir): tirar a versão do nome do medidor no catálogo ou gerar o catálogo junto com cada medidor. O pacote v1.5 leva as duas versões do medidor na pasta de desenvolvimento para o link não quebrar.
- **(10/11/2026) Catálogo x medidor: RESOLVIDO.** `catalogo_ferramentas.js` (sem versão) é gerado pela pasta (maior versão de cada ferramenta); medidor 1.10.194 e index v0.7 o carregam; o gerador do pacote v1.6 gera o catálogo com os arquivos do pacote. Teste: `fase4/l_catalogo_auto.test.js` (falha no catálogo v0.8; prova que um medidor novo é escolhido sem mudar medidor/index). Regra para o futuro: ferramenta nova na pasta → rodar `gerar_catalogo_auto_v0.1.py` (ou o gerador do pacote); medidor e index não mudam.
- **(10/11/2026) Regressão completa com o medidor 1.10.194** (catálogo definitivo): **313 testes, 307 passam, 0 falham, 0 cancelados, 6 `todo`** (P3-E1, P3-E2, F2-1, DR-1 e 2 do mesmo tipo). O teste intermitente `c2` R2/R3/R6 BC56 passou nesta rodada (continua intermitente, sem causa identificada).
- **(10/11/2026) UX: botão "Salvar" da etapa não explica por que não salva.** No Demo, com Operador Manual, se a carga já foi levada a 31 % enquanto a etapa 0 % ainda está "em andamento", o botão Salvar (verde, habilitado) não salva e não avisa: o código chama `podeSalvar(i)` (= carga na faixa da etapa E tempo liberado) e, se falso, só chama `abreEtapa(i)`. Reproduzido por script em Chromium, **igual na 1.10.190 e na 1.10.191** (não é regressão de hoje). Também: "Sugerir chaves" na etapa 0 % dá "nenhuma chave" (alvo 0 kW) e, com o ensaio parado e nenhum chip escolhido, mostra "Escolha o patamar (%) antes de sugerir." — comportamentos do código, não defeito. Proposta (aguarda OK do Reginaldo): medidor novo com mensagem clara quando Salvar é bloqueado (carga fora da faixa / tempo não cumprido) e botão visualmente desabilitado. Não existe teste automático do ensaio completo no Demo (já dito no `ROTEIRO_TESTE_DEMO_PATAMAR`).

## (12/11/2026) REVISAR DOCUMENTAÇÃO: o DB2000 (DSE) fica no 1500/1515, não no PLC de Carga
- **Decisão do Reginaldo:** o conceito mudou durante o projeto. O `db2000_BancoTeste2_DSE` (dados do DSE gravados pelo Node-RED) **fica no PLC 1500/1515 (ensaio)**, não no PLC de Carga/1200. Já foi redefinido; a documentação não acompanhou.
- **Lacunas conhecidas (a revisar, nada corrigido ainda):** o comentário/descrição do fluxo `nodered/flows/bt2/cliente-156-dse-plc-carga-v3.json` (e v2) diz "grava o DB2000 do PLC da Carga (hoje 1515 provisória; destino final 1214FC)"; ~40 arquivos em `docs/` e `nodered/flows` citam DB2000/DB52 (migração, handoffs, roteiros de implantação, `MAPA_RENUMERACAO_BT2`, `PLANO_NUMERACAO_BLOCOS_PLC`, `ESPECIFICACAO_DB58_MODO_HEARTBEAT`, `CONTEXTO_MEDIDOR_GERADOR` etc.); revisar também o roteiro do programador e o infográfico.
- **Como fazer (método):** versão nova de cada documento/fluxo afetado, gerada por script; só onde a frase contradiz a decisão; arquivos antigos já arquivados não mudam.
- **Pendente de decisão (levantado em 12/11):** enviar os dados do DSE (grandezas de tela, operadoras, mínimas) ao PLC de Carga para o WinCC do programador, por PUT do 1515, em DB separado do telegrama. Perguntas abertas: só números (1 PUT, bytes 0-195) ou com textos (2 PUTs, 196-311); número do DB no 1200.

## (13/11/2026) IDEIA: página de input de RELATÓRIO DE DEFEITOS durante o ensaio (HTML + SQL)
- **Origem (Reginaldo):** há situações impossíveis de testar no gerador até as devidas correções; a ideia é registrar os defeitos durante o ensaio, tudo pelo HTML e SQL.
- **Estado:** só ideia. Não foi feito nada. Pela regra do projeto (SQL Server: "não fazer nada agora"), quando for a hora: fora do caminho de comando, gravação assíncrona, credenciais só em variável do PM2.
- **Perguntas para quando começar:** quais campos o operador preenche (modelo, etapa, tipo de defeito, texto livre, foto?); se o registro entra no relatório do ensaio; onde fica a página (operação ou dev); se grava primeiro no Node-RED/arquivo e o SQL entra depois.
- **Menu ☰:** quando a página existir, entra no catálogo no grupo "Operação" (aparece no menu da operação).
- **(13/11/2026) Análise de viabilidade (sessão BT2) — entregue ao Reginaldo; tema segue em NOVA sessão.** Piloto SEM SQL: 1 fluxo Node-RED novo (criar/listar/atualizar/foto), 2 HTMLs (Registro durante o ensaio; Reparo com cards por estado Aberto/Em reparo/Concluído, estilo kanban), gravação em JSON/JSONL no PC (não localStorage: cada PC teria o seu). Só informativo (nada comanda PLC/chave), fluxo separado das chaves. O botão "Registrar defeito" no medidor já anexa modelo, etapa, hora, grandezas e alarmes do DSE. Referências de campos/estados/cards: NocoDB e Atlas CMMS (não instalar). Riscos: edição simultânea (número de revisão), perda de dados (backup + CSV), identificação do gerador, fotos em pasta, rede do PC de reparo, autoria sem login, escopo (peças/estoque/preventiva ficam fora).
- **Decisões pendentes do Reginaldo para a nova sessão:** (1) chave do gerador: nº de série ou da OS; (2) o reparo acontece na mesma rede do PC BT2?; (3) foto obrigatória no registro?; (4) o Reparo fica na operação ou só no dev?
- **(13/11/2026) CORREÇÃO DE CONCEITO (Reginaldo):** NÃO é CMMS (manutenção da máquina). É controle de QUALIDADE e RETRABALHO do produto (o gerador): **RNC (Registro de Não Conformidade) / ordem de retrabalho**, como em MES/QMS. Fluxo: montagem → falha apontada no ensaio → bloqueio (não vai para expedição) → área de reparo (técnico vê o que foi apontado, conserta, registra peça trocada, libera) → RE-TESTE na bancada → só então liberado. Chave = número de série (QR/código de barras). Referências a usar: MES/QMS (rastreabilidade por série, desvio para retrabalho, RNC, plano de ação), NÃO NocoDB/Atlas. Estados sugeridos: Aberta → Bloqueado → Em reparo → Reparado → Aguardando reteste → Liberado (ou Reprovado/sucata). Perguntas novas: quantos geradores por mês; como o fluxo é controlado hoje (papel, Excel, sistema).

## (14/11/2026) PROXIMA ENTREGA DOS BLOCOS: chamadas do 1515 em formato copiavel (erro visto no TIA)
- **Achado do Reginaldo (print do TIA):** ao montar a chamada do FB no 1515, o ultimo parametro ficou `"db3000_BC56_Chaves".sbRet."contatorColado)"` (sublinhado ondulado): o `)` do fim da chamada nos arquivos `chamadas_*` veio junto na copia, porque a chamada esta escrita em linhas corridas, terminando em `...contatorColado);`. Ele corrigiu a mao no projeto.
- **A fazer na proxima entrega (1200 e ET200):** nos `chamadas_BC56*`, `chamadas_BC400*` (e `chamadas_DSE`): escrever **um parametro por linha** e deixar o `);` **sozinho na ultima linha**, mais uma **tabela no cabecalho** "parametro formal -> valor a ligar" (para quem monta a chamada em LAD/FBD e digita cada valor). Revisar tambem os comentarios do cabecalho que mandam copiar e colar. Conferir com o verificador que nenhum valor termina em `)`.
- **(14/11/2026) Cosmetico para a proxima entrega do ET200 (v0.3):** o comentario do `fc_bancosEt200_v0.1/0.2` mostra o nome da instancia como `ibcbc56_fb_bancoEt200_16`/`ibcbc400_...` (prefixo duplicado) e o COMO_USAR diz `ibc56_...`/`ibc400_...`; padronizar em `ibc56_`/`ibc400_` no gerador. Junto com as chamadas do 1515 em formato copiavel (um parametro por linha).
- **(14/11/2026, bancada ET200) Proxima entrega do ET200/1200:** o comentario do FC lista so as entradas e IN_OUT; ao arrastar o FB, o TIA coloca a saida `ComOk=> bool_out` (sublinhado vermelho). Acrescentar no comentario do trecho "2 de 3" a linha `ComOk => <seu tag Bool>` (opcional: saida pode ficar sem ligar; recomendado um tag para ver no watch table) e a lista de parametros OBRIGATORIOS (os IN_OUT: Cmd, Vida1515, LigarBanco, HabPed, Seq, HabResp, Eco, FalhaRetorno, ContatorColado, VidaET, Fbk, SeletoraAuto, SaidaContatora, EntradaContatoAux). Idem no fc_bancosCarga1200 do 1200.

## (14/11/2026) BK-NS-01 · Gravar a ORIGEM dos dados (Manual / por NS) e os campos alterados no DB2100 do PLC
- **Estado:** o fluxo `registro-ensaio-db2100-api-v1.10` guarda `origemDados` e `ns` só na MEMÓRIA do Node-RED e devolve em `GET /api/ensaio/snap` (campo `origem`). Reiniciou o Node-RED, perde. O DB2100 não ganhou campo novo.
- **Para guardar de verdade:** campos novos no DB2100 (ex.: origem, tipo do NS, lista de alterados) = mudança de PLC. Exige backup (TIA), Etapa de PLC e OK explícito do Reginaldo; o fluxo muda junto (DB novo pede fluxo novo logo depois).
- **Alternativa quando o SQL Server entrar:** gravar a origem na tabela do ensaio (assíncrono, fora do caminho de comando).
- **Gravidade:** média (rastreabilidade do que foi digitado × vindo do MES). Não bloqueia o ensaio.

## (15/11/2026) BK-DEMO-01 · [CORRIGIDO na 1.10.212 — alarme inteligente, ver docs/bt2/modulos/ALARME_INTELIGENTE_v0.1.md] CHV-006 "banco sem leitura do PLC" acende no DEMO (falso alarme)
- **Achado (registro do ensaio no notebook pessoal, medidor 1.10.209, Demo ligado, Node-RED sem os fluxos importados):** ao final do ensaio, "Ocorrências ativas: 2 (CHV-006 BC56, CHV-006 BC400)" e o triângulo "Falhas 2", embora o Demo use simulador local e o ensaio tenha corrido normalmente (6 etapas gravadas).
- **Causa (código):** em `varre()` do medidor, `COM-001` e `DSE-001` já deixam de valer no Demo/sem servidor real, mas o `CHV-006` é `liga(gr&&!LINK.bancoOk(b.id), 'CHV-006', ...)`: só espera a graça inicial e **não testa Demo nem servidor real**. Só BC56 e BC400 entram (são os `BANCOS_PLC`).
- **Reprodução (Playwright, API respondendo 404):** Demo desligado → 4 falhas (COM-003, CHV-006 BC56, CHV-006 BC400, DSE-001); Demo ligado → 2 falhas (CHV-006 BC56 e BC400). Só o CHV-006 sobra no Demo.
- **Gravidade:** baixa/média (alarme falso só no Demo com API fora do ar ou sem PLC; na produção a regra está certa). Pode mascarar leitura do Registro de ocorrências em testes.
- **Como corrigir (quando autorizado):** versão nova do medidor com o CHV-006 condicionado ao mesmo critério do COM-001 (servidor das chaves em Node-RED real e fora do Demo); teste que liga o Demo com a API em 404 e exige 0 falhas.
- **Achado relacionado (menor):** os dados padrão do Demo têm NS `DZFA00045`, que pela ETD 091 decodifica para diesel, motor SDEC, alternador **First All** e DSE 4520, mas a tabela de equipamento do Demo diz alternador **WEG**. Inconsistência só de dado de exemplo.

## (16/11/2026) BK-RNC-02 · Area RNC com botao de ativacao, CSV intermediario e espelho SQL (decisoes do Reginaldo, a fazer DEPOIS dos testes de PLC / da volta dele)
- **Decisoes:** o RNC hoje e o cartao escrito; a automacao e melhoria e nasce DESLIGADA. Medidor 1.10.216: botao "Usar RNC" (padrao desligado; desligado = medidor igual ao de hoje, sem chamada a /api/rnc); area RNC separada do ensaio; reparo segue no HTML `rnc_reparo_v0.3.html`.
- **Sem rede:** reenvio automatico a cada 30 s com a pagina aberta + arquivo .csv como copia duravel (`RNC_pendente_<serie>_<data-hora>.csv`) + botao "Enviar pendentes (.csv)". Mesma chave de idempotencia (nao duplica). Aviso: "ainda NAO esta no sistema, coloque a etiqueta BLOQUEADO".
- **SQL Server (ultima versao):** `rnc.jsonl` continua principal; SQL recebe COPIA ASSINCRONA (fila de saida), desligada por variavel `SQL_ATIVO=0`; credenciais so em variaveis do PM2; script .sql de tabelas escrito por nos (tabela de eventos + situacao atual), a TI/admin roda. No de SQL se instala na PALETA do Node-RED (ex.: node-red-contrib-mssql-plus), nao no SQL Server. Testar com SQL simulado; conexao real so na bancada. O Reginaldo fica 12 dias fora: nao ativar antes de testar no PC BT2.
- **Capacidade (medida):** 2000 RNCs (8000 eventos, 6 MB) = abrir 3,7 ms; producao de 6 a 18 geradores/dia nao chega perto de nenhum limite.

## (16/11/2026) BK-PLC-02 · O medidor nao percebe o 1515 em STOP (sem batimento do programa)
- **Achado (bancada, PC BT2):** com o PLC 1515 em STOP, as saidas das chaves do ET200 cairam (ComOk FALSE), mas o HTML continuou mostrando "Desligar banco" e "23 kW ligados". Causa: CPU em STOP continua respondendo leituras S7; o Node-RED serve os ULTIMOS valores do DB3000 como se fossem vivos (GET 200). O medidor so alarma leitura que falha (503).
- **Correcao proposta (precisa de OK: mexe em PLC e fluxo):** contador de batimento do 1515 em campo novo do DB3000 (incrementado no OB1), e o fluxo chaves-56/400 (v3.8/v3.7) passa a tratar "contador parado ha N s" como leitura invalida (503 "PLC sem programa em execucao"), o que o medidor ja trata (chaves em "?", COM-001). Testar com o 1515 em STOP/RUN.
- **Parte ja entregue no ET200 (entrega v0.7):** saida fisica "Ligar Banco" com ComOk e trava apos queda (antes ficava ligada).

## (17/11/2026) Auditoria dos 5 fundamentos — itens NAO corrigidos nesta rodada (ver docs/bt2/auditoria/AUDITORIA_5_FUNDAMENTOS_v0.1.md)
- **BK-AUD-04 (Media):** guarda de capacidade (limite de kW, 107 a 112 % do gerador) existe so no HTML; um POST direto em /api/chaves passa do limite. Correcao certa = no PLC (intertravamento nao pode ficar so no supervisorio); exige o kW do gerador no PLC/DB2100. Fazer depois da bancada, com OK.
- **BK-AUD-05 (Baixa):** o nome de quem registra (actor) e digitado, sem login (mesma raiz de D-4: login/`adminAuth`, TI).
- **BK-AUD-09 (Info):** medidor HTML ~1,4 MB (UI + regra do Guiado + acesso a dados). Refatorar so depois da liberacao, um passo por vez, com testes de caracterizacao e OK.
- **BK-PLC-02** (batimento do 1515) segue no backlog; o Gemini (2a opiniao) e o Claude concordam em 3 a 5 s e falha segura (chaves em "?" e COM-001).

## (17/11/2026) Perfil de combustivel / modos — itens abertos (ver docs/bt2/auditoria/DECISOES_PERFIL_COMBUSTIVEL_E_ESCALONAMENTO_v0.1.md e MODOS_DE_OPERACAO_v0.1.md)
- **BK-AUD-10 (Media):** o limite de degrau/pausa do perfil gas/biometano existe so no medidor. Levar para o PLC (FB filho com a mesma interface: passoMaxPct, pausaS, frequencia medida/nominal) para valer com o Node-RED fora ou comando direto; numero do bloco na planilha de numeracao. Depois da bancada, com OK.
- **BK-PERF-01 (Media):** com perfil gas/biometano e o Patamar Guiado DESLIGADO, o clique chave a chave no card ignora o perfil. Proposta: aviso na tela (chip) e/ou limitar o clique a uma chave por pausa quando perfil != diesel.
- **BK-PERF-02 (Baixa):** CONFIRMAR com o datasheet do motor os valores dos perfis (degrau 25/20 %, pausa 10/15 s, frequencia minima 97/97,5 %, descida) — hoje ASSUMIDOS.
- **BK-PERF-03 (Baixa):** portao por frequencia + tensao (opcao D4) se a engenharia achar a frequencia insuficiente.

## (17/11/2026) BK-PLC-03 · Chave do HTML x PLC: 504 de confirmacao e quarentena (teste de bancada com PLC)
- Dado (log bt2_logs_20261117_191439, 4222 eventos, medidor 1.10.220 a 1.10.223): 6 respostas **504** "comando enviado, sem confirmacao do PLC em 2000 ms" em 5 chaves diferentes do BC56 (3, 3, 4, 5, 11) e 1 no "Ligar banco" (18:37), com 2,1 a 4,2 s de espera. Cada 504 foi seguido de **503 de quarentena** da mesma variavel (CbLigar5, CbLigar11, LigarBanco) por ~4 s.
- Nao e defeito de uma chave: o PLC demora mais de 2 s para confirmar de vez em quando (janela CONF_JANELA_MS = 2000 ms no fluxo chaves-56 v3.7). Aplicar manda varias chaves quase juntas; o fluxo serializa pela fila.
- Ideias para depois (nada alterado): (1) escalonar o Aplicar (ex.: 300 ms entre chaves); (2) ajustar CONF_JANELA_MS com medicao; (3) reler o estado antes de repetir, para o medidor nao mostrar "nao consegui ligar" quando a chave na verdade ligou; (4) outras estrategias de atualizacao HTML x PLC.
- Status: aberto. Decisao do Reginaldo: tratar com o tempo, depois da bancada.

## (01/12/2026) Teste de bancada de 30/11 (1.10.223): faltou carga no 100 % e o Auto parou — ver docs/bt2/ensaio/ANALISE_TESTE_BANCADA_2026-11-30.md
- **BK-PLC-04 (Alta):** reforca o BK-PLC-03 com numeros: 13 kW faltando no 100 % (BC400 ch.5 10 kW + BC56 ch.13 3 kW) por 504 em rajada do Escalonador (mediana 600 ms/comando, janela fixa de 2 s). Falta espacar as chaves e reconciliar apos 504.
- **BK-FBV-01 (Alta):** depois de FALHA de confirmacao o FB mae nao reaplica nada ate rearma(); o 107 % e o 0 % ficaram sem comando automatico. Na etapa 0 % as chaves deveriam abrir mesmo em FALHA; e o "Rearmar" precisa ficar visivel.
- **BK-VERS-01 (Media):** o PC roda HTML 1.10.223 e fluxos chaves-56 v3.7 / chaves-400 v3.6; o repositorio ja tem 1.10.231 e v3.13/v3.12. Antes de atualizar: backup, ordem do CLAUDE.md, PLC e Node-RED juntos.
- Status: aberto. Nada alterado no PC, PLC ou Node-RED.

## (01/12/2026) Inspecao Reversa do Patamar 1.10.234 (docs/bt2/reversa/_reversa_bugs/patamar-chaves)
- **BK-LOTE-01 (Alta, seguranca operacional) = BUG-20261201-RH3K:** "Abrir TODAS", a parada por DSE sem resposta e o degrau de 0 % nao abrem chaves com comando em voo (guarda CH_PEND no clique); com o lote ficam ate 3 chaves ligadas por ate 6 s. REPRODUZIDO: `tests/integracao/fase4/zz_derruba_lote_em_voo.test.js` (todo). **01/12: CORRIGIDO no medidor 1.10.235 (aplicado no repositorio, veredito spec-correta aprovado, regressao verde em PLC simulado). Falta o teste de bancada (carga desacoplada) para fechar. Registro: `docs/bt2/reversa/_reversa_bugs/patamar-chaves/bugs/BUG-20261201-RH3K-*/`.**
- **BK-LOTE-02 (Media) = BUG-20261201-BOGP:** novo Aplicar com grupo em voo pula chaves do novo plano em silencio (prova estatica; o duplo Aplicar aparece no log de 17/11).
- **BK-FBV-02 (Media) = BUG-20261201-6427:** a estimativa de duracao do plano (0,7 s por grupo) ignora a janela real de ate 6 s; com PLC lento o FB mae declara FALHA com grupos em andamento.
- **BK-LOTE-03 (Baixa) = BUG-20261201-OYRK:** um 404 do lote em um banco desliga o lote nos dois.
- Status: abertos, nada corrigido, nada alterado no PC, PLC ou Node-RED. Correcao so com plano e OK do Reginaldo, em versao nova.

## (01/12/2026) BK-S7-01 · Comandos de chave PERDIDOS em rajada (teste de bancada 1.10.236, teste_chaves_20261201_194443)
- Achado: ~5 % dos comandos em rajada de 3 ou mais chaves nao chegam ao bit do PLC (504, a chave nao muda). Latencia ~0,6 s por comando e desenho do fluxo (fila + leitura de volta).
- O que esta provado: o Node-RED real (v3.7) com PLC simulado perfeito faz 0 falhas e os mesmos tempos (experimento em `docs/bt2/ensaio/ANALISE_TESTE_CHAVES_2026-12-01.md`). A perda nao esta na logica do fluxo nem do HTML.
- O que NAO esta provado (depende de bancada/TI): se a perda e do driver S7 do Node-RED, da rede ou do PLC. Nenhuma protecao do PLC disparou nos logs.
- Proximo passo: rodar o teste "Rapido" da 1.10.237 (guarda diagnostico e repete a chave perdida). Candidato de correcao no fluxo: reescrever/reconciliar no timeout (so apos OK do Reginaldo).
- Falso erro corrigido no teste: o modo Lote dava 404 porque o Node-RED do PC (v3.7/v3.6) nao tem `/lote`; a 1.10.237 detecta e pula. Importar fluxos v3.14/v3.13 remove o aviso.
- ID: BK-S7-01 · gravidade: media (afeta Patamar em grupos; o HTML ja trata como incerto).

### Atualizacao BK-S7-01 (01/12/2026, 2a rodada + leitura do log do Gerenciador)
- O log DEV.OBS (12/11 a 01/12, 1016 comandos de chave/banco) mostra 38 respostas 504 = 3,7 %, em TODOS os dias, inclusive comando isolado e "ligar banco" sem nenhum outro comando em volta. Nao nasceu do teste novo nem da rajada: e cronico.
- Em todos os casos o Node-RED NAO registrou erro de escrita (nenhum 500; a escrita do `s7 out` voltou sem erro): o PLC aceitou a escrita e o bit nao ficou. Nao ha ZERAR do vigia no periodo.
- Hipoteses ainda abertas (precisam de TIA online / bancada): (a) escrita aceita e depois sobrescrita no 1515 por logica do FB100/FB101 (zera CbLigar por Habilitada, seletora, EnsaioAtivo, cGraca); (b) outro escritor no DB3000/3100. O diag do teste nao mostrou falha de retorno, contator colado, seletora fora de Auto nem queda de ET200.
- Correcao no fluxo (nova versao, OK do Reginaldo em 01/12): REESCRITA do mesmo comando (ate 2 vezes, apos 800 ms) em chaves-56 v3.15, chaves-400 v3.14, chaves-550 v1.15, chaves-595 v1.15. Registra `reescritas` na resposta e no log. Se `reescritas>0` aparecer na bancada: escrita perdida no caminho (a reescrita resolve). Se continuar 504 mesmo com 2 reescritas: o PLC desfaz o bit (olhar FB100/FB101 no TIA, watch de CbLigar[n] e Habilitada[n]).

## (02/12/2026) Patamar no PLC — fases 2 a 4 (ver docs/bt2/modulos/PATAMAR_NO_PLC_ESPECIFICACAO_v0.2.md)
- BK-PAT-01 · Fluxo: rotas de pedido/resposta do Patamar (`/api/patamar/{56,400}`), 409 em `/ligar` e `/lote` com `ativo`; testes de integracao com PLC simulado. Gravidade media.
- BK-PAT-02 · HTML: pedido unico, Plano x Aplicado x Confirmado, "Sugerir", clique de chave em Manual = editar `selecao` + Aplicar. Gravidade media.
- BK-PAT-03 · PLCSIM: rodar A1..A11 contra o SCL compilado; conferir offsets do UDT e a posicao no OB1; exportar o FC100. Gravidade alta (antes de qualquer bancada).
- BK-PAT-04 · Bancada: Validacao do Patamar no PLC (0 falhas, 0 reescritas do Node-RED no caminho). Depende do OK do Reginaldo e de backup.

### Atualizacao (02/12/2026, fase 2 feita)
- BK-PAT-01 (fluxo) e BK-PAT-02 (HTML, painel proprio) **feitos em rascunho** (ver especificacao v0.2, secao 10). Falta: ligar o Patamar Guiado ao pedido do PLC e o botao "Sugerir" (BK-PAT-02b), PLCSIM (BK-PAT-03) e bancada (BK-PAT-04).

### Numeracao de blocos (02/12/2026)
- BK-NUM-01 · Erro meu: diagnostico e Patamar foram numerados FB105/FB106 sem conferir os rascunhos do repositorio (lote por mascara). Corrigido para FB107/FB108 (planilha v7.5). Gravidade media (nada compilado/instalado com 106/105; o diagnostico instalado e o FB102 provisorio).
- BK-NUM-02 · RETIRADO (02/12/2026): nao e conflito. O 1200 tem numeracao propria, com numeros ALTOS (pedido do Reginaldo), e tudo do 1200 e previa especulativa; os nomes `fb104_/fb105_Com1200Espelho` dos rascunhos sao so rotulo e serao renumerados para a faixa alta quando o 1200 sair da previa. Planilha v7.6.
- BK-NUM-03 · Faixa dos FB espelhos dos FB do JS (FB mae/filhos, rodizio, guarda de capacidade): nao reservada na planilha; proposta FB110-149 (filhos do banco) e FB50-99 (orquestrador/cards). Reginaldo confirma. Gravidade baixa.

### Achados do teste de 02/12 (noite)
- BK-LOG-01 · No Gerenciador de logs do teste (v3.18) aparecem 92 falhas "med - GET /api/gerador -> 503" (leitura do gerador/DSE no medidor, fora do fluxo de chaves). Nao investigado. Gravidade baixa; ver se e so porque o DSE nao estava ligado na bancada.
- BK-NOME-01 · Nomes de entrega no padrao MAIUSCULAS_vX.Y: pacote ja segue; faltam os JSON de fluxo e os .txt das watch table (wt_...) dentro do pacote. Feito na proxima entrega.

## BK-CAP-FB-01 (03/12/2026) - capacidade/limite/degrau nos FBs, nao no fluxo
Decisao do Reginaldo: o monitoramento de limite de capacidade fica nos FBs do PLC (redundancia e poluicao no fluxo). Fluxos BC56 v3.19 e BC400 v3.18 ja saem sem C1/C2.
Pendente: FB de capacidade/degrau no 1515 (liga a BK-AUD-10: degrau normativo a confirmar); BC550/BC595 v1.18 ainda trazem C1/C2; testes v_capacidade_c1/w_capacidade_c2/z_capacidade_corrida valem so para as versoes antigas.

## BK-DIAG-01 (03/12/2026) - causa raiz da perda de ~7 % do 1o envio de um bit
Kit de diagnostico pronto (flows `diag-perda-bit-*-v0.1`, `scripts/diagnostico/`, `docs/bt2/ensaio/diag_perda_bit_roteiro_v0.1.md`); falta rodar na bancada e compilar o FB107. Gravidade media (a reescrita mascara, mas a causa segue desconhecida).
- BK-NUM-04: DB3999 (`db3999_diagBit`) e numero PROVISORIO; conferir na planilha de numeracao antes de importar no 1515 de bancada.


## BK-TST-F10-01 (09/12/2026) - teste F10 "caminhos de API que o HTML usa existem em algum fluxo" falha por `/api/patamar/` (todo)
Falha tambem com o medidor 1.10.245 (nao foi causada pela 1.10.246): o medidor chama `/api/patamar/` (Patamar no PLC, modulo 42) e o teste nao acha essa rota nos fluxos lidos. Existem `nodered/flows/bt2/patamar-plc-api-v0.1.json` e `v0.2.json`: provavel que o teste so leia os fluxos de producao ja liberados ou a rota tenha sufixo. Gravidade: baixa (so contrato estatico). Nao enfraquecido nem apagado: segue como `todo` ate decidir se o fluxo patamar-plc-api entra na lista do teste.

**RESOLVIDO (09/12/2026):** a causa era a lista fixa de fluxos desatualizada. O F10 agora usa a versao mais nova de cada familia (incluindo patamar-plc-api) e passa 4/4. Teste nao enfraquecido.


## (10/12/2026) Achados da sessao do registro de tempos / DEIF / Patamar
- **BK-DEIF-01 (media):** o AGC 150 na rede da bancada (IP anotado no caderno da bancada, nao no Git) responde Modbus na porta 502 para qualquer ID, mas recusa toda leitura: FC04/FC01/FC02 excecao 1, FC03 excecao 127; o USW por TCP-IP tambem falha ("Illegal ModBus function"). O IP configurado no USW (aba Network parameters) e outro, e nao responde ao ping. Pendente: prints do USW (Options, aba Modbus TCP/IP, Network parameters) e confirmar se a opcao Modbus TCP existe/esta ativa. Nao mexer no DEIF sem OK. Fluxos deif-teste v0.4 e deif-diagnostico v0.1 corretos.
- **BK-REG-01 (media):** ensaio de 09/12 (registro v0.11): `meta.totalPassos` = 278 mas o arquivo tem 266 passos. Pode ser so a estimativa do cabecalho; nao provado. A v0.12 passa a conferir a estimativa no teste dos roteiros (R18).
- **BK-NR-01 (media):** `GET /api/gerador` deu 503 158 vezes em 2 h (surtos de ate 11 por minuto) e ~13 % dos passos precisaram de reescrita, sem lentidao dos DBs do PLC. Aponta para Node-RED/medidor; precisa do log do proprio Node-RED.
- **BK-PAT-05 (media):** com o FB108 v0.4, `grupo/espacoMs/confMs/histMs` do pedido viram so eco; o fluxo `patamar-plc-api` v0.2 e o painel `42_patamar_plc.js` (escondido) ainda deixam digitar esses campos. Ajustar fluxo e painel junto do FB na bancada.
- **BK-CAT-01 (media):** o kW a 100 % vem do catalogo (`kW_xml`) e o catalogo tem alertas (ex.: kW/kVA = 1,00 fora de 0,7 a 0,9). As contas do Patamar estao exatas, mas partem desse numero; validar o kW a 100 % dos modelos usados na bancada.

## BK-PAT-06 · Consolidar a lógica do Patamar em um lugar só (10/12/2026)
- Hoje há quatro cópias da lógica: motor `RodizioChaves` (JS), escalonador no medidor (`33_patamar_guiado.js`), FB108 (SCL, rascunho) e modelo JS do FB108 (só teste).
- Proposta do Reginaldo: o FB como única lógica, com parâmetro de modo (real / simulado / simulado com PLC comandando / passo a passo) e o medidor só mostrando.
- Depende de: compilar e validar o FB108 em bancada (backup do TIA + OK), fluxo `patamar-plc-api` novo, e BK-PAT-05. Não fazer sem essas etapas.
- A Conferência passo a passo (1.10.250) usa o mesmo ciclo do medidor e não acrescenta lógica de cálculo; quando o FB virar a fonte única, ela passa a ler o plano do FB.

## BK-PAT-07 · Catálogo: 150 avisos de 107 % na Revalidação (10/12/2026)
- 29,1 / 16 / 11,3 / 18 kW: nenhuma combinação de chaves cai dentro do excesso de 2,5 pts a 107 %. 436 e 454,5 kW: o alvo passa da capacidade dos bancos marcados (456 kW). Não é erro de conta; decidir com o Reginaldo se o 107 % desses modelos aceita excesso maior ou se fica como limite físico.

## BK-NS-01 · Teste e2e da barra do modo "Por nº de série (MES)" (10/12/2026)
- A barra (Gerador · norma · nº, chips NS / catálogo / alterados, painel ⓘ) foi retirada do medidor 1.10.253 a pedido do Reginaldo. O teste `tests/e2e/dados_ensaio_ns.js` ainda confere a barra e vai falhar nessas checagens. Decidir: voltar a barra (`MOSTRA_BARRA = true`) ou reescrever o teste só para o preenchimento pelo NS e as marcas de cor. Perguntar também se o modo MES inteiro deve sair, já que existe o campo PS/NS.

## BK-NS-02 · Aplicar DB2100 v0.5 + registro v1.13 (String[40] + psns/pn/ns; substitui v0.3-v0.4/v1.11-v1.12, nao aplicadas) no PLC e no Node-RED (10/12/2026)
- **Estado:** arquivos prontos e testados em PLC simulado (`docs/bt2/modulos/REGISTRO_ENSAIO_V1.13_PSNS.md`). Nada aplicado.
- **Falta:** compilar o DB2100 v0.5 no TIA, carregar no 1515 (backup antes), importar o fluxo v1.11 logo depois, teste de bancada com carga desacoplada. Só com OK do Reginaldo.
- **Gravidade:** baixa (o medidor 1.10.254 funciona com a v1.10).

## BK-ECO-01 - falhas 503/504 so em *habilitar* (analise dos logs, 11/12/2026)
- Log 11/12 (UTC): 3x 504 ("sem confirmacao do PLC em 2000 ms") + 5x 503 (quarentena "Habilitada5/12 sem confirmacao"), TODOS em habilitar; chaves BC56 5 e 12, BC400 12 (repetidas). Ligar/lote/banco: 0 falhas de transporte (so 409 de regra).
- Indicio: confirmacao de volta (HabResp/eco do ET200) nao chegou; nao e tempo do clique (a gravacao e enfileirada). Nao provado: falta a bancada (ver Habilitada5/12 no ET200). Logs de 09/12 e 10/12 sem 5xx.
- Passo 2 (so com OK): comando em lote por mascara com sequencia e eco, em versao nova.

## Achados da revisao do Reversa (14/12/2026) - detalhe em `docs/bt2/auditoria/REVISAO_REVERSA_v0.1.md`
Nada foi alterado em PLC, Node-RED ou producao. Todos aguardam decisao/OK do Reginaldo.
- **BK-ENS-01 (Alta):** `EnsaioAtivo` fixo FALSE. NAO ligar a tag real no FB100: `EnsaioAtivo=TRUE` zera todos os `CbLigar` e derrubaria a carga do ensaio. Nao existe bit de ensaio no PLC; o Node-RED nao bloqueia selecionar/salvar; so o HTML bloqueia o Setup. Decidir: so Node-RED, bit novo so do Setup (FB100 v0.5), ou aceitar com carga desacoplada.
- **BK-DOC-01 (Alta, documentacao):** registro versionado da prova no PLC (data, versao do TIA, blocos, resultado) e lista do que e rascunho de proposito (FB108, FB105/106, DB2100 v0.5, BC550/595, 1200). Cabecalhos "RASCUNHO/nao compilado" estao desatualizados.
- **BK-DOC-02 (Media):** atualizar `CLAUDE.md` (ordem item 2 e checklist v0.8), `MANIFESTO_PLC_1515_BT2`, `ANALISE_CONCLUSAO`, roteiro v0.12, PRM-001, planilha v7.9. Pedir OK antes.
- **BK-CAP-FB-02 (Media):** BC56/BC400 sem guarda de capacidade no fluxo (BK-CAP-FB-01) e sem FB no PLC: hoje so no medidor. PRM-004/DEC-008/DEC-009 superados para esses bancos.
- **BK-ET-01 (Media):** FC4 do ET200: confirmar remocao das networks que escrevem `Resistencia n`/`Ligar Banco` (escritor unico = fb3) e exportar o FC4.
- **BK-ET-02 (Media):** retorno da contatora no ET200 = propria saida; `fb1_supervisaoChaves16` inerte (R-03/R-04 so valem com contato auxiliar real).
- **BK-GEN-01 (Baixa):** `gerar_banco_v0.3.py` gera `fc_chamadasBancos_BT2` com titulo v0.2 e `VERSION : 0.1`.
- **BK-MET-01 (Baixa):** `verifica_metodo_v0.1.py` acusa 124 violacoes (101 antes da limpeza de 12/12); referencia pastas apagadas.
- **BK-TEST-01 (Media):** nao ha teste de paridade PLC x Node-RED para "banco ligado"/seletora.
- **BK-DOC-03 (Baixa):** `ID_Conexao := W#16#0 /* A PREENCHER */` nos `chamadas_*_ET200`; registrar o ID real (sem IP).
- **BK-REV-01 (Baixa):** `_reversa_sdd/adrs/005-fail-safe:-005.md` tem ":" no nome (nao faz checkout no Windows); o `_reversa_sdd` cita versoes antigas.

## BK-IP-01 (Media) - IPs de equipamentos no Git (14/12/2026)
Achado ao registrar o PC Monitor Touch (cujo IP NAO foi gravado): ha enderecos `172.17.x.x` no repositorio, por exemplo `nodered/flows/arquivo/cliente-156-dse-plc-carga-v2.json`, `tests/integracao/trava_producao.js`, `dashboard/dist/medidor_gerador_v1.10.126.html`, `dashboard/ferramentas/gerenciador_logs_v1.8.html` e as copias antigas em `dashboard/ferramentas/arquivo/`. Os testes de trava usam o endereco de proposito; os demais violam a regra "IP so em variavel do PM2". Nao corrigido (fora do escopo); decidir o que apagar/anonimizar e se o historico do Git precisa de limpeza.
