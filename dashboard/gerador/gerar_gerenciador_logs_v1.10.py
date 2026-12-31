#!/usr/bin/env python3
"""gerar_gerenciador_logs_v1.10.py — gera ferramentas/gerenciador_logs_v1.10.html a partir da v1.9 (a v1.9 fica intacta) · 01/12/2026

PARA QUE SERVE (leigo): antes de iniciar um teste na bancada o operador clica em "📍 Marcar instante". Dali em diante a tela, o JSON, o Markdown e o PDF mostram SO o que
aconteceu depois da marca (em vez dos milhares de registros de dias anteriores). O seletor "Mostrar" volta para "tudo" quando quiser. A marca fica guardada no navegador.
O QUE MUDA: botao 📍 Marcar instante + seletor Mostrar (tudo | so desde a marca) + chip com a hora da marca e quantos eventos vieram depois; o filtro vale para a tabela, o resumo,
JSON, Markdown e PDF; o JSON exportado leva "filtro":{escopo,marcaEm} para ninguem confundir um arquivo recortado com o completo. Nada e apagado: os eventos continuam guardados.
SOMENTE LEITURA como antes: nao comanda chave, gerador, ensaio nem PLC.
"""
import pathlib, sys
R = pathlib.Path(__file__).resolve().parent.parent / 'ferramentas'
src, dst = R / 'gerenciador_logs_v1.9.html', R / 'gerenciador_logs_v1.10.html'
if dst.exists():
    sys.exit('JA EXISTE: ' + str(dst))
s = src.read_text(encoding='utf-8')


def troca(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:70])
    s = s.replace(a, b)


troca('<!-- gerenciador_logs_v1.9 · 10/11/2026', '<!-- gerenciador_logs_v1.10 · 01/12/2026 — MARCAR INSTANTE: botão "📍 Marcar instante" + seletor "Mostrar: tudo | só desde a marca"; tabela, resumo, JSON, Markdown e PDF mostram só o que veio depois da marca; o JSON leva "filtro". Resto igual à v1.9. -->\n<!-- gerenciador_logs_v1.9 · 10/11/2026')
troca('<meta name="app-version" content="1.9">', '<meta name="app-version" content="1.10">')
troca('<title>Gerenciador de logs · BT2</title>', '<title>Gerenciador de logs · BT2 v1.10</title>')
troca("const VER='1.4',", "const VER='1.10',")
# preferencias
troca("const UI={app:'medidor',detAberto:true,", "const UI={marca:0,escopo:'tudo',app:'medidor',detAberto:true,")
troca("  if(typeof u.agrupa==='boolean')UI.agrupa=u.agrupa;", "  if(typeof u.agrupa==='boolean')UI.agrupa=u.agrupa;\n  if(isFinite(u.marca)&&u.marca>0){UI.marca=+u.marca;if(u.escopo==='marca')UI.escopo='marca'}   // v1.10: marca de instante guardada no navegador")
troca("S.app=UI.app||'medidor';", "S.app=UI.app||'medidor';\n/* v1.10: escopo = só o que veio depois da marca (ou tudo). Vale para tabela, resumo e exportações. */\nconst escopoMarca=()=>UI.escopo==='marca'&&UI.marca>0;\nconst evEsc=()=>escopoMarca()?S.ev.filter(e=>e._ts>=UI.marca):S.ev;")
troca("function passa(e){\n  if(appDe(e)!==S.app)return false;", "function passa(e){\n  if(escopoMarca()&&e._ts<UI.marca)return false;                   // v1.10: só desde a marca\n  if(appDe(e)!==S.app)return false;")
# botoes
troca('''<button type="button" id="bNota" ''', '''<button type="button" id="bMarca" data-tip="Marca o instante AGORA. Faça isso antes de iniciar o teste: dali em diante a tela e as exportações (JSON, Markdown, PDF) mostram só o que aconteceu depois da marca. Nada é apagado; para ver tudo, escolha Mostrar › tudo.">📍 Marcar instante</button>
  <label for="escopo" data-tip="tudo = todos os eventos guardados · só desde a marca = apenas o que veio depois do último 📍. Vale para a tabela, o resumo e as exportações.">Mostrar</label><select id="escopo"><option value="tudo">tudo</option><option value="marca">só desde a marca</option></select><span id="marcaInfo" class="m" aria-live="polite"></span>
  <button type="button" id="bNota" ''')
# exportacoes
i0, i1 = s.index('function exportaJson(){'), s.index("$('bExp').onclick")
bloco = s[i0:i1]
assert bloco.count('S.ev') >= 8
bloco = bloco.replace('S.ev', 'evEsc()')
bloco = bloco.replace("eventos:evEsc().map(limpoEv)}", "eventos:evEsc().map(limpoEv),filtro:{escopo:escopoMarca()?'desde-a-marca':'tudo',marcaEm:escopoMarca()?new Date(UI.marca).toISOString():null}}")
assert "filtro:{escopo" in bloco
s = s[:i0] + bloco + s[i1:]
# handlers
troca("$('bNota').onclick=()=>{", """function marcaInfo(){
  const el=$('marcaInfo'),sel=$('escopo');if(!el||!sel)return;
  sel.value=escopoMarca()?'marca':'tudo';sel.querySelector('option[value=marca]').disabled=!(UI.marca>0);
  el.textContent=UI.marca>0?('📍 '+new Date(UI.marca).toLocaleTimeString('pt-BR')+' · '+S.ev.filter(e=>e._ts>=UI.marca).length+' evento(s) desde a marca'+(escopoMarca()?' (só eles aparecem)':'')):'sem marca';
}
$('bMarca').onclick=()=>{UI.marca=Date.now();UI.escopo='marca';salvaUI();marca('app','nota','📍 MARCA: início do trecho observado','info');S.sujo=true;render();marcaInfo()};
$('escopo').onchange=()=>{UI.escopo=($('escopo').value==='marca'&&UI.marca>0)?'marca':'tudo';salvaUI();render();marcaInfo()};
setInterval(marcaInfo,1000);marcaInfo();
$('bNota').onclick=()=>{""")
# resumo na tela
troca("a.push(['','Eventos: '+S.ev.length,", "a.push(['','Eventos: '+evEsc().length+(escopoMarca()?' (desde a marca; guardados: '+S.ev.length+')':''),")
# ajuda
troca('"<b>Nota</b>: insere uma anotação', '"<b>📍 Marcar instante</b>: clique ANTES de iniciar o teste. A tela e o JSON/Markdown/PDF passam a mostrar só o que veio depois (nada é apagado; <b>Mostrar › tudo</b> mostra tudo).", "<b>Nota</b>: insere uma anotação')
dst.write_text(s, encoding='utf-8'); print('ok', dst.name)
