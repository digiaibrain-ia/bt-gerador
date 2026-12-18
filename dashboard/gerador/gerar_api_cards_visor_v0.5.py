#!/usr/bin/env python3
# gerar_api_cards_visor_v0.5.py - gera ferramentas/api_cards_visor_v0.5.html a partir da v0.4 (nao sobrescreve a v0.4).
# v0.5: cabe na tela (abas, rolagem so na tabela) + aba "Consulta direta" (rotas GET do Node-RED, igual a colar no navegador). SOMENTE LEITURA.
import re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / 'ferramentas'
s = (R / 'api_cards_visor_v0.4.html').read_text(encoding='utf-8')
s = s.replace('<!doctype html>\n<html lang="pt-BR">\n', '<!doctype html>\n<html lang="pt-BR">\n<!-- api_cards_visor_v0.5 · 01/12/2026 — CABE NA TELA (abas, so a tabela rola) + aba CONSULTA DIRETA: escolhe a rota GET (/api/gerador, /api/chaves/56 ...), consulta, mostra o JSON, copia a URL, abre em nova aba, atualiza sozinho. Somente leitura. Resto igual a v0.4. -->\n', 1)
s = s.replace('name="app-version" content="0.3"', 'name="app-version" content="0.5"')
s = s.replace('<title>Visor da API dos cards · BT2</title>', '<title>Visor da API dos cards · BT2 v0.5</title>')
css = r'''body{margin:0;padding:8px 12px;height:100dvh;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;overflow:hidden;background:var(--bg);color:var(--ink);font:13px/1.35 system-ui,sans-serif}
h1{font-size:16px;margin:0}
#cab{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-right:70px}
#st{display:inline-block;padding:2px 10px;border-radius:99px;background:var(--sf);border:1px solid var(--ln);font-size:12px}
#st.ok{color:var(--ok)}#st.bad{color:var(--bad)}
#abas{display:flex;gap:4px;flex-wrap:wrap}
#abas button{font:600 12px system-ui;padding:5px 12px;border:1px solid var(--ln);border-radius:7px;background:var(--sf);color:var(--ink);cursor:pointer}
#abas button[aria-selected=true]{background:var(--ink);color:var(--bg)}
.pn{flex:1;min-height:0;overflow:auto;border:1px solid var(--ln);border-radius:8px;background:var(--sf)}
.pn[hidden]{display:none}
table{border-collapse:collapse;width:100%;font-size:12px}
th{position:sticky;top:0;background:var(--sf);z-index:1}
td,th{padding:3px 8px;border-bottom:1px solid var(--ln);text-align:left;vertical-align:top}th{color:var(--mut);font-weight:500}
td.n{font-variant-numeric:tabular-nums}.m{color:var(--mut)}
#cd{display:flex;flex-direction:column;gap:6px;padding:8px;height:100%;box-sizing:border-box}
#cd .lin{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
#cd input,#cd select,#cd button{font:12px system-ui;padding:4px 8px;border:1px solid var(--ln);border-radius:6px;background:var(--bg);color:var(--ink)}
#cd button{cursor:pointer;font-weight:600}#cd button:hover{background:var(--ln)}
#cdUrl{flex:1;min-width:240px}
#cdRota{min-width:230px}
#cdInfo{font-size:12px;color:var(--mut)}#cdInfo.bad{color:var(--bad)}#cdInfo.ok{color:var(--ok)}
#cdOut{flex:1;min-height:0;margin:0;overflow:auto;padding:8px;border:1px solid var(--ln);border-radius:6px;background:var(--bg);font:12px/1.35 ui-monospace,Consolas,monospace;white-space:pre}
@media (pointer:coarse){button,summary,select,.bt{min-height:40px}input[type=checkbox],input[type=radio]{width:22px;height:22px}}'''
s = re.sub(r'<style>.*?</style>', lambda m: '<style>\n:root{color-scheme:light dark;--bg:#f4f3f0;--sf:#fcfcfb;--ink:#0b0b0b;--mut:#6f6e69;--ln:#dedcd5;--ok:#006300;--bad:#d03b3b}\n@media(prefers-color-scheme:dark){:root{--bg:#0d0d0d;--sf:#1a1a19;--ink:#f0efec;--mut:#a09f98;--ln:#2c2c2a;--ok:#0ca30c;--bad:#ec5f5f}}\n' + css + '\n</style>', s, count=1, flags=re.S)
corpo = '''<div id="cab"><h1>Visor da API dos cards <span class="m">BT2</span></h1><span id="st" role="status">Aguardando o medidor…</span> <span class="m" id="ts"></span></div>
<div id="abas" role="tablist"><button type="button" role="tab" data-a="pc" aria-selected="true">Cards</button><button type="button" role="tab" data-a="pe" aria-selected="false">Ensaio</button><button type="button" role="tab" data-a="pt" aria-selected="false">Etapas</button><button type="button" role="tab" data-a="pg" aria-selected="false">Gerador e comunicações</button><button type="button" role="tab" data-a="cd" aria-selected="false">Consulta direta (rotas GET)</button></div>
<div class="pn" id="pc"><table id="tc"></table></div><div class="pn" id="pe" hidden><table id="te"></table></div><div class="pn" id="pt" hidden><table id="tt"></table></div><div class="pn" id="pg" hidden><table id="tg"></table></div>
<div class="pn" id="cd" hidden>
 <div class="lin"><label>Rota <select id="cdRota"></select></label><label>Servidor <input id="cdBase" size="22" aria-label="Servidor do Node-RED"></label><button type="button" id="cdGo">Consultar</button><label><input type="checkbox" id="cdAuto"> a cada <select id="cdSeg"><option>2</option><option selected>5</option><option>10</option></select> s</label></div>
 <div class="lin"><input id="cdUrl" readonly aria-label="URL completa"><button type="button" id="cdCopUrl">Copiar URL</button><button type="button" id="cdCopJson">Copiar JSON</button><button type="button" id="cdAbre">Abrir em nova aba</button></div>
 <div id="cdInfo">Escolha a rota e clique em Consultar. É o mesmo que colar o endereço no navegador. Somente leitura (GET).</div>
 <pre id="cdOut"></pre>
</div>
'''
s = re.sub(r'<h1>Visor da API dos cards.*?</table></div>\n(?=<script>)', lambda m: corpo, s, count=1, flags=re.S)
js = r'''
/* ---- v0.5: abas ---- */
document.querySelectorAll('#abas button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#abas button').forEach(x=>x.setAttribute('aria-selected',x===b?'true':'false'));['pc','pe','pt','pg','cd'].forEach(i=>$(i).hidden=(i!==b.dataset.a));try{localStorage.setItem('bt2.visor.aba',b.dataset.a)}catch(e){}});
try{const a=localStorage.getItem('bt2.visor.aba');const b=a&&document.querySelector('#abas button[data-a="'+a+'"]');if(b)b.click()}catch(e){}
/* ---- v0.5: consulta direta (somente GET) ---- */
const ROTAS=[['/api/gerador','Gerador (leitura do DSE)'],['/api/gerador/capacidade','Capacidade do gerador'],['/api/chaves/56','Chaves · banco 56'],['/api/chaves/400','Chaves · banco 400'],['/api/chaves/550','Chaves · banco 550'],['/api/chaves/595','Chaves · banco 595'],['/api/logs/56','Logs · banco 56'],['/api/logs/400','Logs · banco 400'],['/api/logs/550','Logs · banco 550'],['/api/logs/595','Logs · banco 595'],['/api/dev/logs','Dev · logs (DEV.OBS)'],['/api/ensaio/modo','Ensaio · modo'],['/api/ensaio/snap','Ensaio · snapshot']];
const base0=()=>{try{return localStorage.getItem('bt2.visor.base')||''}catch(e){return ''}};
$('cdBase').value=base0()||(location.protocol==='file:'?'http://localhost:1880':location.origin);
$('cdRota').innerHTML=ROTAS.map(r=>'<option value="'+r[0]+'">'+r[0]+' — '+r[1]+'</option>').join('');
let cdTx='',cdT=null;
const cdUrl=()=>$('cdBase').value.replace(/\/+$/,'')+$('cdRota').value;
const cdMostraUrl=()=>{$('cdUrl').value=cdUrl()};
async function cdGo(){
  const u=cdUrl(),i=$('cdInfo'),t0=performance.now();cdMostraUrl();try{localStorage.setItem('bt2.visor.base',$('cdBase').value)}catch(e){}
  if(!/^https?:\/\//i.test(u)){i.className='bad';i.textContent='Servidor inválido (use http://IP:1880).';return}
  i.className='';i.textContent='Consultando…';
  try{const r=await fetch(u,{method:'GET',cache:'no-store'}),tx=await r.text(),ms=Math.round(performance.now()-t0);let j=tx;try{j=JSON.stringify(JSON.parse(tx),null,2)}catch(e){}
    cdTx=j;$('cdOut').textContent=j;i.className=r.ok?'ok':'bad';i.textContent='HTTP '+r.status+' · '+ms+' ms · '+tx.length+' bytes · '+new Date().toLocaleTimeString('pt-BR')}
  catch(e){cdTx='';$('cdOut').textContent='';i.className='bad';i.textContent='Sem resposta: '+(e&&e.message||e)+' (servidor errado, Node-RED parado ou bloqueio de outra origem/CORS: nesse caso abra esta página pelo próprio Node-RED ou use "Abrir em nova aba").'}
}
const cdAuto=()=>{clearInterval(cdT);cdT=null;if($('cdAuto').checked)cdT=setInterval(cdGo,(+$('cdSeg').value||5)*1000)};
$('cdGo').onclick=cdGo;$('cdRota').onchange=()=>{cdMostraUrl();cdGo()};$('cdBase').oninput=cdMostraUrl;$('cdAuto').onchange=cdAuto;$('cdSeg').onchange=cdAuto;
const copia=async(tx,msg)=>{try{await navigator.clipboard.writeText(tx);$('cdInfo').className='ok';$('cdInfo').textContent=msg}catch(e){$('cdInfo').className='bad';$('cdInfo').textContent='Não consegui copiar; selecione o texto e use Ctrl+C.'}};
$('cdCopUrl').onclick=()=>copia(cdUrl(),'URL copiada: cole na barra do navegador.');$('cdCopJson').onclick=()=>copia(cdTx,'JSON copiado.');$('cdAbre').onclick=()=>window.open(cdUrl(),'_blank','noopener');
cdMostraUrl();
'''
s = s.replace('\nAJUDA.inicia({"titulo": "Visor da API dos cards"', js + '\nAJUDA.inicia({"titulo": "Visor da API dos cards"', 1)
s = s.replace('"Se os valores pararem, o medidor foi fechado ou a aba dele está suspensa."]}]', '"Se os valores pararem, o medidor foi fechado ou a aba dele está suspensa."]}, {"t": "Consulta direta (v0.5)", "l": ["Aba <b>Consulta direta</b>: escolha a rota (ex.: /api/chaves/56), clique <b>Consultar</b> e veja o JSON; é o mesmo que colar o endereço no navegador.", "<b>Copiar URL</b> para colar no navegador, <b>Copiar JSON</b> para me mandar, <b>Abrir em nova aba</b> e atualização automática de 2, 5 ou 10 s.", "Só faz GET (leitura). Nenhuma rota de comando é oferecida. Se aberta como arquivo, o navegador pode bloquear (CORS): abra pelo Node-RED ou use Abrir em nova aba."]}]', 1)
(R / 'api_cards_visor_v0.5.html').write_text(s, encoding='utf-8')
print('ok', len(s))
