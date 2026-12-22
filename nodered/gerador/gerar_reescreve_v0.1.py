#!/usr/bin/env python3
"""gerar_reescreve_v0.1.py — REESCRITA do comando de chave quando a leitura de volta nao confere (01/12/2026)

PARA QUE SERVE (leigo): no teste de bancada (1.10.237, 56 passos) 8 comandos de chave "se perderam": o Node-RED escreveu, o PLC aceitou a escrita (nenhum erro), mas o bit
da chave nao ficou ligado/desligado. O fluxo so ficava LENDO ate o fim da janela (2 s; lote 6 s) e respondia 504. Repetido sozinho depois, o mesmo comando pegava (8 de 8).
Agora o fluxo REESCREVE o mesmo comando (mesmo valor, so as chaves que nao conferiram) se a leitura nao bater em 800 ms, ate 2 vezes, ainda dentro da janela. E idempotente:
escrever "ligar" numa chave que ja esta ligada nao muda nada. Se nem assim pegar, o 504 e a quarentena continuam exatamente como antes.
E o fluxo agora CONTA e REGISTRA quantas reescritas foram necessarias (campo "reescritas" na resposta e "reescritas=N" no log /api/logs), para a bancada dizer se a segunda
escrita pega (=> escrita perdida no caminho) ou nao (=> o PLC desfaz o bit: ver FB100/FB101).
O QUE MUDA (so rotas LIGAR e LOTE; as demais ficam como estao):
  1) 'monta escritas por variavel': nova fase _fase='reescreve' (monta de novo o mesmo comando e escreve so as variaveis que faltam);
  2) 'confere leitura x escrita': dentro da janela, se passou REESCREVE_APOS_MS desde a ultima escrita e ainda ha reescritas, pede a fase acima; a resposta 200 traz "reescritas" quando > 0;
  3) 'responde': o log guarda reescritas=N;
  4) variaveis novas na aba: REESCREVE_APOS_MS (800) e REESCREVE_MAX (2; 0 desliga a funcao); rotulo e informacao da aba.
TRAVAS: a janela total (CONF_JANELA_MS / CONF_JANELA_LOTE_MS) e o watchdog (8 s) nao mudam. Falha de ancora ou arquivo de destino existente => para e nada e gravado.
USO: python3 nodered/gerador/gerar_reescreve_v0.1.py   (REGRA do projeto: versao nova; nunca sobrescreve a anterior)
"""
import json, os, re, sys

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLUXOS = os.path.join(RAIZ, 'nodered', 'flows', 'bt2')
DATA = '01/12/2026'
PARES = [('chaves-56-api-v3.14', 'chaves-56-api-v3.15', 'chv56'), ('chaves-400-api-v3.13', 'chaves-400-api-v3.14', 'chv400'),
         ('chaves-550-api-v1.14', 'chaves-550-api-v1.15', 'chv550'), ('chaves-595-api-v1.14', 'chaves-595-api-v1.15', 'chv595')]

MONTA_ANTES = "// fase 2 do SALVAR: despulsa (Salvar=false), depois de confirmado o SetupOk na fase 1\nif (msg._fase === 'despulsa') {"
MONTA_NOVO = """// v%(v)s REESCRITA: a leitura de volta nao conferiu dentro da janela; escreve DE NOVO o mesmo comando (so as chaves que faltam). Idempotente: mesmo valor.
if (msg._fase === 'reescreve') {
  const ctx = flow.get('%(p)s_ctx');
  if (!ctx || ctx.reqId !== msg._reqId || (ctx.rota !== 'LIGAR' && ctx.rota !== 'LOTE')) return null;
  const falta = Array.isArray(msg._falta) ? msg._falta : [];
  const w = [];
  if (ctx.rota === 'LIGAR') w.push({ variable: 'CbLigar' + ctx.esp.indice, payload: !!ctx.esp.v });
  else {
    for (const i of ctx.esp.lote.desligar) if (falta.includes(i)) w.push({ variable: 'CbLigar' + i, payload: false });   // desligar primeiro (seguranca)
    for (const i of ctx.esp.lote.ligar) if (falta.includes(i)) w.push({ variable: 'CbLigar' + i, payload: true });
  }
  if (!w.length) return null;
  for (const x of w) x._reqId = ctx.reqId;   // erro explicito de escrita continua virando 500 definitivo
  ctx.reesc = (ctx.reesc || 0) + 1; ctx.tUltEscr = Date.now(); ctx.fase = 'escreve'; ctx.lerAgora = false;
  flow.set('%(p)s_ctx', ctx);
  return [w, { payload: null, _reqId: ctx.reqId }, null];   // escreve -> espera 450 ms -> le -> confere (mesmo caminho da escrita normal)
}

""" + MONTA_ANTES

NC_ANTES = """const nc = (corpo) => {
  if (Date.now() - (ctx.t0 || 0) < JANELA) { ctx.lerAgora = false; flow.set('%(p)s_ctx', ctx); return [null, null, { _reqId: ctx.reqId, payload: null }]; }"""
NC_NOVO = """// v%(v)s REESCRITA (so LIGAR e LOTE): se a leitura nao bate ha mais de REESCREVE_APOS_MS desde a ultima escrita, escreve o mesmo comando de novo (ate REESCREVE_MAX vezes), ainda dentro da janela.
const REESC_APOS = Number(env.get('REESCREVE_APOS_MS')), REESC_MAX = Number(env.get('REESCREVE_MAX'));
const podeReesc = (falta) => (ctx.rota === 'LIGAR' || ctx.rota === 'LOTE') && falta && falta.length && (ctx.reesc || 0) < (isFinite(REESC_MAX) ? REESC_MAX : 2)
  && Date.now() - (ctx.tUltEscr || ctx.t0 || 0) >= (isFinite(REESC_APOS) && REESC_APOS > 0 ? REESC_APOS : 800);
const nc = (corpo, falta) => {
  if (Date.now() - (ctx.t0 || 0) < JANELA) {
    if (podeReesc(falta)) { ctx.lerAgora = false; flow.set('%(p)s_ctx', ctx); return [{ _fase: 'reescreve', _reqId: ctx.reqId, _falta: falta, payload: null }, null, null]; }
    ctx.lerAgora = false; flow.set('%(p)s_ctx', ctx); return [null, null, { _reqId: ctx.reqId, payload: null }];
  }"""
LIG_ANTES = "return ok ? fim(200, { ok: true }) : nc({ ok: false, erro: 'leitura de volta nao conferiu: cbLigar[' + ctx.esp.indice + ']' });"
LIG_NOVO = "return ok ? fim(200, ctx.reesc ? { ok: true, reescritas: ctx.reesc } : { ok: true }) : nc({ ok: false, erro: 'leitura de volta nao conferiu: cbLigar[' + ctx.esp.indice + ']', reescritas: ctx.reesc || 0 }, [ctx.esp.indice]);"
LOTE_ANTES = "return falta.length ? nc({ ok: false, erro: 'leitura de volta nao conferiu: cbLigar[' + falta.join(',') + ']' }) : fim(200, { ok: true, ligadas: l.ligar, desligadas: l.desligar });"
LOTE_NOVO = "return falta.length ? nc({ ok: false, erro: 'leitura de volta nao conferiu: cbLigar[' + falta.join(',') + ']', reescritas: ctx.reesc || 0 }, falta) : fim(200, Object.assign({ ok: true, ligadas: l.ligar, desligadas: l.desligar }, ctx.reesc ? { reescritas: ctx.reesc } : {}));"
RESP_ANTES = "dado: _ctx.esp ? JSON.stringify(_ctx.esp) : ''"
RESP_NOVO = "dado: (_ctx.esp ? JSON.stringify(_ctx.esp) : '') + (_ctx.reesc ? ' reescritas=' + _ctx.reesc : '')"


def troca(texto, antes, novo, onde):
    assert texto.count(antes) == 1, 'ancora nao bate (%s): %s' % (onde, antes[:60])
    return texto.replace(antes, novo)


def gera(de, para, pref):
    org, dst = os.path.join(FLUXOS, de + '.json'), os.path.join(FLUXOS, para + '.json')
    if os.path.exists(dst):
        sys.exit('JA EXISTE (nao sobrescrevo): ' + dst)
    nos = json.load(open(org, encoding='utf8')); por = {n['id']: n for n in nos}
    vcurta = re.search(r'v\d+\.\d+', para.replace('chaves-', '').replace('-api-', ' ')).group(0); dic = {'v': vcurta[1:], 'p': pref}
    m, c, r = por[pref + '_monta'], por[pref + '_confere'], por[pref + '_responde']
    m['func'] = troca(m['func'], MONTA_ANTES, MONTA_NOVO % dic, 'monta')
    cf = troca(c['func'], NC_ANTES % dic, NC_NOVO % dic, 'confere nc')
    cf = troca(cf, LIG_ANTES, LIG_NOVO, 'confere LIGAR'); cf = troca(cf, LOTE_ANTES, LOTE_NOVO, 'confere LOTE'); c['func'] = cf
    r['func'] = troca(r['func'], RESP_ANTES, RESP_NOVO, 'responde')
    tab = next(n for n in nos if n['type'] == 'tab'); env = tab.get('env') or []
    assert not any(e['name'] in ('REESCREVE_APOS_MS', 'REESCREVE_MAX') for e in env)
    i = next(k for k, e in enumerate(env) if e['name'] == 'CONF_JANELA_LOTE_MS')
    env[i + 1:i + 1] = [{'name': 'REESCREVE_APOS_MS', 'value': '800', 'type': 'num'}, {'name': 'REESCREVE_MAX', 'value': '2', 'type': 'num'}]; tab['env'] = env
    tab['label'] = re.sub(r'v\d+\.\d+', vcurta, tab['label'])
    tab['info'] = ('%s (%s) - REESCRITA do comando (ligar/desligar uma chave e LOTE): se a leitura de volta nao confere em REESCREVE_APOS_MS (800 ms), escreve o mesmo comando de novo, ate REESCREVE_MAX (2) vezes, '
                   'dentro da mesma janela de confirmacao. Registra "reescritas" na resposta e no log. REESCREVE_MAX = 0 desliga. Nada mais mudou em relacao a %s.\n\n' % (vcurta, DATA, de)) + (tab.get('info') or '')
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n')
    print('ok', para)


if __name__ == '__main__':
    for de, para, pref in PARES:
        if not os.path.exists(os.path.join(FLUXOS, de + '.json')):
            sys.exit('falta ' + de)
    for de, para, pref in PARES:
        gera(de, para, pref)
