# Prompt: criar um gerador/gerenciador de log igual ao do BT2/Totem em outro projeto

Cole o bloco abaixo na sessão do outro projeto. Ele é autônomo: não depende de arquivos do bt-gerador.

````
Quero um "gerenciador de logs" para este projeto, no mesmo modelo do que usamos no projeto BT2/Totem. Ele serve para achar travamentos e falhas olhando o que o app fez ANTES de dar problema. Leia o CLAUDE.md/regras deste repositório primeiro e respeite-as. Mostre o plano (arquivos, nomes, o que será observado) e espere meu OK antes de gravar qualquer arquivo. Respostas curtas, em português.

REGRA DE OURO
O log SÓ OBSERVA. Nunca comanda equipamento, banco, rede, pagamento ou qualquer ação do app. Não grava senha, token, chave nem dado pessoal; corpo de requisição só os primeiros ~80 caracteres e sem segredo. Não pôr botão de log na tela do usuário final: é ferramenta de desenvolvedor.

PEÇAS (3)
1) Coletor dentro do app (um arquivo, ex.: js/log.js, carregado primeiro). Guarda eventos em memória (máx. 4000) e em localStorage (últimos 1500; se estourar a cota, salva só 400), a cada 2 s se houve mudança. Envia cada evento pelo BroadcastChannel 'bt2-dev-obs' (mensagens {k:'ev',e}, {k:'backlog',eventos:[...]}, {k:'pede'}; ao receber 'pede' responde com os últimos 1500).
2) Gerenciador (um HTML autônomo, só leitura), aberto em OUTRA aba do MESMO navegador. Lê o canal e a cópia do localStorage (a cada 4 s e no evento 'storage'). Funciona offline, sem biblioteca externa.
3) Teste automático (Playwright) que prova: o coletor registra, o gerenciador recebe pelo canal, o menu Exportar abre, sem erro de script.

FORMATO DO EVENTO (igual em tudo)
{ sessao, n, t:'ISO', app:'<nome do app>', card, tipo, acao, res:'ok|info|aviso|falha', det:{...}|null, v:'versão da tela', modo }
- sessao = id curto gerado ao abrir; n = contador crescente (sessao+n = chave única, serve para não duplicar).
- res define a cor: ok verde, info cinza, aviso âmbar, falha vermelho. acao = frase legível em português.

O QUE O COLETOR REGISTRA (adapte ao app)
- sessao: "App aberto" com versão, tamanho de tela/janela, user agent, pontos de toque.
- Toque/clique nos controles principais, com o TEMPO ATÉ A TELA REAGIR (2 requestAnimationFrame): >150 ms aviso, >500 ms falha. Guarde classe antes/depois.
- Toda chamada de rede ao backend (envolva fetch): POST/PUT/DELETE sempre (método, rota, status, ms, corpo curto); GET só se lento (>800 ms) ou com falha (o resto vira contagem). ok se 2xx e <2,5 s; falha se erro/sem resposta/aborto.
- Ações de negócio importantes com resultado (ex.: "comando enviado" e depois "CONFIRMADO em N ms" ou "NÃO confirmado").
- Travadas: setInterval de 250 ms medindo atraso do relógio (>300 ms aviso, >1,5 s falha); PerformanceObserver 'longtask' (>=200 ms; >1 s falha); erro de JS (window.onerror e unhandledrejection); offline/online.
- Aba escondida/visível: registrar como info e IGNORAR o atraso de relógio logo depois (o navegador atrasa timers de propósito; isso NÃO é travada).
- Toque cancelado (pointercancel), toque ignorado por bloqueio (ex.: ação ainda em envio).
- "Sessão anterior NÃO fechou": grave a cada 1 s {sessao, ts, limpo:false} em localStorage; no pagehide, limpo:true. Ao abrir, se a anterior ficou limpo:false, registre falha com o último sinal de vida (travou, caiu ou desligou).
- Pulso a cada 30 s: contagem de toques, POST, GET (lentos), falhas, travadas, maior atraso, memória (performance.memory se existir), nº de nós do DOM, tamanho do log.
- Função pública para o app registrar: LOG.reg(card, tipo, acao, res, det) e LOG.contexto({rota, ver}).

O QUE O GERENCIADOR TEM
- Aba única com o nome do app; chips no topo (eventos, falhas, avisos, travadas, maior parada, estado do canal).
- Tabela: hora, Δ desde o evento anterior (+ms/+s), Card, Tipo, Resultado, Evento. Linhas de falha/aviso com borda colorida. Painel de detalhe (clicar numa linha mostra o evento completo; abre/fecha; divisória arrastável).
- Filtros: Card, Tipo, Resultado (todos / só avisos e falhas / só falhas…), Buscar texto. "Agrupar repetidos": 3 ou mais falhas/avisos IGUAIS viram uma linha com ×N, hora da primeira e da última. Rolar até o fim (desliga ao rolar para cima). Pausar tela (os eventos continuam sendo guardados).
- 📍 Marcar instante + seletor "Mostrar: tudo | só desde a marca": vale para tabela, resumo e exportações (o JSON leva filtro:{escopo, marcaEm}). A marca fica no navegador. Atalho: tecla M.
- ➕ Anotação do testador na linha do tempo. 📂 Abrir JSON exportado (sem duplicar). Limpar tela (não apaga nada no app).
- Resumo: total, sessões, período, duração, contagem por resultado/tipo/Card, versões, as falhas/avisos MAIS REPETIDOS (some as ocorrências reais).
- Painel "Travadas e falhas": cada travada, tarefa longa, marcador, bloqueio e falha, com os 12 eventos que vieram ANTES (os últimos 40, mais novo primeiro). É o que mais ajuda a achar a causa.
- Legenda das siglas (Card, Tipo, Resultado) e tooltips em tudo (também por toque).
- UM botão "Exportar ▾" com menu: JSON (formato:'bt2-dev-obs/1', gerador, geradoEm, resumo, eventos; é o arquivo que mando de volta para você analisar), Markdown (resumo + travadas/falhas com os eventos de antes + linha do tempo com repetidos agrupados) e PDF (abre a impressão do navegador, "Salvar como PDF"). O menu é um <div popover="manual"> aberto com showPopover(), para ficar ACIMA de qualquer <dialog>; fecha com Esc ou clique fora; erro dentro de um item nunca derruba a tela.
- Nome dos arquivos exportados: <app>_logs_AAAAMMDD_HHMMSS.json|md (hora local). Texto com BOM (\ufeff) para abrir com acento no Windows.

REGRAS DE CÓDIGO
- Sem dependência externa. Um HTML + um JS do coletor. Código comentado em português no topo (para que serve, o que NÃO faz). Acessibilidade: foco visível, roles, alvos de toque grandes. Tema claro/escuro via prefers-color-scheme.
- Versão nova = arquivo novo (logs_v1.1.html…), nunca sobrescrever. Se houver gerador de HTML, edite o gerador, não o arquivo gerado.
- Teste que falha vira "todo" com ID e gravidade; achado fora do escopo vai para um backlog, não é corrigido no meio da tarefa.
- Relatório honesto: o que foi provado (teste automático, navegador de teste) e o que depende do equipamento real.

ENTREGA
1) Plano e lista de arquivos (espere meu OK). 2) Coletor + gerenciador + teste. 3) Um .md curto de uso: como abrir em outra aba, o que cada tipo de evento significa, como achar um congelamento (aba "Travadas e falhas" → abrir a linha → ver os 12 eventos de antes → Exportar JSON/Markdown e me mandar).
````

## Notas para quem cola
- No BT2 a base é `dashboard/ferramentas/gerenciador_logs_v1.10.html` (medidor) e `totem/public/logs_v1.3.html` (gerado por `totem/gerador/gerar_logs_totem_v1.3_v0.1.py`); o coletor é `totem/public/js/03_log.js`. Se o outro projeto tiver acesso ao repositório bt-gerador, peça para ler esses 3 arquivos como modelo.
- O nome do canal ('bt2-dev-obs') pode ser trocado no outro projeto; mantenha o MESMO nome no coletor e no gerenciador.
