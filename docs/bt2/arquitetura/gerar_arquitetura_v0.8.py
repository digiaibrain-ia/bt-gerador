#!/usr/bin/env python3
"""05/12/2026 - arquitetura BT2 v0.8 a partir da v0.7 (nao sobrescreve). So ATUALIZA e CORRIGE o conteudo (o motor de desenho,
alcance, trilha e evidencia da v0.7 ficam iguais):
  - versoes conferidas contra os arquivos do repositorio (medidor 1.10.245, gerenciador 1.10, grafico 0.13, maquete 0.5, visor 0.5,
    fluxos de chaves dos 4 bancos v3.19, Deep Sea v3.8);
  - decisao tecnica de 03/12 (cada bit em pedido S7 proprio, reescrita 800 ms ate 2x, Ligar banco sem quarentena, capacidade nos FBs do PLC);
  - NOVOS: kit de diagnostico da perda de bit v0.9 (+ DB3999 de teste) e Patamar no PLC (API v0.2, FB108 v0.3 nao compilado);
  - pendencias revistas (o que foi resolvido, o que segue aberto, o que e so simulado);
  - evidencias (arquivos) refeitas; o gerador confere que cada arquivo existe e que as pontas das ligacoes existem.
Uso: python3 docs/bt2/arquitetura/gerar_arquitetura_v0.8.py   (precisa do node para validar)"""
import json, os, re, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(D, '..', '..', '..'))
src, dst = os.path.join(D, 'arquitetura_bt2_v0.7_editavel.html'), os.path.join(D, 'arquitetura_bt2_v0.8_editavel.html')
assert not os.path.exists(dst), 'v0.8 ja existe: nao sobrescrevo'
s = open(src, encoding='utf-8').read()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# ---------- identificacao
rep('<title>Arquitetura BT2 v0.7</title>', '<title>Arquitetura BT2 v0.8</title>')
rep('v0.7 · 24/11/2026', 'v0.8 · 05/12/2026')

# ---------- telas
rep("sub:'v1.10.220 · PC e celular'", "sub:'v1.10.245 · PC e celular'")
rep('Na v1.10.220:', 'Na v1.10.245 (03/12; ainda NÃO testada na bancada): teste de Validação das chaves (dlgTesteChv, critério 0 falha, 0 erro 504, 0 perdido) e ensaio reduzido, com degrau de 30 % de kW100 (PROVISÓRIO, BK-AUD-10). Desde a v1.10.220:')
rep("sub:'v1.7',st:'real',cor:'blue',gl:'log'", "sub:'v1.10',st:'real',cor:'blue',gl:'log'")
rep("sub:'v0.11',st:'real',cor:'blue',gl:'chart'", "sub:'v0.13',st:'real',cor:'blue',gl:'chart'")
rep('Visor da API dos cards 0.3, Mapa dos FBs 0.19, Maquete de layout 0.4,', 'Visor da API dos cards 0.5, Mapa dos FBs 0.19, Maquete de layout 0.5,')

# ---------- Node-RED e fluxos de chaves (decisao tecnica de 03/12/2026)
rep('Fila de comandos, revalidação na saída da fila, janela de confirmação de 2 s e quarentena por variável.',
    'Fila SERIALIZADA de comandos (um por vez), cada bit num pedido S7 próprio (lote em pedido único é proibido: o PLC real recusou com 0x8104), revalidação na saída da fila e janela de confirmação de 2 s com REESCRITA (800 ms, até 2 vezes). Ligar/Desligar banco também reescreve e não entra em quarentena (provado só no simulado). Capacidade e degrau saíram do fluxo e ficam nos FBs do PLC.')
rep('o fluxo chaves-56 v3.7 só confirma quando o eco bate (janela de 2 s, quarentena se não bater).', 'o fluxo só confirma quando o eco bate (janela de 2 s com reescrita; se não bater, responde 504 incerto).')
rep("sub:'chaves-56 v3.7 · chaves-400 v3.6',st:'real'", "sub:'v3.19 nos 4 bancos (repositório)',st:'real'")
rep("{id:'chaves',nome:'Chaves BC56 · BC400'", "{id:'chaves',nome:'Chaves BC56 · BC400'")
rep("Fila, revalidação, janela de 2 s, quarentena e reafirmação.", "Fila serializada, um pedido S7 por bit, janela de 2 s com reescrita (800 ms, até 2x), quarentena após 504 e reafirmação; Ligar banco reescreve e não entra em quarentena. Os 4 fluxos têm o mesmo número v3.19 (decisão de 03/12). O que roda hoje no PC BT2 precisa ser confirmado: implantação só com backup e OK do Reginaldo.")
rep("sub:'v1.7 · Etapas 2 e 3',st:'pend'", "sub:'v3.19 · Etapas 2 e 3',st:'pend'")
rep('Ainda não importados no PC.', 'Versão v3.19 pronta no repositório, igual à dos outros dois bancos; ainda não importados no PC.')
rep("sub:'v3.7 · /api/gerador',st:'diag'", "sub:'v3.8 · /api/gerador',st:'diag'")

# ---------- PLC 1500 e agentes
rep("sub:'FB100 setup · FB101 (ET200 e 1200) · FB104 (DSE)'", "sub:'FB100 setup · FB101 (ET200 e 1200) · FB104 (DSE)'")
rep("FB104: repassa o DB2000 (136 bytes do DSE) ao PLC de Carga por PUT, só informação para a tela (não é comando).", "FB104: repassa o DB2000 (136 bytes do DSE) ao PLC de Carga por PUT, só informação para a tela (não é comando). Ainda NÃO compilados: FB107 (diagnóstico das chaves), FB108 (Patamar no PLC, v0.3) e o FB de capacidade/degrau (BK-CAP-FB-01).")
rep("det:'Lê de volta do PLC. Sem confirmação em 2 s, responde 504 \"incerto\" (confira o estado antes de repetir).'", "det:'Lê de volta do PLC. Se não confirmou, REESCREVE (800 ms, até 2 vezes) dentro da janela de 2 s; só então responde 504 \"incerto\" (confira o estado antes de repetir). Validação 120/120 sem erro 504.'")
rep("{id:'ch3',nome:'Quarentena e reafirmação'", "{id:'ch3',nome:'Quarentena e reafirmação'")
rep("det:'Depois de um 504 a variável fica em quarentena", "det:'Ligar banco NÃO entra em quarentena. Depois de um 504 de uma chave a variável fica em quarentena")
rep("{id:'ch2',nome:'Confirma em até 2 s'", "{id:'ch2',nome:'Confirma e reescreve (2 s)'")

# ---------- elementos novos
NOVOS_N = (
 " {id:'diagbit',nome:'Diagnóstico da perda de bit',sub:'v0.9 · só em bancada',st:'ban',cor:'blue',gl:'check',fig:'tools',g:'G_PC',b:[660,655],in:'b',\n"
 "  det:'4 abas de diagnóstico (scratch/real × conexão única/separada) com página própria (/api/diag/perda-bit/<alvo>-<con>/pagina): escreve 1 bit alternando 1/0 e mede se e quando ele aparece. Roda no PC BT2 com a carga DESACOPLADA. Resultado de 03/12 na bancada (scratch, DB3999): 0 perdidas em 360 escritas (5 % chegaram tarde, até ~0,2 s). Falta a rodada REAL no DB3000, que decide se a perda de ~7 % do 1º envio está no programa do PLC. No PLCSIM as quedas de conexão (a cada ~70 s) são do simulador, não da ferramenta. Nunca importar junto com os fluxos de produção.'},\n"
 " {id:'patamar',nome:'Patamar no PLC',sub:'patamar-plc-api v0.2 · rascunho',st:'pend',cor:'mint',gl:'toggle',fig:'chaves',g:'G_PC',b:[1030,770],in:'b',\n"
 "  det:'API /api/patamar/:banco (pedido, aplicar, rearma) para levar o Patamar ao PLC (FB108 v0.3, DB3008). Nada do lado do PLC foi compilado no TIA nem testado.'},\n"
 " {id:'db3999',nome:'DB3999',sub:'rascunho do diagnóstico (scratch)',st:'ban',cor:'mint',gl:'db',fig:'db',g:'G_PLC',b:[990,925],in:'b',\n"
 "  det:'DB de teste com 32 bits, sem lógica do PLC e sem acesso otimizado: mede só a comunicação. É definitivo (não há outro número a combinar). Só entra no 1515 com backup e OK do Reginaldo.'},\n"
)
rep(" {id:'chaves2',", NOVOS_N + " {id:'chaves2',")
NOVOS_E = (
 " {id:'e33',de:'nodered',pa:'diagbit',rot:'',st:'ban',sk:'b',det:'Abas dpb_*: só em bancada, com a carga desacoplada.',o:{sa:'r',sb:'r',via:1010}},\n"
 " {id:'e34',de:'diagbit',pa:'db3999',rot:'S7',st:'ban',sk:'b',det:'S7: escreve 1 bit do DB3999 e lê o bloco de volta a cada ~200 ms. Nas abas real, o alvo é o DB3000 (CbLigar, bytes 0-1) e a leitura inclui o retorno Ligada (bytes 2-3).'},\n"
 " {id:'e35',de:'nodered',pa:'patamar',rot:'',st:'pend',sk:'b',det:'Fluxo patamar-plc-api v0.2.',o:{sa:'r',sb:'r',via:1010}},\n"
)
rep(" {id:'e21f',", NOVOS_E + " {id:'e21f',")

# ---------- ROTAS e pendencias
rep("['chaves-56 (v3.7) / chaves-400 (v3.6)',", "['chaves-56 / chaves-400 (v3.19)',")
rep("['chaves-550 / chaves-595 (v1.5)',", "['chaves-550 / chaves-595 (v3.19)',")
rep("['Deep Sea → REST (v3.7)',", "['Deep Sea → REST (v3.8)',")
rep("['simulador-dse (v7)','—','POST /api/simulador/dse','—','só bancada']\n]", "['simulador-dse (v7)','—','POST /api/simulador/dse','—','só bancada'],\n ['diag perda de bit (v0.9)','GET /api/diag/perda-bit/<alvo>-<con>/status · csv · ao-vivo · pagina','POST /api/diag/perda-bit/<alvo>-<con>/iniciar · parar','—','só bancada (carga desacoplada)'],\n ['patamar-plc-api (v0.2)','GET /api/patamar/:banco','POST /api/patamar/:banco/pedido · aplicar · rearma','—','rascunho']\n]")
rep("['Cliques rápidos (504)','A janela de confirmação (2 s) pode dar 504 em cliques muito rápidos. Ajustável (CONF_JANELA_MS); ainda não alterado.'],",
    "['Perda de ~7 % do 1º envio de um bit','Causa raiz AINDA ABERTA. A reescrita (v3.19) contorna e fechou a Validação 120/120. O kit de diagnóstico v0.9 mostrou 0 perdidas em 360 escritas no DB de teste (só comunicação); falta a rodada REAL no DB3000 e o FB107.'],\n ['Ligar banco sem quarentena (v3.19)','Provado só no simulado. Falta confirmar na bancada com os fluxos novos.'],\n ['Capacidade e degrau no PLC (BK-CAP-FB-01)','O fluxo já não limita; o FB de capacidade/degrau no 1515 ainda precisa ser escrito e compilado. Até lá nada recusa um comando fora do limite além do medidor (BK-AUD-04 e 10).'],\n ['Medidor 1.10.245','Teste de Validação e ensaio reduzido ainda sem teste na bancada; o degrau de 30 % de kW100 é provisório.'],\n ['O que roda no PC BT2','Confirmar quais versões dos fluxos de chaves estão importadas (o repositório tem a v3.19 nos 4 bancos). Implantação só com backup e OK.'],")
rep("['Rótulo do fluxo do DSE','O arquivo é v3_7 e o nome mostrado no Node-RED ainda diz v3.6 (só rótulo).'],", "['Rótulo do fluxo do DSE','Conferir se o nome mostrado no Node-RED bate com o arquivo (v3_8).'],")
rep("['BC550 e BC595','Etapas 2 e 3: blocos do ET200/1200 e fluxos v1.7 ainda não importados.'],", "['BC550 e BC595','Etapas 2 e 3: blocos do ET200/1200 e fluxos v3.19 ainda não importados no PC.'],\n ['Blocos novos do PLC','FB107 (diagnóstico), FB108 (Patamar) e DB3999 não foram compilados no TIA.'],")
rep("['Heartbeat do 1515 em STOP (BK-PLC-02)'", "['Heartbeat do 1515 em STOP (BK-PLC-02)'")

# ---------- evidencias (arquivos do repositorio; o gerador confere)
i = s.index('var EVID='); j = s.index(';\n', i)
EVID = json.loads(s[i + len('var EVID='):j])
def f(p): return p
EVID.update({
 'medidor': ['dashboard/ferramentas/medidor_gerador_v1.10.245.html'],
 'gerenciador': ['dashboard/ferramentas/gerenciador_logs_v1.10.html'],
 'grafico': ['dashboard/ferramentas/grafico_ensaio_v0.13.html'],
 'guarda': ['nodered/flows/bt2/chaves-56-api-v3.19.json'],
 'nodered': ['nodered/flows/bt2/chaves-56-api-v3.19.json', 'nodered/flows/bt2/chaves-400-api-v3.19.json', 'docs/bt2/ensaio/decisao_tecnica_chaves_2026-12-03_v0.2.md'],
 'chaves': ['nodered/flows/bt2/chaves-56-api-v3.19.json', 'nodered/flows/bt2/chaves-400-api-v3.19.json', 'docs/bt2/ensaio/decisao_tecnica_chaves_2026-12-03_v0.2.md'],
 'chaves2': ['nodered/flows/bt2/chaves-550-api-v3.19.json', 'nodered/flows/bt2/chaves-595-api-v3.19.json'],
 'diagbit': ['nodered/flows/bt2/diag-perda-bit-todas-v0.9.json', 'nodered/gerador/gerar_diag_perda_bit_v0.9.py', 'docs/bt2/ensaio/diag_perda_bit_roteiro_v0.9.md'],
 'patamar': ['nodered/flows/bt2/patamar-plc-api-v0.2.json', 'plc/bt2/patamar_plc_v0.3/fb108_patamarPlc_v0.3.scl'],
 'db3999': ['plc/bt2/diagnostico_perda_bit_v0.1/db3999_diagBit_v0.1.db'],
})
for k in list(EVID):
    EVID[k] = [p for p in EVID[k]]
rep(s[i:j], 'var EVID=' + json.dumps(EVID, ensure_ascii=False))

# ---------- validacao do modelo (roda o bloco DADOS do proprio arquivo no Node)
a, b = s.index('/* ============================== DADOS'), s.index('/* ============================== ESTADO')
tmp = os.path.join(D, '.dados_tmp.js'); open(tmp, 'w').write(s[a:b] + "\nconsole.log(JSON.stringify({N:N,E:E,G:G}));")
try:
    r = subprocess.run(['node', tmp], capture_output=True, text=True, check=True)
finally:
    os.remove(tmp)
M = json.loads(r.stdout); N, E = M['N'], M['E']
erros, avisos = [], []
ids = [n['id'] for n in N]; eids = [e['id'] for e in E]
erros += ['id de elemento repetido: ' + x for x in set(ids) if ids.count(x) > 1]
erros += ['id de ligacao repetido: ' + x for x in set(eids) if eids.count(x) > 1]
por = {n['id']: n for n in N}
for e in E:
    for k in ('de', 'pa'):
        if e[k] not in por: erros.append('ligacao %s aponta para elemento inexistente: %s' % (e['id'], e[k]))
        elif e['sk'] not in por[e[k]]['in']: erros.append('ligacao %s (estilo %s) usa %s, que nao aparece nesse estilo' % (e['id'], e['sk'], e[k]))
for n in N:
    if not any(e['de'] == n['id'] or e['pa'] == n['id'] for e in E): avisos.append('elemento sem ligacao: ' + n['id'])
for k, lst in EVID.items():
    if k not in por: erros.append('evidencia para elemento inexistente: ' + k)
    for p in lst:
        if not os.path.exists(os.path.join(RAIZ, p)): erros.append('evidencia %s: arquivo nao existe: %s' % (k, p))
for w in avisos: print('AVISO', w)
if erros:
    for x in erros: print('ERRO', x)
    sys.exit('validacao falhou: nada foi gerado')
print('validacao ok: %d elementos, %d ligacoes, %d evidencias' % (len(N), len(E), sum(len(v) for v in EVID.values())))
open(dst, 'w', encoding='utf-8').write(s)
print('gerado:', dst, len(s), 'bytes')
