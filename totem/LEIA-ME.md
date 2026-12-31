# Totem BT2 (PC touch) — v1.8 — chaves com CB / SB / habilitar no PLC 1500 de ensaio

Tela feita para 1024×768 e fluida (preenche a janela/zoom). Botão único na barra do banco, que **nasce em Demo** (só animação); ao clicar escolhe **PLC 1500** (DB3950 BC56 · DB3960 BC400) ou PLC 1200 (só visual, em breve). **Para usar o PLC, abra `http://127.0.0.1:8088`** (servidor do totem); abrindo o `index.html` direto do arquivo a chave PLC fica só em pré-visualização. A versão da UI aparece no canto inferior esquerdo.
Carga de potência sempre DESACOPLADA em teste.

## Pastas (em `C:\BT2\totem`)
`servidor\` servidor Node.js da tela · `public\` tela (+ `bancos\bc56.json`, `bc400.json`) · `pm2\` arranque · `nodered\totem-1500-flow_v0.4.json` fluxo do Node-RED · `plc\` DBs, FB950 e chamadas para o TIA.

## Instalar (PowerShell, Node.js e Node-RED já instalados; Node-RED na porta 1881)
1. Extrair o zip em `C:\BT2` (fica `C:\BT2\totem\servidor\totem-server.js`).
2. `Copy-Item C:\BT2\totem\totem.env.example C:\BT2\totem\totem.env` e `notepad C:\BT2\totem\totem.env` → troque `<preencher>` de `PLC_TOTEM_IP` pelo IP do PLC 1500. Salve.
3. Nó S7 no Node-RED: `cd $env:USERPROFILE\.node-red` e `npm install node-red-contrib-s7@3.1.3`.
4. Fluxo (faz cópia do atual): `Copy-Item $env:USERPROFILE\.node-red\flows.json $env:USERPROFILE\.node-red\flows.bak.json -ErrorAction SilentlyContinue` e `Copy-Item C:\BT2\totem\nodered\totem-1500-flow_v0.4.json $env:USERPROFILE\.node-red\flows.json`
   (ou, no editor `http://127.0.0.1:1881`: Menu › Importar › colar o conteúdo do arquivo).
5. PM2: `pm2 delete node-red` · `pm2 start C:\BT2\totem\pm2\ecosystem.totem.config.js` · `pm2 save` · `pm2 status` (totem-bt2 e node-red `online`).
6. Edge: `http://127.0.0.1:8088`. Quiosque: `msedge --kiosk http://127.0.0.1:8088 --edge-kiosk-type=fullscreen`.

## PLC 1500 (TIA) — v0.5 (ponte para o banco principal, COMANDA O BANCO REAL)
Pasta `plc\`. **Carga de potência DESACOPLADA no teste.** Importe **nesta ordem** (Fontes externas › adicionar › botão direito › Gerar blocos a partir da fonte):
1) `udt_TotemBanco_v0.5.udt` (sozinho; confira em Tipos de dados PLC) · 2) `db3950_TotemBC56_v0.5.db` e `db3960_TotemBC400_v0.5.db` · 3) `fb951_totemPonte_v0.7.scl` (v0.7: reescreve o comando até 2× a cada 500 ms se o principal derrubar, como o fluxo chaves-56 v3.21; entradas novas `ReescritaMs` e `MaxReescritas` com valor padrão — depois de importar, faça **Atualizar chamadas de bloco** no OB30) · 4) `db3956i_totemPonte_BC56_v0.5.db` e `db3966i_totemPonte_BC400_v0.5.db` (instâncias) · 5) `ob30_totem_v0.5.scl` (OB30 "CyclicInterrupt" 100 ms; pode substituir o existente, o FB950 deixa de ser chamado).
Opcional (eco simulado, só para testar o totem sem o banco principal; **não chamar junto com o FB951 no mesmo banco**): `fb950_totemEco_v0.6.scl` + instâncias `db3955i_totemEco_BC56_v0.6.db` e `db3965i_totemEco_BC400_v0.6.db` (números 3955 e 3965).
Depois: **confira o número de cada DB** (Propriedades › Geral › Número › Manual): 3950, 3960, 3956 e 3966. PUT/GET ligado, acesso otimizado dos DBs 3950/3960 desligado.
O `fb951_totemPonte` copia o pedido do totem (`db3950_TotemBC56.cb.ligar[i]`, `db3960_TotemBC400.cb.ligar[i]`) para o CB do principal (`db3000_BC56_Chaves`, `db3100_BC400_Chaves`), nas 13 chaves, e devolve o **SB real**.
Só liga se: banco ligado, seletora em automático, ET200 com comunicação, sem Setup em andamento, chave habilitada no principal e sem contator colado. Senão apaga o pedido e o POST responde 504. Desligar é sempre permitido. Se o principal derrubar o comando, o pedido cai e não religa sozinho.
Atenção: o vigia "HTML sumiu" (30 s) do PC BT2 zera o CB se o medidor estiver fechado — mantenha o medidor aberto.
**Erro `Could not find type "udt_TotemBanco"`:** gere o UDT sozinho primeiro. **Monitorar:** os dados ficam no DB do banco (`db3950_TotemBC56`, `db3960_TotemBC400`).

## Log para achar travamento (UI v1.18)
A tela do totem agora registra sozinha (só observa, não comanda nada): cada toque (e quanto a tela demorou a reagir), cada POST ao Node-RED (ms), GET lento/falho, travadas do navegador, erros, e se a sessão anterior não fechou.
Para ver: abra **outra aba do mesmo Edge** em `http://127.0.0.1:8088/logs_v1.3.html` (aba "Travadas" mostra os 12 eventos de antes de cada parada). Depois do congelamento: **Baixar Markdown** (ou JSON) e mande para mim.
Se o totem travar de vez, abra de novo o totem e o `logs.html`: o aviso "sessão anterior NÃO fechou" aparece, com o último sinal de vida.

## Comando "não confirmado" (UI v1.18)
Se o PLC mantém o comando mas o retorno (SB) demora, o Node-RED agora responde **202 pendente** (não erro) e a tela segue lendo por até 8 s (`confirmaMs`). Se o SB não acompanhar, a chave fica com contorno tracejado **NÃO CONF.** e o próximo toque **relê o estado**; se CB ainda ≠ SB, ele **reenvia DESLIGAR** (sentido seguro, e o jeito de rearmar a chave) em vez de travar a chave para sempre. Se o PLC derrubar o comando (trava recusou), continua o 504 "o PLC não manteve o comando".
Se o SB não desce ao DESLIGAR em chaves específicas, olhe no `db3000_BC56_Chaves` (principal): `cb.ligar[i]`, `sb.ligada[i]` e `sbRet.contatorColado[i]` — a causa está no caminho PLC/banco, não na tela.

## Leitura parada / "chave ligada falsa" (UI v1.18)
A tela agora repinta todo segundo: se passar `semLeituraMs` (5 s) sem leitura nova do PLC, as chaves ficam tracejadas vermelhas ("?") em vez de mostrar a última imagem. O log registra "SEM LEITURA do PLC há N s" e "leitura do PLC voltou". Ao voltar a aba para a frente, a leitura é refeita na hora. O tempo limite da leitura passou a valer também para o corpo da resposta (antes só até os cabeçalhos).

## Se algo falhar
`pm2 logs node-red --lines 20 --nostream` · `pm2 logs totem-bt2 --lines 20 --nostream` · `Test-NetConnection <IP-PLC> -Port 102`. Tela mostra "sem leitura" = Node-RED sem PLC/nó S7/variável.
