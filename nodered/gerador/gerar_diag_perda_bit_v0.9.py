#!/usr/bin/env python3
"""gerar_diag_perda_bit_v0.9.py - fluxos de DIAGNOSTICO da perda de ~7 % do 1o envio de um bit (03/12/2026).
Roda no PC BT2 (a bancada), com o banco SEM uso e a carga de potencia DESACOPLADA. Nao e fluxo de chaves: vai em 07_diagnostico/. v0.9: histograma da pagina sem texto por cima das barras (pagina v0.7). v0.8: textos corrigidos (a bancada E o PC BT2) e sem a regra 'um por vez': os ids sao proprios, mas o `s7 in` de cada aba le o PLC o tempo todo; importe SO a aba da rodada e apague ao terminar.
Gera 4 fluxos em nodered/flows/bt2/ (ids proprios):
  diag-perda-bit-scratch-unica-v0.9.json     DB de teste (sem logica do PLC), escrita e leitura na MESMA conexao S7 (como a producao)
  diag-perda-bit-scratch-separada-v0.9.json  DB de teste, escrita numa conexao e leitura em OUTRA (sem leitura ciclica na conexao de escrita)
  diag-perda-bit-real-unica-v0.9.json        bits CbLigar1..16 do DB3000 (programa do PLC ativo), mesma conexao
  diag-perda-bit-real-separada-v0.9.json     bits CbLigar1..16 do DB3000, conexoes separadas
v0.9: cada aba serve uma PAGINA HTML (GET .../pagina) com botao Iniciar, progresso e download do arquivo final (fonte: nodered/gerador/diag_perda_bit_pagina_v0.7.html); o PowerShell fica opcional. Pula destino que ja existe. USO: python3 nodered/gerador/gerar_diag_perda_bit_v0.9.py [--db-scratch 3999]"""
import json, os, sys

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); FL = os.path.join(RAIZ, 'nodered', 'flows', 'bt2')
DBSCR = 3999
if '--db-scratch' in sys.argv: DBSCR = int(sys.argv[sys.argv.index('--db-scratch') + 1])

JS_RUN = r"""// POST iniciar: dispara a rodada em segundo plano e responde 202 na hora. Escreve 1 bit por vez (um pedido S7 por bit, como a producao).
const NB = __NB__, WB = __WB__, REAL = '__ALVO__' === 'real';   // WB = bytes que se ESCREVEM; na aba real os bytes 2-3 sao o retorno dos contatores (Ligada1..16), so lidos
const R0 = flow.get('dpb_run');
if (R0 && R0.rodando) { msg.statusCode = 409; msg.payload = { erro: 'ja existe uma rodada em andamento (POST .../parar para interromper)' }; return [null, msg]; }
const P = (msg.payload && typeof msg.payload === 'object') ? msg.payload : {};
const num = (v, d, mn, mx) => { v = Number(v); if (!isFinite(v)) v = d; return Math.min(mx, Math.max(mn, Math.round(v))); };
const cfg = {
  n: num(P.n, 100, 1, 2000), intervaloMs: num(P.intervaloMs, 3000, 200, 20000), jitterMs: num(P.jitterMs, 250, 0, 2000), janelaMs: num(P.janelaMs, 2000, 300, 10000),
  padrao: ['um_bit', 'mesmo_byte', 'bytes_diferentes'].includes(P.padrao) ? P.padrao : 'um_bit', byte: num(P.byte, 0, 0, WB - 1), bit: num(P.bit, 0, 0, 7),
  rotulo: String(P.rotulo || '').replace(/[^\w.\-]/g, '_').slice(0, 40)
};
const nome = (b, i) => 'b' + b + '_' + i;
const vars = []; for (let b = 0; b < NB; b++) for (let i = 0; i < 8; i++) vars.push(nome(b, i));
let seq = [];
if (cfg.padrao === 'um_bit') seq = [nome(cfg.byte, cfg.bit)];
else if (cfg.padrao === 'mesmo_byte') for (let i = 0; i < 8; i++) seq.push(nome(cfg.byte, i));
else for (let b = 0; b < WB; b++) seq.push(nome(b, cfg.bit));
const R = { rodando: true, parar: false, cfg, vars, alvo: '__ALVO__', conexao: '__CON__', escritas: [], leituras: [], erros: [], t0: null, fim: null, resumo: null };
flow.set('dpb_run', R);
msg.statusCode = 202; msg.payload = { ok: true, cfg, escritasPrevistas: cfg.n, duracaoEstimadaS: Math.round(cfg.n * (cfg.intervaloMs + cfg.jitterMs / 2) / 1000) };
node.send([null, msg]);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pct = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const resumir = () => {
  const cont = () => ({ n: 0, ok_1a: 0, ok_tarde: 0, perdida: 0, voltou: 0, sem_leitura: 0, erro_escrita: 0 }), sbT = [];
  let sbOk = 0, sbFalha = 0;
  const tot = cont(), porBit = {}, porAlvo = { ligar: cont(), desligar: cont() }, tOk = [];
  R.escritas.forEach((w, k) => {
    const col = vars.indexOf(w.nome); let nx = Infinity;
    for (let j = k + 1; j < R.escritas.length; j++) if (R.escritas[j].nome === w.nome) { nx = R.escritas[j].t; break; }
    const tFim = Math.min(w.t + cfg.janelaMs, nx), rs = R.leituras.filter(r => r.t > w.t && r.t <= tFim);
    const er = R.erros.find(e => e.i === w.i);
    let c;
    if (er) { c = 'erro_escrita'; w.erro = er.msg; }
    else if (!rs.length) c = 'sem_leitura';
    else {
      const ok = rs.findIndex(r => r.v[col] === w.alvo);
      if (ok < 0) c = 'perdida';
      else { w.tOkMs = rs[ok].t - w.t; tOk.push(w.tOkMs); c = rs.slice(ok).some(r => r.v[col] !== w.alvo) ? 'voltou' : (ok === 0 ? 'ok_1a' : 'ok_tarde'); }
    }
    w.classe = c; w.nLeituras = rs.length;
    if (REAL && c !== 'erro_escrita' && c !== 'sem_leitura') {   // acionamento: o contator (Ligada, bytes 2-3) acompanhou o comando na mesma janela?
      const m = /^b(\d+)_(\d)$/.exec(w.nome), c2 = vars.indexOf('b' + (+m[1] + 2) + '_' + m[2]), i2 = rs.findIndex(r => r.v[c2] === w.alvo);
      if (i2 < 0) { w.sbMs = null; sbFalha++; } else { w.sbMs = rs[i2].t - w.t; sbT.push(w.sbMs); sbOk++; }
    }
    const chave = w.nome, A = w.alvo ? 'ligar' : 'desligar';
    for (const o of [tot, porAlvo[A], (porBit[chave] = porBit[chave] || cont())]) { o.n++; o[c]++; }
  });
  return { total: tot, porAlvo, porBit, tOkMs: { p50: pct(tOk, 0.5), p95: pct(tOk, 0.95), max: tOk.length ? Math.max(...tOk) : null }, contator: REAL ? { ok: sbOk, falha: sbFalha, p50: pct(sbT, 0.5), p95: pct(sbT, 0.95) } : null, taxaPerdidaPct: tot.n ? Math.round(1000 * (tot.perdida + tot.voltou) / tot.n) / 10 : null };
};

// fase 0: zera os bits do padrao e espera assentar (nao conta)
const cur = {}; for (const nm of seq) { cur[nm] = false; node.send([{ variable: nm, payload: false, _dpbi: -1 }, null]); await sleep(120); }
await sleep(1500); R.leituras = []; R.erros = []; R.t0 = Date.now();
for (let i = 0; i < cfg.n && !R.parar; i++) {
  const nm = seq[i % seq.length], v = !cur[nm]; cur[nm] = v;
  R.escritas.push({ i, nome: nm, alvo: v ? 1 : 0, t: Date.now() });
  node.send([{ variable: nm, payload: v, _dpbi: i }, null]);
  await sleep(cfg.intervaloMs + Math.floor(Math.random() * (cfg.jitterMs + 1)));
}
await sleep(cfg.janelaMs);
R.rodando = false; R.fim = Date.now(); R.resumo = resumir();
node.status({ fill: 'green', shape: 'dot', text: 'fim: perda ' + R.resumo.taxaPerdidaPct + ' % de ' + R.resumo.total.n });
return null;"""

JS_COLETA = r"""// cada leitura do PLC: guarda o instante e o valor de TODOS os bits do DB de teste (so enquanto a rodada esta ativa)
const p = msg.payload;
if (!p || typeof p !== 'object') return null;
flow.set('dpb_ultLeitura', Date.now());
const R = flow.get('dpb_run');
if (R && R.rodando && R.vars && R.leituras.length < 200000) R.leituras.push({ t: Date.now(), v: R.vars.map(k => (p[k] ? 1 : 0)) });
return null;"""

JS_ERRO = r"""// erro EXPLICITO de escrita do no S7 (timeout, recusa): fica ligado ao passo pelo _dpbi. Diferente de "perdida" (sem erro, bit nao ficou).
const R = flow.get('dpb_run');
if (R && msg._dpbi !== undefined) R.erros.push({ i: msg._dpbi, t: Date.now(), msg: String((msg.error && msg.error.message) || 'erro') });
return null;"""

JS_STATUS = r"""const R = flow.get('dpb_run');
if (!R) { msg.payload = { rodando: false, mensagem: 'nenhuma rodada ainda' }; return msg; }
const ult = flow.get('dpb_ultLeitura');
msg.payload = { rodando: R.rodando, feitas: R.escritas.length, previstas: R.cfg.n, alvo: R.alvo, conexao: R.conexao, cfg: R.cfg, leituras: R.leituras.length,
  ultimaLeituraHaMs: ult ? Date.now() - ult : null, erros: R.erros.length, resumo: R.resumo };
return msg;"""

JS_PARAR = r"""const R = flow.get('dpb_run');
if (R && R.rodando) { R.parar = true; msg.payload = { ok: true, mensagem: 'parando: termina o passo atual e fecha a janela' }; }
else msg.payload = { ok: false, mensagem: 'nao ha rodada em andamento' };
return msg;"""

JS_AOVIVO = r"""// GET .../ao-vivo?e=<proxima escrita>&l=<proxima leitura>: devolve SO o que e novo (ate 500 linhas) para o trace da pagina
const R = flow.get('dpb_run'); const q = (msg.req && msg.req.query) || {};
if (!R || !R.t0) { msg.payload = { rodando: !!(R && R.rodando), pronto: false, agora: Date.now() }; return msg; }
let e = Math.max(0, parseInt(q.e) || 0), l = Math.max(0, parseInt(q.l) || 0), reset = false;
if (e > R.escritas.length) { e = 0; reset = true; } if (l > R.leituras.length) { l = 0; reset = true; }
const ws = R.escritas.slice(e, e + 500), ls = R.leituras.slice(l, l + 500);
msg.payload = { rodando: R.rodando, pronto: true, agora: Date.now(), t0: R.t0, vars: R.vars, cfg: R.cfg, alvo: R.alvo, conexao: R.conexao, reset, eN: e + ws.length, lN: l + ls.length,
  escritas: ws.map(w => ({ i: w.i, nome: w.nome, alvo: w.alvo, t: w.t - R.t0 })), leituras: ls.map(r => ({ t: r.t - R.t0, v: r.v.join('') })) };
return msg;"""

JS_CSV = r"""// GET .../csv?tipo=escritas|leituras
const R = flow.get('dpb_run');
if (!R || !R.fim) { msg.statusCode = 409; msg.headers = { 'Content-Type': 'application/json' }; msg.payload = { erro: 'rodada ainda nao terminou (GET .../status)' }; return msg; }
const tipo = (msg.req && msg.req.query && msg.req.query.tipo) || 'escritas';
const iso = t => new Date(t).toISOString();
let L = [];
if (tipo === 'leituras') {
  L.push(['tMs', 'iso'].concat(R.vars).join(','));
  for (const r of R.leituras) L.push([r.t - R.t0, iso(r.t)].concat(r.v).join(','));
} else {
  L.push('i,nome,byte,bit,alvo,tMs,iso,classe,tOkMs,nLeituras,erro,alvo_banco,conexao,padrao,intervaloMs,rotulo,sbMs');
  for (const w of R.escritas) { const m = /^b(\d+)_(\d)$/.exec(w.nome);
    L.push([w.i, w.nome, m[1], m[2], w.alvo, w.t - R.t0, iso(w.t), w.classe || '', w.tOkMs == null ? '' : w.tOkMs, w.nLeituras || 0, (w.erro || '').replace(/,/g, ';'), R.alvo, R.conexao, R.cfg.padrao, R.cfg.intervaloMs, R.cfg.rotulo, w.sbMs == null ? '' : w.sbMs].join(',')); }
}
msg.headers = { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="diag_perda_bit_' + R.alvo + '_' + R.conexao + '_' + tipo + '.csv"' };
msg.payload = L.join('\n') + '\n'; return msg;"""


def var_table(alvo, nb):
    vt = []
    for b in range(nb):
        for i in range(8):
            db = DBSCR if alvo == 'scratch' else 3000
            vt.append({'name': 'b%d_%d' % (b, i), 'addr': 'DB%d,X%d.%d' % (db, b, i)})
    return vt


def gera(alvo, con):
    nome = 'diag-perda-bit-%s-%s-v0.9' % (alvo, con); dst = os.path.join(FL, nome + '.json')
    if os.path.exists(dst): print('ja existe (mantido):', nome); return
    p = 'dpb_%s%s_' % (alvo[0], con[0]); nb = 4   # real: bytes 0-1 = CbLigar1..16 (escrita), bytes 2-3 = Ligada1..16 (retorno do contator, so leitura)
    url = '/api/diag/perda-bit/%s-%s/' % (alvo, con)
    db = 'DB%d (DB de teste, sem logica do PLC)' % DBSCR if alvo == 'scratch' else 'DB3000 X0.0..X1.7 (CbLigar1..16 REAIS: o programa do PLC esta ativo; carga DESACOPLADA)'
    info = ('v0.9 (03/12/2026) - DIAGNOSTICO da perda de ~7 %% do 1o envio de um bit. Roda no PC BT2 (bancada) com o banco sem uso e a carga DESACOPLADA; nao rodar durante ensaio. Importe SO esta aba e apague ao terminar (o `s7 in` le o PLC o tempo todo).\n\n'
            'Alvo: %s.\nConexao: %s.\n\n'
            'USO MAIS FACIL: abra no navegador do PC BT2  http://localhost:1880%spagina  (botao Iniciar, progresso, baixa o arquivo para enviar).\nPor rotas: POST %sNOME/iniciar (corpo JSON opcional: n, intervaloMs, jitterMs, janelaMs, padrao um_bit|mesmo_byte|bytes_diferentes, byte, bit, rotulo) -> GET .../status -> GET .../csv?tipo=escritas e ?tipo=leituras -> python3 analisa_perda_bit_v0.9.py.\n'
            'Roteiro e leitura dos resultados: docs/bt2/ensaio/diag_perda_bit_roteiro_v0.9.md.') % (
            db, 'escrita e leitura na MESMA conexao S7 (como a producao)' if con == 'unica' else 'escrita numa conexao e leitura em OUTRA (a conexao de escrita nao tem leitura ciclica)', url, url)
    info = info.replace('NOME/', '')
    F = []
    def no(t, id_, x, y, **kw):
        d = {'id': p + id_, 'type': t, 'z': p + 'tab', 'x': x, 'y': y}; d.update(kw); F.append(d); return d
    F.append({'id': p + 'tab', 'type': 'tab', 'label': 'Diag perda de bit (%s, %s) v0.9' % (alvo, con), 'disabled': False, 'info': info})
    no('comment', 'nota', 200, 40, name='Diag perda de bit (%s, %s) v0.9 - PC BT2, carga DESACOPLADA - leia o info (icone i)' % (alvo, con), info=info, wires=[])
    ep = {'transport': 'iso-on-tcp', 'address': '${PLC_IP}', 'port': '102', 'rack': '0', 'slot': '1', 'localtsaphi': '01', 'localtsaplo': '00', 'remotetsaphi': '01', 'remotetsaplo': '00',
          'connmode': 'rack-slot', 'adapter': '', 'busaddr': '2', 'timeout': '2000', 'vartable': var_table(alvo, nb)}
    no('s7 endpoint', 'ep_w', 0, 0, name='PLC de Ensaio (1515) - escrita', cycletime='200', info='Conexao S7 de ESCRITA do diagnostico. Endereco vem da variavel PLC_IP.', **ep)
    F[-1].pop('z', None); F[-1].pop('x', None); F[-1].pop('y', None)
    rd = p + 'ep_w'
    if con == 'separada':
        no('s7 endpoint', 'ep_r', 0, 0, name='PLC de Ensaio (1515) - leitura (outra conexao)', cycletime='100', info='Conexao S7 SO de LEITURA (ciclo 100 ms). Separada da de escrita para testar colisao de pedidos na mesma conexao.', **ep)
        F[-1].pop('z', None); F[-1].pop('x', None); F[-1].pop('y', None); rd = p + 'ep_r'
    def http(id_, met, sufixo, y, alvo_fn, desc):
        no('http in', id_, 160, y, name='%s %s%s' % (met.upper(), url, sufixo), url=url + sufixo, method=met, upload=False, swaggerDoc='', info=desc + '\n\n**Envia para:** ' + alvo_fn, wires=[[p + id_ + '_f']])
    def fn(id_, nm, x, y, code, outs, info, wires):
        no('function', id_, x, y, name=nm, func=code, outputs=outs, timeout=0, noerr=0, initialize='', finalize='', libs=[], info=info, wires=wires)
    resp = lambda id_, y, ct, nm: no('http response', id_, 900, y, name=nm, statusCode='', headers={'Content-Type': ct} if ct else {}, info='Devolve a resposta HTTP ao chamador.', wires=[])
    # pagina HTML (mesma origem do Node-RED: sem CORS, o navegador manda o Origin certo)
    html = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'diag_perda_bit_pagina_v0.7.html'), encoding='utf8').read()
    http('in_pg', 'get', 'pagina', 400, 'pagina', 'Pagina HTML do diagnostico: botao Iniciar, progresso, tabela de resultados e download do arquivo para enviar. Abra no navegador do PC BT2.')
    F[-1]['wires'] = [[p + 'pg_tpl']]
    no('template', 'pg_tpl', 420, 400, name='pagina HTML', field='payload', fieldType='msg', format='html', syntax='plain', template=html, output='str', info='Texto fixo da pagina (sintaxe plain: nao interpreta chaves duplas).', wires=[[p + 'r_html']])
    resp('r_html', 400, 'text/html; charset=utf-8', 'resposta HTML')
    # iniciar
    http('in_ini', 'post', 'iniciar', 100, 'roda a rodada', 'Inicia a rodada (corpo JSON opcional). Responde 202 na hora; a rodada segue em segundo plano. 409 se ja houver uma rodando.')
    fn('in_ini_f', 'roda a rodada', 420, 100, JS_RUN.replace('__NB__', str(nb)).replace('__WB__', str(2 if alvo == 'real' else nb)).replace('__ALVO__', alvo).replace('__CON__', con), 2,
       'Sequencia: zera os bits do padrao -> escreve 1 bit por vez (alternando 1/0), um pedido S7 por bit, intervalo + jitter aleatorio (varia a fase em relacao ao ciclo do PLC) -> fecha a janela -> calcula o resumo.\n**Saida 1:** s7 out. **Saida 2:** resposta HTTP.', [[p + 's7_w'], [p + 'r_json']])
    no('s7 out', 's7_w', 700, 100, endpoint=p + 'ep_w', variable='', name='escreve 1 bit', info='Grava 1 bit (msg.variable, msg.payload). Erros vao para o no catch.', wires=[])
    resp('r_json', 160, 'application/json', 'resposta JSON')
    # status / parar / csv
    http('in_st', 'get', 'status', 220, 'status', 'Progresso e resumo da rodada.'); fn('in_st_f', 'status', 420, 220, JS_STATUS, 1, 'Le o estado da rodada no contexto do fluxo.', [[p + 'r_json']])
    http('in_av', 'get', 'ao-vivo', 580, 'ao vivo', 'Dados novos da rodada para o trace da pagina (parametros e= e l=: proximos indices).'); fn('in_av_f', 'ao vivo', 420, 580, JS_AOVIVO, 1, 'Devolve so escritas e leituras novas desde os indices pedidos.', [[p + 'r_json']])
    http('in_pa', 'post', 'parar', 280, 'parar', 'Interrompe a rodada apos o passo atual.'); fn('in_pa_f', 'parar', 420, 280, JS_PARAR, 1, 'Marca parar=true.', [[p + 'r_json']])
    http('in_csv', 'get', 'csv', 340, 'csv', 'CSV da rodada: ?tipo=escritas (uma linha por escrita com a classe) ou ?tipo=leituras (todas as leituras do PLC com o instante).')
    fn('in_csv_f', 'monta csv', 420, 340, JS_CSV, 1, 'Monta o CSV com o cabecalho e o nome do arquivo.', [[p + 'r_csv']])
    resp('r_csv', 340, '', 'resposta CSV')
    # coleta de leitura + erro
    no('s7 in', 's7_r', 160, 440, endpoint=rd, mode='all', variable='', diff=False, name='le o DB de teste (todas)', info='Le todas as variaveis do diagnostico (modo all) na conexao %s. Cada leitura vai para o no de coleta.' % ('de escrita (mesma conexao)' if con == 'unica' else 'SEPARADA de leitura'), wires=[[p + 'coleta']])
    fn('coleta', 'guarda a leitura', 420, 440, JS_COLETA, 1, 'Guarda instante + valor de todos os bits enquanto a rodada esta ativa (ate 200 mil linhas).', [[]])
    no('catch', 'catch', 160, 520, name='erro de escrita', scope=[p + 's7_w'], uncaught=False, info='Captura erro explicito do no S7 de escrita.', wires=[[p + 'erro']])
    fn('erro', 'registra o erro', 420, 520, JS_ERRO, 1, 'Liga o erro ao passo (_dpbi) da rodada.', [[]])
    # ordem: endpoints primeiro nao importa; remove campos 'z' em endpoints (config nodes)
    json.dump(F, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', nome, len(F), 'nos')


for a in ('scratch', 'real'):
    for c in ('unica', 'separada'): gera(a, c)

# v0.9: UM arquivo com as 4 abas (so a 1a ativa; as outras vem DESATIVADAS: uma aba desativada nao le o PLC). Importe 1 vez e va ativando uma por vez.
dst = os.path.join(FL, 'diag-perda-bit-todas-v0.9.json')
if os.path.exists(dst): print('ja existe (mantido): diag-perda-bit-todas-v0.9')
else:
    todos = []
    for k, (a, c) in enumerate([('scratch', 'unica'), ('scratch', 'separada'), ('real', 'unica'), ('real', 'separada')]):
        nos = json.load(open(os.path.join(FL, 'diag-perda-bit-%s-%s-v0.9.json' % (a, c)), encoding='utf8'))
        for n in nos:
            if n['type'] == 'tab' and k > 0: n['disabled'] = True
        todos += nos
    json.dump(todos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok diag-perda-bit-todas-v0.9', len(todos), 'nos (abas 2 a 4 desativadas)')
