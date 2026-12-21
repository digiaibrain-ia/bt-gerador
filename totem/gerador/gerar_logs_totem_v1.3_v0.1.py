#!/usr/bin/env python3
"""gerar_logs_totem_v1.3_v0.1.py (21/12/2026) = v1.2 + painel "Travadas e falhas" (junta o que o logs.html v1.1 tinha de unico: os 12 eventos de ANTES de cada travada/falha).
Base v1.2: - gera totem/public/logs_v1.3.html a partir de dashboard/ferramentas/gerenciador_logs_v1.10.html.
Mesma tela do gerenciador do medidor (Exportar ▾ JSON/Markdown/PDF, Marcar instante, Mostrar tudo|desde a marca, Anotacao, Abrir JSON, Resumo, Legenda, agrupar repetidos, painel de detalhe),
com 3 mudancas: (1) aba unica 'Totem'; (2) sem Node-RED (nada de Servidor/Zerar): le o canal 'bt2-dev-obs' e a copia 'totem.log.v1' guardada pelo js/03_log.js; (3) legenda dos tipos do totem.
SO OBSERVA. Nao sobrescreve nada. Uso: python3 totem/gerador/gerar_logs_totem_v1.3_v0.1.py"""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent.parent
src, dst = R / 'dashboard/ferramentas/gerenciador_logs_v1.10.html', R / 'totem/public/logs_v1.3.html'
if dst.exists(): sys.exit('JA EXISTE: ' + str(dst))
s = src.read_text(encoding='utf-8')
def troca(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:80]); s = s.replace(a, b)
def esconde(inicio):  # esconde (hidden) a linha do cabecalho que comeca com 'inicio'; os elementos continuam existindo para o JS
    global s
    m = re.search(r'^(\s*)(' + re.escape(inicio) + r'.*)$', s, re.M); assert m, inicio
    s = s[:m.start()] + m.group(1) + '<span hidden>' + m.group(2) + '</span>' + s[m.end():]
troca('<!-- gerenciador_logs_v1.10 ·', '<!-- logs_v1.3 (TOTEM) · 21/12/2026 — derivado do gerenciador_logs_v1.10 do medidor: mesma tela e mesmo Exportar ▾; aba unica Totem; sem Node-RED; le o canal bt2-dev-obs e a copia totem.log.v1. SO OBSERVA. -->\n<!-- gerenciador_logs_v1.10 ·')
troca('<title>Gerenciador de logs · BT2 v1.10</title>', '<title>Gerenciador de logs · Totem v1.3</title>')
troca('<meta name="app-version" content="1.10">', '<meta name="app-version" content="1.3">')
troca('<small>[DEV.OBS] · BT2 · v1.7 · só observa</small>', '<small>[DEV.OBS] · Totem · v1.3 · só observa</small>')
troca("const VER='1.10',LS_KEY='bt2.devobs.v1',LS_UI='bt2.devobs.ui'", "const VER='1.3',LS_KEY='totem.devobs.v1',LS_UI='totem.devobs.ui'")
troca("const S={app:'medidor',", "const S={app:'totem',"); troca("const UI={marca:0,escopo:'tudo',app:'medidor',", "const UI={marca:0,escopo:'tudo',app:'totem',")
troca("S.app=UI.app||'medidor';", "S.app='totem';UI.app='totem';")
troca("const NOMES_APP={medidor:'Medidor',grafico:'Gráfico',mapa:'Mapa dos FBs'};", "const NOMES_APP={totem:'Totem'};")
troca("const m={medidor:{n:0,f:0},grafico:{n:0,f:0},mapa:{n:0,f:0}};", "const m={totem:{n:0,f:0}};")
troca("const appDe=e=>e.app||'medidor';", "const appDe=e=>e.app||'totem';")
troca("const origemDe=e=>appDe(e)!=='medidor'?appDe(e):", "const origemDe=e=>appDe(e)!=='totem'?appDe(e):")
# sem Node-RED
for ini in ('<label for="srv"', '<label for="iv"', '<select id="iv"', '<label data-tip="Junta aos eventos', '<button type="button" id="bZera"'): esconde(ini)
troca("  S.srv=u.trim().replace(/\\/+$/,'');", "  S.srv='';u='';")
troca("if(!S.srv)a.push(['warn','Node-RED: sem URL (só canal local)',", "if(!S.srv)void(['warn','x',")
troca("'Canal local ○ aguardando o medidor','Ainda não chegou nada do medidor por este navegador. Abra o medidor (v1.9.73 ou mais novo) neste mesmo navegador e digite a senha do Demo.'",
      "'Canal local ○ aguardando o totem','Ainda não chegou nada pelo canal. Abra o totem (http://127.0.0.1:8088/) NESTE mesmo navegador; a cópia guardada (totem.log.v1) é lida de qualquer forma.'")
troca("Canal do navegador (BroadcastChannel): recebe os eventos do medidor aberto neste mesmo navegador. Funciona no Demo local, sem Node-RED.", "Canal do navegador (BroadcastChannel): recebe os eventos do totem aberto neste mesmo navegador.")
troca("'Canal local ⚠ medidor travado (senha do Demo)','O medidor está com os testes travados: digite a senha do Demo no painel principal para ele começar a enviar.'", "'Canal local ⚠ totem sem envio','O totem não está enviando eventos.'")
troca("<div class=\"aviso-bloq\" id=\"avBloq\">O medidor está com os testes TRAVADOS: digite a senha do Demo no painel principal (botão Demo) e este gerenciador começa a receber os eventos.</div>", "<div class=\"aviso-bloq\" id=\"avBloq\"></div>")
# copia guardada pelo totem (js/03_log.js): rede de seguranca e cobre o caso de a tela do totem ter travado
troca("/* ---------- fonte 1: Node-RED (GET /api/dev/logs) ---------- */", """/* ---------- fonte 0 (totem): copia guardada pelo js/03_log.js em localStorage 'totem.log.v1' ({v:1,ev:[...]}) ---------- */
function leCopiaTotem(){if(S.pausado)return;try{const j=JSON.parse(localStorage.getItem('totem.log.v1')||'null');if(j&&Array.isArray(j.ev))add(j.ev,'html')}catch(e){}}
window.addEventListener('storage',e=>{if(e.key==='totem.log.v1')leCopiaTotem()});setInterval(leCopiaTotem,4000);leCopiaTotem();
/* ---------- fonte 1: Node-RED (GET /api/dev/logs) - DESLIGADA no totem (S.srv vazio) ---------- */""")
# legenda dos tipos do totem
troca("/* ---------- chips de estado ---------- */", """Object.assign(LG_TIPO,{toque:'Toque na chave; "tela reagiu em N ms" = tempo até a tela desenhar (>150 ms aviso, >500 ms falha)',comando:'LIGAR/DESLIGAR enviado ao Node-RED e se o retorno (SB) confirmou',
  http:'POST sempre; GET só se lento (>800 ms) ou com falha',travada:'O relógio da tela atrasou: o navegador ficou parado N ms (>300 ms aviso, >1,5 s falha)',
  'tarefa-longa':'JavaScript ocupado por mais de 200 ms',comunicacao:'Leitura do PLC falhou / voltou',bloqueio:'Toque ignorado (sem leitura, chave em envio)',
  sessao:'Totem aberto; ou "sessão anterior NÃO fechou" = a tela travou ou desligou antes',pulso:'A cada 30 s: contagens, memória e nós do DOM',marca:'Marcador do operador/testador',
  'erro-js':'Erro de JavaScript na tela do totem',rede:'Navegador ficou offline / voltou',aba:'Aba escondida ou visível (aba escondida NÃO conta como travada)'});
Object.assign(LG_CARD,{chaves:'Janela/área das chaves do totem',rede:'Chamadas ao servidor do totem (proxy para o Node-RED)',nav:'Navegador (travadas, tarefas longas, erros)',sistema:'Sessão e pulso do totem',gerenciador:'Anotação ou marcador criado por esta tela'});
/* ---------- chips de estado ---------- */""")
troca("baixa('bt2_logs_'+stamp()+'.json'", "baixa('totem_logs_'+stamp()+'.json'"); troca("baixa('bt2_logs_'+stamp()+'.md'", "baixa('totem_logs_'+stamp()+'.md'")
# painel Travadas e falhas (vindo do logs.html v1.1): cada travada/falha com os 12 eventos de antes
troca('<div class="legpan" id="legPan" hidden></div>', '<details class="res" id="trav"><summary data-tip="Cada travada, tarefa longa, marcador e falha com os 12 eventos que vieram ANTES. Serve para ver o que o operador fez antes da tela parar ou do comando falhar.">Travadas e falhas (com os 12 eventos de antes)</summary><div id="travL" style="padding:4px 8px;font-size:12px"></div></details>\n<div class="legpan" id="legPan" hidden></div>')
troca("/* ---------- laço de tela ---------- */", """/* ---------- painel Travadas e falhas ---------- */
const TRAV_ABERTOS=new Set();let travSig='';
function desenhaTrav(){
  const L=evEsc().filter(e=>appDe(e)===S.app),ehT=e=>e.tipo==='marca'||e.tipo==='travada'||e.tipo==='tarefa-longa'||e.res==='falha'||(e.tipo==='bloqueio');
  const T=L.filter(ehT),sig=T.length+'|'+(T.length?T[T.length-1]._ts:0);if(sig===travSig)return;travSig=sig;
  const g=T.slice(-40).reverse().map(e=>({e}));
  $('trav').querySelector('summary').firstChild.nodeValue='Travadas e falhas ('+T.length+') — com os 12 eventos de antes';
  $('travL').innerHTML=g.length?g.map(x=>{const e=x.e||x,u=x.u||e,n=x.n||1,i=L.indexOf(e),antes=L.slice(Math.max(0,i-12),i),k=chave(e);
    return '<details data-k="'+esc(k)+'"'+(TRAV_ABERTOS.has(k)?' open':'')+'><summary class="r-'+esc(e.res)+'">'+hora(e._ts)+' · '+esc(e.tipo)+' · '+esc(trunc(e.acao,140))+(n>1?' ×'+n+' até '+hora(u._ts):'')+'</summary><pre style="margin:2px 0 8px;white-space:pre-wrap">'+(antes.length?antes.map(y=>hora(y._ts)+'  '+esc(y.res)+'  '+esc(y.tipo)+'  '+esc(trunc(y.acao,150))).join('\\n'):'(nada antes)')+'</pre></details>'}).join(''):'<div style="color:var(--mut)">Nenhuma travada nem falha neste escopo.</div>';
}
$('travL').addEventListener('toggle',ev=>{const d=ev.target;if(d.dataset&&d.dataset.k){d.open?TRAV_ABERTOS.add(d.dataset.k):TRAV_ABERTOS.delete(d.dataset.k)}},true);
setInterval(()=>{if(!S.pausado&&$('trav').open)desenhaTrav()},1500);$('trav').addEventListener('toggle',()=>{travSig='';desenhaTrav()});
/* ---------- laço de tela ---------- */""")
dst.write_text(s, encoding='utf-8', newline='\n'); print(dst, len(s))
