#!/usr/bin/env python3
"""gerar_lote_janela_v0.1.py — janela de confirmacao MAIOR para o COMANDO EM LOTE (01/12/2026)

PARA QUE SERVE (leigo): o comando em lote liga/desliga varias chaves de uma vez e depois confere, numa leitura so, se o PLC aplicou todas. Esse conferir esperava no maximo 2 s
(a mesma espera de uma chave so). Um lote escreve varios bits e o PLC/ET200 pode demorar mais; passando de 2 s a resposta virava 504 "sem confirmacao" e as chaves entravam em
quarentena por 10 s, mesmo que o PLC fosse aplicar. O Reginaldo pediu mais tempo na verificacao do lote ("o tempo de resposta das chaves nao precisa ser tao minimo", e a mesma ideia
pode valer para a telemetria Modbus/TCP — a telemetria NAO foi mexida: nao ha evidencia de lentidao nela nos logs).
O QUE MUDA: SO a rota LOTE passa a esperar CONF_JANELA_LOTE_MS (padrao 6000 ms). As outras rotas continuam com CONF_JANELA_MS (2000 ms). Variavel nova na aba (editavel no Node-RED).
COMO (tecnico): le o fluxo mais novo de cada banco e grava a versao seguinte (a anterior fica intacta):
  chaves-56 v3.13 -> v3.14 | chaves-400 v3.12 -> v3.13 | chaves-550 v1.13 -> v1.14 | chaves-595 v1.13 -> v1.14
  1) no 'confere leitura x escrita': JANELA = (rota LOTE ? CONF_JANELA_LOTE_MS || 6000 : CONF_JANELA_MS || 2000); o texto do 504 continua dizendo quantos ms esperou;
  2) variavel de ambiente CONF_JANELA_LOTE_MS = 6000 na aba, logo depois de CONF_JANELA_MS;  3) rotulo e informacao da aba.
TRAVAS: a janela do lote TEM que ser menor que o watchdog do fluxo (8 s: depois dele a resposta vira 503 "timeout") e que o tempo limite do POST da tela (10 s); o gerador confere e para se nao for.
Falha de ancora (texto que nao bate) ou arquivo de destino ja existente => para e nada e gravado.
USO: python3 nodered/gerador/gerar_lote_janela_v0.1.py        (REGRA do projeto: versao nova; nunca sobrescreve a anterior)
"""
import json, os, re, sys

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLUXOS = os.path.join(RAIZ, 'nodered', 'flows', 'bt2')
DATA = '01/12/2026'
JANELA_LOTE_MS = 6000
LIMITE_POST_TELA_MS = 10000   # chFetchRaw (medidor): POST aborta em 10 s
PARES = [('chaves-56-api-v3.13', 'chaves-56-api-v3.14', 'chv56'), ('chaves-400-api-v3.12', 'chaves-400-api-v3.13', 'chv400'),
         ('chaves-550-api-v1.13', 'chaves-550-api-v1.14', 'chv550'), ('chaves-595-api-v1.13', 'chaves-595-api-v1.14', 'chv595')]
ANTES = "const JANELA = Number(env.get('CONF_JANELA_MS')) || 2000;"
DEPOIS = ("// v%s: o LOTE espera mais (varios bits escritos, PLC/ET200 podem demorar); as outras rotas seguem com CONF_JANELA_MS. Tem que ficar abaixo do watchdog (8 s) e do tempo limite do POST da tela (10 s).\n"
          "const JANELA = (ctx.rota === 'LOTE') ? (Number(env.get('CONF_JANELA_LOTE_MS')) || " + str(JANELA_LOTE_MS) + ") : (Number(env.get('CONF_JANELA_MS')) || 2000);")


def gera(de, para, pref):
    org, dst = os.path.join(FLUXOS, de + '.json'), os.path.join(FLUXOS, para + '.json')
    if os.path.exists(dst):
        sys.exit('JA EXISTE (nao sobrescrevo): ' + dst)
    nos = json.load(open(org, encoding='utf8'))
    tab = next(n for n in nos if n['type'] == 'tab')
    wd = next(n for n in nos if n['type'] == 'trigger' and 'watchdog' in (n.get('name') or ''))
    assert int(wd['duration']) > JANELA_LOTE_MS, 'a janela do lote (%d ms) tem que ser menor que o watchdog (%s ms)' % (JANELA_LOTE_MS, wd['duration'])
    assert LIMITE_POST_TELA_MS > JANELA_LOTE_MS
    conf = [n for n in nos if n.get('name') == 'confere leitura x escrita']
    assert len(conf) == 1 and conf[0]['id'] == pref + '_confere', 'no confere nao encontrado em ' + de
    f = conf[0]['func']
    assert f.count(ANTES) == 1, 'ancora da janela nao bate em ' + de
    vcurta = re.search(r'v\d+\.\d+', para.replace('chaves-', '').replace('-api-', ' ')).group(0)
    conf[0]['func'] = f.replace(ANTES, DEPOIS % vcurta)
    env = tab.get('env') or []
    assert not any(e['name'] == 'CONF_JANELA_LOTE_MS' for e in env)
    i = next(k for k, e in enumerate(env) if e['name'] == 'CONF_JANELA_MS')
    env.insert(i + 1, {'name': 'CONF_JANELA_LOTE_MS', 'value': str(JANELA_LOTE_MS), 'type': 'num'}); tab['env'] = env
    tab['label'] = re.sub(r'v\d+\.\d+', vcurta, tab['label'])
    tab['info'] = ('%s (%s) - janela de confirmacao do LOTE de %d ms (variavel CONF_JANELA_LOTE_MS; as outras rotas seguem com CONF_JANELA_MS = 2000 ms). Nada mais mudou em relacao a %s.\n\n'
                   % (vcurta, DATA, JANELA_LOTE_MS, de)) + (tab.get('info') or '')
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n')
    print('ok', para)


if __name__ == '__main__':
    for de, para, pref in PARES:
        if not os.path.exists(os.path.join(FLUXOS, de + '.json')):
            sys.exit('falta ' + de)
    for de, para, pref in PARES:
        gera(de, para, pref)
