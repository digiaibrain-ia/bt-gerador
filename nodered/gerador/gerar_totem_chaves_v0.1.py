#!/usr/bin/env python3
"""gerar_totem_chaves_v0.1.py — gera nodered/flows/bt2/totem-chaves-api-v0.1.json a partir dos fluxos de producao chaves-56/400-api-v3.19.

PARA QUE SERVE (leigo): o totem (PC touch) precisa de um "Node-RED proprio" para testar o caminho completo (tela -> fluxo -> DB do PLC -> bloco do PLC -> resposta)
SEM encostar nos DBs de producao (DB3000/3100) e sem depender do PC BT2. Este script copia os fluxos ja testados (v3.19: fila, idempotencia, guarda D3, confirmacao
pela releitura) e troca SO o que e preciso: o numero dos DBs, o IP do PLC e os nomes internos. A logica e as rotas HTTP ficam IDENTICAS (a tela nao muda).

TROCAS
  DB3000 -> DB3950 · DB3002 -> DB3952   (BC56)      DB3100 -> DB3960 · DB3102 -> DB3962   (BC400)     [mesmos offsets: os DBs de teste sao copias do layout]
  ${PLC_IP} -> ${PLC_TOTEM_IP}   (variavel do PROCESSO do Node-RED do totem; se este arquivo for importado por engano no Node-RED do PC BT2 a variavel nao existe e o S7 nao conecta)
  ids/contextos chv56_ -> tot56_ , chv400_ -> tot400_   (nao colide com os fluxos de producao se alguem importar os dois no mesmo Node-RED)
  campo "flow" das respostas: 'chaves-v2.x' -> 'totem-chaves-v2.x'   (a tela do totem RECUSA a rota de teste se a resposta nao vier de um fluxo "totem-")
O QUE NAO FAZ: nao altera os arquivos de producao; nao grava IP; nao fala com PLC.
USO: python3 nodered/gerador/gerar_totem_chaves_v0.1.py        (saida: nodered/flows/bt2/totem-chaves-api-v0.1.json)
"""
import json, re, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[2]
FL = R / 'nodered/flows/bt2'
BANCOS = {'56': {'src': 'chaves-56-api-v3.19.json', 'db': {3000: 3950, 3002: 3952}},
          '400': {'src': 'chaves-400-api-v3.19.json', 'db': {3100: 3960, 3102: 3962}}}
PROD_DBS = [3000, 3002, 3100, 3102]
saida = []
for id_, cfg in BANCOS.items():
    texto = (FL / cfg['src']).read_text(encoding='utf-8')
    for velho, novo in cfg['db'].items():
        texto = re.sub(r'(?<![0-9A-Za-z])(DB|db)%d(?!\d)' % velho, lambda m, n=novo: m.group(1) + str(n), texto)
    texto = texto.replace('${PLC_IP}', '${PLC_TOTEM_IP}')
    texto = texto.replace('chv%s_' % id_, 'tot%s_' % id_)
    texto = re.sub(r"'chaves-v2\.(\d)'", r"'totem-chaves-v2.\1'", texto)
    fluxo = json.loads(texto)
    for n in fluxo:
        if n.get('type') == 'tab': n['label'] = 'TOTEM · Chaves BC%s (DB de teste) v0.1' % id_
        if n.get('type') == 's7 endpoint': n['name'] = 'PLC do TOTEM (DB de teste)'
    tab = next(n for n in fluxo if n['type'] == 'tab')
    fluxo.append({'id': 'tot%s_aviso' % id_, 'type': 'comment', 'z': tab['id'], 'name': 'TOTEM — DB DE TESTE (copia do fluxo v3.19, DBs %s)' % ' e '.join(str(v) for v in cfg['db'].values()),
                  'info': 'Gerado por nodered/gerador/gerar_totem_chaves_v0.1.py. Mesmas rotas e regras do fluxo de producao v3.19; escreve SO nos DBs de teste do totem. '
                          'O bloco fb95x_totemEco do PLC copia o comando (cb) para o retorno (sb). Variavel de ambiente do processo: PLC_TOTEM_IP. Nao importar no Node-RED do PC BT2.',
                  'x': 220, 'y': 20, 'wires': []})
    saida += fluxo
# ---- verificacoes: nada de producao pode sobrar
txt = json.dumps(saida)
erros = []
for db in PROD_DBS:
    if re.search(r'(DB%d,|db%d_)' % (db, db), txt): erros.append('sobrou endereco/nome do DB%d de producao' % db)   # so enderecos e nomes (texto de comentario pode citar)
if '${PLC_IP}' in txt: erros.append('sobrou ${PLC_IP}')
if re.search(r'chv(56|400)_', txt): erros.append('sobrou id chv')
ids = [n['id'] for n in saida]
if len(ids) != len(set(ids)): erros.append('ids duplicados')
if not all(i.startswith(('tot56_', 'tot400_')) for i in ids): erros.append('id fora do prefixo tot')
if re.search(r'(?<![\w.])\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\w.])', txt.replace('127.0.0.1', '')): erros.append('IP no fluxo (IPs nao vao ao Git)')
if erros: sys.exit('ERRO: ' + '; '.join(erros))
dest = FL / 'totem-chaves-api-v0.1.json'
dest.write_text(json.dumps(saida, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Gerado:', dest.relative_to(R), len(saida), 'nos')
