#!/usr/bin/env python3
"""gerar_guarda_patamar_v0.1.py — fluxos de chaves recusam LIGAR quando o PATAMAR esta conduzido pelo PLC (fase 2) · 02/12/2026

PARA QUE SERVE (leigo): com o Patamar ativo no PLC (FB106) so o PLC liga chave; se o HTML/Node-RED mandasse "ligar" ao mesmo tempo, haveria dois donos da mesma chave. Agora as rotas de LIGAR e de LOTE
com chaves a ligar respondem 409 "PATAMAR_NO_PLC". DESLIGAR continua sempre permitido (seguranca). Sem o fluxo do Patamar (ou com ativo=false) nada muda.
COMO: le o global 'patamar_ativo_<banco>' ({ativo, ts}) publicado pelo fluxo patamar-plc-api (vale se a leitura tem menos de 3 s).
Versoes: chaves-56 v3.16 -> v3.17 | chaves-400 v3.15 -> v3.16 | chaves-550 v1.16 -> v1.17 | chaves-595 v1.16 -> v1.17 (550/595 ainda nao tem Patamar no PLC: o global nunca existe e nada muda).
USO: python3 nodered/gerador/gerar_guarda_patamar_v0.1.py   (nunca sobrescreve a versao anterior)
"""
import json, os, re, sys
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLUXOS = os.path.join(RAIZ, 'nodered', 'flows', 'bt2'); DATA = '02/12/2026'
PARES = [('chaves-56-api-v3.16', 'chaves-56-api-v3.17', 'chv56', '56'), ('chaves-400-api-v3.15', 'chaves-400-api-v3.16', 'chv400', '400'),
         ('chaves-550-api-v1.16', 'chaves-550-api-v1.17', 'chv550', '550'), ('chaves-595-api-v1.16', 'chaves-595-api-v1.17', 'chv595', '595')]
GUARDA = ("// v%(v)s (02/12/2026): com o Patamar conduzido pelo PLC (global patamar_ativo_%(b)s) so o PLC liga chave; desligar continua permitido (seguranca)\n"
          "{ const _pa = global.get('patamar_ativo_%(b)s'); if (%(cond)s && _pa && _pa.ativo === true && Date.now() - _pa.ts < 3000) { msg.statusCode = 409; msg.payload = { ok: false, codigo: 'PATAMAR_NO_PLC', erro: 'o Patamar esta conduzido pelo PLC no BC%(b)s: use /api/patamar/%(b)s (desligar chave continua permitido)' }; return [null, msg]; } }\n")
def troca(t, a, b, onde):
    assert t.count(a) == 1, 'ancora nao bate (%s)' % onde
    return t.replace(a, b)
def gera(de, para, pref, b):
    org, dst = os.path.join(FLUXOS, de + '.json'), os.path.join(FLUXOS, para + '.json')
    if os.path.exists(dst): sys.exit('JA EXISTE: ' + dst)
    nos = json.load(open(org, encoding='utf8')); por = {n['id']: n for n in nos}
    v = re.search(r'v\d+\.\d+', para.replace('chaves-', '').replace('-api-', ' ')).group(0); d = {'v': v[1:], 'b': b}
    l = por[pref + '_val_lig']; l['func'] = troca(l['func'], "if (b.ligar) {                       // desligar e sempre permitido (seguranca)", (GUARDA % dict(d, cond='b.ligar')) + "if (b.ligar) {                       // desligar e sempre permitido (seguranca)", 'valida ligar')
    o = por[pref + '_lote_valida']; o['func'] = troca(o['func'], "if (lig.length) {                    // desligar e sempre permitido (seguranca)", (GUARDA % dict(d, cond='lig.length > 0')) + "if (lig.length) {                    // desligar e sempre permitido (seguranca)", 'valida lote')
    tab = next(n for n in nos if n['type'] == 'tab'); tab['label'] = re.sub(r'v\d+\.\d+', v, tab['label'])
    tab['info'] = ('%s (%s) - recusa LIGAR e LOTE-ligar com 409 PATAMAR_NO_PLC quando o Patamar esta conduzido pelo PLC (global patamar_ativo_%s do fluxo patamar-plc-api). Desligar continua permitido. Nada mais mudou em relacao a %s.\n\n' % (v, DATA, b, de)) + (tab.get('info') or '')
    json.dump(nos, open(dst, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=4); open(dst, 'a').write('\n'); print('ok', para)
if __name__ == '__main__':
    for de, para, pref, b in PARES:
        if not os.path.exists(os.path.join(FLUXOS, de + '.json')): sys.exit('falta ' + de)
    for de, para, pref, b in PARES: gera(de, para, pref, b)
