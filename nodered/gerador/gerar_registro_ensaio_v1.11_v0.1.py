#!/usr/bin/env python3
"""10/12/2026 - Gera nodered/flows/bt2/registro-ensaio-db2100-api-v1.11.json (de v1.10) e plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.3.db (do v0.2).
Nao sobrescreve; aborta se algum trecho esperado mudou. NADA e aplicado em producao: o pacote leva os arquivos, a aplicacao so com backup e OK do Reginaldo.
O QUE MUDA: 3 campos novos do Dados do ensaio vao ao DB2100 (antes so ficavam no navegador):
  psns  String[32]  S812.32   texto lido da plaqueta (PS/NS completo, ex.: M9SGD40060019SDSWA00903)
  pn    String[20]  S846.20   PN (parte antes do 'S' do serial)
  ns    String[20]  S868.20   NS (do 'S' em diante)
Os campos entram NO FIM do DB (apos etapa6Cronometro, que termina em 812): nenhum offset existente muda. DB passa de 812 para 890 bytes.
Fluxo v1.11: validador sanea os 3 (ASCII, maiusculas, sem espacos/*, tamanho), prep escreve em POST_PREEN (ANTES do flag preenchValido subir) e zera em POST_LIMPAR,
conf confere a leitura de volta e o GET snap devolve psns/pn/ns em 'preenchimento'. Cliente antigo (sem os campos) grava vazio = comportamento da v1.10.
Uso: python3 nodered/gerador/gerar_registro_ensaio_v1.11_v0.1.py"""
import json, os, datetime
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); FL = os.path.join(R, 'nodered', 'flows', 'bt2'); PL = os.path.join(R, 'plc', 'bt2', 'bancos_cargas')
ENT, SAI = os.path.join(FL, 'registro-ensaio-db2100-api-v1.10.json'), os.path.join(FL, 'registro-ensaio-db2100-api-v1.11.json')
DBE, DBS = os.path.join(PL, 'db2100_BancoTeste2_SnapManual_v0.2.db'), os.path.join(PL, 'db2100_BancoTeste2_SnapManual_v0.3.db')
assert os.path.exists(ENT) and not os.path.exists(SAI), SAI
assert os.path.exists(DBE) and not os.path.exists(DBS), DBS
NOVOS = [('psns', 'S812.32', 32), ('pn', 'S846.20', 20), ('ns', 'S868.20', 20)]
def troca(t, a, b, nome):
    assert t.count(a) == 1, 'trecho esperado 1x (%s): achei %d' % (nome, t.count(a)); return t.replace(a, b, 1)

SAN = ("// v1.11: PS/NS, PN e NS do Dados do ensaio (nao confia no cliente): ASCII, sem espacos e '*', Ø->0, maiusculas, no tamanho do campo do DB2100.\n"
       "const limpa = (v, n) => String(v == null ? '' : v).replace(/[\\s*]/g, '').replace(/[Øø∅]/g, '0').replace(/[^\\x20-\\x7E]/g, '?').toUpperCase().slice(0, n);\n"
       "campos.psns = limpa(campos.psns, 32); campos.pn = limpa(campos.pn, 20); campos.ns = (campos.ns && typeof campos.ns === 'object') ? campos.ns : limpa(campos.ns, 20);\n")

def main():
    # ---------------- DB ----------------
    t = open(DBE, encoding='utf-8').read()
    campos = ("\n      // ---- v0.3: Dados do ensaio (PS/NS, PN, NS) - acrescentados NO FIM: nenhum offset anterior mudou ----\n"
              "      psns : String[32];   // PS/NS completo lido da plaqueta (ex.: M9SGD40060019SDSWA00903)\n"
              "      pn : String[20];   // PN (parte antes do S do serial)\n"
              "      ns : String[20];   // NS (do S em diante)\n")
    t = troca(t, "      etapa6Cronometro : Real;\n   END_STRUCT;", "      etapa6Cronometro : Real;\n" + campos + "   END_STRUCT;", 'db-fim')
    t = troca(t, 'VERSION : 0.2', 'VERSION : 0.3', 'db-versao')
    t = troca(t, '//// PENDENCIA :', '//// v0.3 (10/12/2026): +psns S812.32, +pn S846.20, +ns S868.20 no FIM (DB = 890 bytes). Offsets antigos iguais. Aplicar no PLC SO com backup e OK do Reginaldo; flow v1.11 logo depois.\n//// PENDENCIA :', 'db-nota')
    open(DBS, 'w', encoding='utf-8', newline='\n').write(t)
    # ---------------- Fluxo ----------------
    flow = json.load(open(ENT, encoding='utf-8')); d = {n['id']: n for n in flow}
    ep = d['reg_ep_bc']
    for nome, addr, _ in NOVOS: ep['vartable'].append({'name': nome, 'addr': 'DB2100,' + addr})
    v = d['reg_fn_val_preen']; v['func'] = troca(v['func'], "// v1.10: metadados OPCIONAIS", SAN + "// v1.10: metadados OPCIONAIS", 'val')
    # o campo 'ns' ja existia como OBJETO de metadados (origemDados/ns); o NS texto vem em 'nsTexto' no corpo, para nao colidir
    v['func'] = v['func'].replace("campos.ns = (campos.ns && typeof campos.ns === 'object') ? campos.ns : limpa(campos.ns, 20);\n", "campos.nsTexto = limpa(campos.nsTexto, 20);\n")
    p = d['reg_fn_prep']
    p['func'] = troca(p['func'], "const esp = { serie: S(c.serie, 20), versao: S(c.versao, 12), data: S(c.data, 10), fase: S(c.fase, 12), nums };",
                      "const esp = { serie: S(c.serie, 20), versao: S(c.versao, 12), data: S(c.data, 10), fase: S(c.fase, 12), nums, psns: S(c.psns, 32), pn: S(c.pn, 20), ns: S(c.nsTexto, 20) };", 'prep-esp')
    p['func'] = troca(p['func'], "  writes.push({ variable: 'preenchNums', payload: [nums] });\n",
                      "  writes.push({ variable: 'preenchNums', payload: [nums] });\n  writes.push({ variable: 'psns', payload: esp.psns });   // v1.11\n  writes.push({ variable: 'pn', payload: esp.pn });\n  writes.push({ variable: 'ns', payload: esp.ns });\n", 'prep-w')
    p['func'] = troca(p['func'], "for (const v of ['serie','versao','data','fase']) writes.push", "for (const v of ['serie','versao','data','fase','psns','pn','ns']) writes.push", 'prep-limpar') if "for (const v of ['serie','versao','data','fase']) writes.push" in p['func'] else troca(p['func'], "for (const v of ['serie','versao','data','fase']) writes.push({ variable: v, payload: '' });", "for (const v of ['serie','versao','data','fase','psns','pn','ns']) writes.push({ variable: v, payload: '' });", 'prep-limpar')
    c = d['reg_fn_conf']
    c['func'] = troca(c['func'], "  for (const k of ['serie','versao','data','fase']) {\n    if (String(read[k]) !== e[k])", "  for (const k of ['serie','versao','data','fase','psns','pn','ns']) {\n    if (String(read[k]) !== e[k])", 'conf-k')
    c['func'] = troca(c['func'], "    serie: read.serie || '', versao: read.versao || '', data: read.data || '', fase: read.fase || '',\n",
                      "    serie: read.serie || '', versao: read.versao || '', data: read.data || '', fase: read.fase || '',\n    psns: read.psns || '', pn: read.pn || '', ns: read.ns || '',   // v1.11\n", 'conf-snap')
    c['func'] = troca(c['func'], "  let sujo = read.preenchValido !== false;\n", "  let sujo = read.preenchValido !== false;\n  for (const k of ['psns','pn','ns']) if (read[k] !== '') sujo = true;   // v1.11\n", 'conf-limpar')
    c['func'] = c['func'].replace("flow: 'registro-ensaio-v1.4'", "flow: 'registro-ensaio-v1.5'")
    hoje = datetime.date.today().strftime('%d/%m/%Y')
    mudou = ('v1.11 (%s) - 3 campos novos do Dados do ensaio no DB2100 v0.3 (no FIM do DB, offsets antigos iguais): psns S812.32, pn S846.20, ns S868.20. '
             'Validador saneia, POST preenchimento grava ANTES do flag subir, limpar zera, leitura de volta confere, GET snap devolve em preenchimento. Cliente antigo grava vazio. '
             'EXIGE o DB2100 v0.3 no PLC (PLC e Node-RED mudam juntos; sem o DB novo a escrita de psns/pn/ns falha e o registro devolve 500). Aplicar so com backup e OK.' % hoje)
    tab = next(n for n in flow if n['type'] == 'tab'); tab['label'] = tab['label'].replace('v1.10', 'v1.11'); tab['info'] = mudou + '\n\n' + (tab.get('info') or '')
    for n in flow:
        if n['type'] == 'comment' and 'v1.10' in (n.get('name') or ''): n['name'] = n['name'].replace('v1.10', 'v1.11')
    json.dump(flow, open(SAI, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); print('gerado', os.path.basename(SAI), os.path.basename(DBS), len(flow), 'itens')
if __name__ == '__main__': main()
