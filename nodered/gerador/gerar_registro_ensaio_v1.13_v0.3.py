#!/usr/bin/env python3
"""10/12/2026 (v0.3 do gerador: psns tambem String[40]; v0.2: : TODAS as String[20] viram String[40] + os 3 campos novos; substitui a v1.12/DB v0.4, que nao foram aplicadas) - Gera nodered/flows/bt2/registro-ensaio-db2100-api-v1.13.json (de v1.10) e plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.5.db (do v0.2).
Nao sobrescreve; aborta se algum trecho esperado mudou. NADA e aplicado em producao: o pacote leva os arquivos, a aplicacao so com backup e OK do Reginaldo.
O QUE MUDA (DB2100 v0.5): (1) TODAS as String[20] viram String[40] (serie + 18 de equipamento): os OFFSETS mudam a partir de 'versao' (DB de 812 -> 1318 bytes);
(2) 3 campos novos no FIM do DB: psns String[40] (texto da plaqueta), pn String[40] (sem o M inicial), ns String[40] (sem o S). Os enderecos do vartable sao CALCULADOS do layout do DB.
DB v0.5 e fluxo v1.13 so funcionam JUNTOS. Unico leitor/escritor do DB2100 no projeto: este fluxo (o db53 e outro DB).
Fluxo v1.13: validador sanea os 3 (ASCII, maiusculas, sem espacos/*, tamanho), prep escreve em POST_PREEN (ANTES do flag preenchValido subir) e zera em POST_LIMPAR,
conf confere a leitura de volta e o GET snap devolve psns/pn/ns em 'preenchimento'. Cliente antigo (sem os campos) grava vazio = comportamento da v1.10.
Uso: python3 nodered/gerador/gerar_registro_ensaio_v1.13_v0.3.py"""
import json, os, datetime
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); FL = os.path.join(R, 'nodered', 'flows', 'bt2'); PL = os.path.join(R, 'plc', 'bt2', 'bancos_cargas')
ENT, SAI = os.path.join(FL, 'registro-ensaio-db2100-api-v1.10.json'), os.path.join(FL, 'registro-ensaio-db2100-api-v1.13.json')
DBE, DBS = os.path.join(PL, 'db2100_BancoTeste2_SnapManual_v0.2.db'), os.path.join(PL, 'db2100_BancoTeste2_SnapManual_v0.5.db')
assert os.path.exists(ENT) and not os.path.exists(SAI), SAI
assert os.path.exists(DBE) and not os.path.exists(DBS), DBS
NOVOS = [('psns', 40), ('pn', 40), ('ns', 40)]   # o endereco e CALCULADO do layout do DB (todas as String[20] viram String[40] e deslocam os offsets)
def layout(path):
    import re
    off = bit = 0; res = {}
    for l in open(path, encoding='utf-8'):
        m = re.match(r'\s+(\w+) : (Bool|Int|Real|String\[(\d+)\]);', l)
        if not m: continue
        n, t, sz = m.groups()
        if t == 'Bool':
            res[n] = ('X', off, bit); bit += 1
            if bit == 8: bit = 0; off += 1
            continue
        if bit: bit = 0; off += 1
        if off % 2: off += 1
        res[n] = (t if not sz else 'S', off, sz); off += {'Int': 2, 'Real': 4}.get(t, 0) + (int(sz) + 2 if sz else 0)
    return res, off
def troca(t, a, b, nome):
    assert t.count(a) == 1, 'trecho esperado 1x (%s): achei %d' % (nome, t.count(a)); return t.replace(a, b, 1)

SAN = ("// v1.13: PS/NS, PN e NS do Dados do ensaio (nao confia no cliente): ASCII, sem espacos e '*', Ø->0, maiusculas, no tamanho do campo do DB2100.\n"
       "const limpa = (v, n) => String(v == null ? '' : v).replace(/[\\s*]/g, '').replace(/[Øø∅]/g, '0').replace(/[^\\x20-\\x7E]/g, '?').toUpperCase().slice(0, n);\n"
       "campos.psns = limpa(campos.psns, 40); campos.pn = limpa(campos.pn, 40); campos.nsTexto = limpa(campos.nsTexto, 40);\n")

def main():
    # ---------------- DB ----------------
    t = open(DBE, encoding='utf-8').read()
    campos = ("\n      // ---- v0.5: Dados do ensaio (PS/NS, PN, NS) - acrescentados NO FIM do DB ----\n"
              "      psns : String[40];   // PS/NS completo lido da plaqueta (ex.: M9SGD40060019SDSWA00903)\n"
              "      pn : String[40];   // PN (antes do S do serial, sem o M inicial)\n"
              "      ns : String[40];   // NS (do S em diante, sem o S)\n")
    t = troca(t, "      etapa6Cronometro : Real;\n   END_STRUCT;", "      etapa6Cronometro : Real;\n" + campos + "   END_STRUCT;", 'db-fim')
    assert t.count('String[20]') == 19, t.count('String[20]'); t = t.replace('String[20]', 'String[40]')   # serie + 18 equipamentos (+ pn/ns ja nascem [40])
    t = troca(t, 'VERSION : 0.2', 'VERSION : 0.5', 'db-versao')
    t = troca(t, '//// PENDENCIA :', '//// v0.5 (10/12/2026): TODAS as String[20] viram String[40] (serie e equipamentos: OFFSETS MUDAM a partir de serie) e +psns[40], +pn[40], +ns[40] no FIM. Aplicar no PLC SO com backup e OK do Reginaldo; flow v1.13 logo depois.\n//// PENDENCIA :', 'db-nota')
    open(DBS, 'w', encoding='utf-8', newline='\n').write(t)
    # ---------------- Fluxo ----------------
    flow = json.load(open(ENT, encoding='utf-8')); d = {n['id']: n for n in flow}
    ep = d['reg_ep_bc']
    lay, fim = layout(DBS)[0], layout(DBS)[1]; novos = {a: ('DB2100,' + a) for a in ()}
    def end(nome):
        if nome == 'preenchNums': nome = 'frequenciaHz'
        m = __import__('re').match(r'^etapa(\d)(Perc|Vals)$', nome)
        if m: nome = 'etapa' + m.group(1) + ('EtapaPerc' if m.group(2) == 'Perc' else 'CargaReal')
        tp, o, x = lay[nome]
        return 'X%d.%d' % (o, x) if tp == 'X' else 'INT%d' % o if tp == 'Int' else 'REAL%d' % o if tp == 'Real' else 'S%d.%s' % (o, x)
    for v in ep['vartable']:
        a = end(v['name'])
        if v['name'].endswith('Vals'): a = a.replace('REAL', 'REAL', 1) + '.13'
        if v['name'] == 'preenchNums': a += '.4'
        v['addr'] = 'DB2100,' + a
    for nome, _ in NOVOS: ep['vartable'].append({'name': nome, 'addr': 'DB2100,' + end(nome)})
    print('DB v0.5 =', fim, 'bytes')
    v = d['reg_fn_val_preen']; v['func'] = troca(v['func'], "// v1.10: metadados OPCIONAIS", SAN + "// v1.10: metadados OPCIONAIS", 'val')
    p = d['reg_fn_prep']
    p['func'] = troca(p['func'], "const esp = { serie: S(c.serie, 20), versao: S(c.versao, 12), data: S(c.data, 10), fase: S(c.fase, 12), nums };",
                      "const esp = { serie: S(c.serie, 40), versao: S(c.versao, 12), data: S(c.data, 10), fase: S(c.fase, 12), nums, psns: S(c.psns, 40), pn: S(c.pn, 40), ns: S(c.nsTexto, 40) };", 'prep-esp')
    p['func'] = troca(p['func'], "S((eq[k] || {})[s], 20)", "S((eq[k] || {})[s], 40)", 'prep-eq40')   # equipamentos: String[40]
    p['func'] = troca(p['func'], "  writes.push({ variable: 'preenchNums', payload: [nums] });\n",
                      "  writes.push({ variable: 'preenchNums', payload: [nums] });\n  writes.push({ variable: 'psns', payload: esp.psns });   // v1.13\n  writes.push({ variable: 'pn', payload: esp.pn });\n  writes.push({ variable: 'ns', payload: esp.ns });\n", 'prep-w')
    p['func'] = troca(p['func'], "for (const v of ['serie','versao','data','fase']) writes.push", "for (const v of ['serie','versao','data','fase','psns','pn','ns']) writes.push", 'prep-limpar') if "for (const v of ['serie','versao','data','fase']) writes.push" in p['func'] else troca(p['func'], "for (const v of ['serie','versao','data','fase']) writes.push({ variable: v, payload: '' });", "for (const v of ['serie','versao','data','fase','psns','pn','ns']) writes.push({ variable: v, payload: '' });", 'prep-limpar')
    c = d['reg_fn_conf']
    c['func'] = troca(c['func'], "  for (const k of ['serie','versao','data','fase']) {\n    if (String(read[k]) !== e[k])", "  for (const k of ['serie','versao','data','fase','psns','pn','ns']) {\n    if (String(read[k]) !== e[k])", 'conf-k')
    c['func'] = troca(c['func'], "    serie: read.serie || '', versao: read.versao || '', data: read.data || '', fase: read.fase || '',\n",
                      "    serie: read.serie || '', versao: read.versao || '', data: read.data || '', fase: read.fase || '',\n    psns: read.psns || '', pn: read.pn || '', ns: read.ns || '',   // v1.13\n", 'conf-snap')
    c['func'] = troca(c['func'], "  let sujo = read.preenchValido !== false;\n", "  let sujo = read.preenchValido !== false;\n  for (const k of ['psns','pn','ns']) if (read[k] !== '') sujo = true;   // v1.13\n", 'conf-limpar')
    c['func'] = c['func'].replace("flow: 'registro-ensaio-v1.4'", "flow: 'registro-ensaio-v1.6'")
    hoje = datetime.date.today().strftime('%d/%m/%Y')
    mudou = ('v1.13 (%s) - DB2100 v0.5: TODAS as String[20] viram String[40] (serie e 18 campos de equipamento; OFFSETS MUDAM a partir de versao) e 3 campos novos do Dados do ensaio no fim do DB: psns[40], pn[40], ns[40] (PS/NS, PN sem o M inicial, NS sem o S). '
             'Validador saneia, POST preenchimento grava ANTES do flag subir, limpar zera, leitura de volta confere, GET snap devolve em preenchimento. Cliente antigo grava vazio. '
             'EXIGE o DB2100 v0.5 no PLC e so funciona com ele (PLC e Node-RED mudam juntos). Aplicar so com backup e OK.' % hoje)
    tab = next(n for n in flow if n['type'] == 'tab'); tab['label'] = tab['label'].replace('v1.10', 'v1.13'); tab['info'] = mudou + '\n\n' + (tab.get('info') or '')
    for n in flow:
        if n['type'] == 'comment' and 'v1.10' in (n.get('name') or ''): n['name'] = n['name'].replace('v1.10', 'v1.13')
    json.dump(flow, open(SAI, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); print('gerado', os.path.basename(SAI), os.path.basename(DBS), len(flow), 'itens')
if __name__ == '__main__': main()
