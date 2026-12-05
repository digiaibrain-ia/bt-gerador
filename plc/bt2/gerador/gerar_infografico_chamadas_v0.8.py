#!/usr/bin/env python3
"""01/12/2026 - infografico de chamadas v0.8 (NAO sobrescreve a v0.7): as DUAS configuracoes SEPARADAS, no mesmo visual da v0.7.
  Configuracao A = 1515F + ET200 (IM151-8)      -> entrega_et200_v0.7   (a que esta na bancada)
  Configuracao B = 1515F + PLC de Carga 1214FC  -> entrega_1200_v0.17   (rascunho, nao compilado)
PARA QUE SERVE (leigo): mostra, para cada configuracao, quem chama quem, quais DBs e quais versoes de bloco entram. A v0.7 misturava as duas num desenho so.
COMO RODAR: python3 plc/bt2/gerador/gerar_infografico_chamadas_v0.8.py   (gera docs/bt2/plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html)
FONTE DAS VERSOES: cabecalhos dos arquivos .scl/.db de plc/bt2/entrega_et200_v0.7 e plc/bt2/entrega_1200_v0.17 (conferidos em 01/12/2026).
NAO FAZ: nao compila nada, nao fala com PLC. Desenho a partir do que esta escrito nos blocos."""
import os
OUT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'docs', 'bt2', 'plc', 'INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html')
assert not os.path.exists(OUT), 'v0.8 ja existe: nao sobrescrever (gere v0.9)'


class Desenho:
    """Um SVG. Mesmas formas da v0.7: caixa (box), seta (ar), texto (txt), zona de fundo (zona)."""
    def __init__(self): self.o = []
    def box(self, c, x, y, w, h, t1, t2=''):
        self.o.append('<rect class="%s" x="%d" y="%d" width="%d" height="%d" rx="8"/><text class="t1" x="%d" y="%d" text-anchor="middle">%s</text>' % (c, x, y, w, h, x + w // 2, y + 21, t1))
        if t2: self.o.append('<text class="t2" x="%d" y="%d" text-anchor="middle">%s</text>' % (x + w // 2, y + 38, t2))
    def ar(self, x1, y1, x2, y2, dash=False, lab='', lx=None, ly=None):
        self.o.append('<line class="ar%s" x1="%d" y1="%d" x2="%d" y2="%d" marker-end="url(#h)"/>' % (' dash' if dash else '', x1, y1, x2, y2))
        if lab: self.o.append('<text class="lb" x="%d" y="%d" text-anchor="middle">%s</text>' % (lx if lx is not None else (x1 + x2) // 2, ly if ly is not None else (y1 + y2) // 2 - 5, lab))
    def txt(self, x, y, t, cl='nota', anc='middle'): self.o.append('<text class="%s" x="%d" y="%d" text-anchor="%s">%s</text>' % (cl, x, y, anc, t))
    def zona(self, x, y, w, h): self.o.append('<rect class="zona" x="%d" y="%d" width="%d" height="%d" rx="10"/>' % (x, y, w, h))
    def svg(self, altura, rotulo):
        return ('<svg viewBox="0 0 1180 %d" role="img" aria-label="%s"><defs><marker id="h" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8z" fill="#51607a"/></marker></defs>' % (altura, rotulo)) + ''.join(self.o) + '</svg>'


def lado_1515(d, titulo, fb_com, fb_com_sub, chamadas, inst, extra_dse):
    """Coluna do 1515F (esquerda). As duas configuracoes usam o MESMO fb100_setupChaves v0.4 e os MESMOS db3000/db3100 v0.3; muda o FB de comunicacao."""
    d.txt(190, 30, titulo, 'col'); d.zona(20, 45, 340, 500 if extra_dse else 440)
    d.box('b15', 80, 65, 220, 46, 'OB1 / ciclo', chamadas); d.ar(190, 111, 190, 140)
    d.box('b15', 60, 140, 260, 54, fb_com, fb_com_sub); d.ar(190, 194, 190, 230, False, 'le/grava')
    d.box('bdb', 60, 230, 260, 54, 'db3000_BC56_Chaves v0.3', 'e db3100_BC400 v0.3 (comandos/retornos)')
    d.box('b15', 60, 310, 260, 54, 'fb100_setupChaves v0.4', 'db3004i / db3104i (instancias)'); d.ar(190, 310, 190, 284, True, 'usa')
    d.txt(190, 384, 'RespEcoOk := db3000...sbRet.respEcoOk (obrigatorio)')
    d.txt(190, 402, inst, 'nota')
    if extra_dse:
        d.box('b15', 60, 430, 260, 54, 'fb104_putDseCarga v0.1', 'db2001i_DSE_PutCarga - 1x por ciclo'); d.ar(190, 484, 190, 515)
        d.txt(190, 530, 'le o DB2000 do 1515 (so informacao para a tela)')


def config_a():
    d = Desenho()
    lado_1515(d, '1515F (ensaio) - Reginaldo', 'fb101_ComEt200 v0.8', 'inst. db3005i (BC56) / db3105i (BC400)',
              'chamadas BC56 e BC400 v0.1', 'ordem no OB1: 1) fb101_ComEt200  2) fb100_setupChaves', False)
    # rede
    d.box('brede', 395, 140, 200, 54, 'PUT: pedido 10 B', 'P#DB38.DBX0.0 BYTE 10')
    d.box('brede', 395, 230, 200, 54, 'GET: resposta 14 B', 'P#DB38.DBX10.0 BYTE 14')
    d.ar(320, 167, 395, 167); d.ar(595, 167, 640, 167); d.txt(655, 150, 'grava no', 'lb', 'start'); d.txt(655, 162, 'db38 / db39', 'lb', 'start')
    d.ar(640, 257, 595, 257); d.txt(655, 262, 'le do db38 / db39', 'lb', 'start'); d.ar(395, 257, 320, 257)
    d.txt(495, 206, 'S7 PUT/GET (ID_Conexao a preencher)', 'lb'); d.txt(495, 220, 'BC400 usa o DB39', 'lb')
    # ET200
    d.txt(900, 30, 'ET200 (IM151-8) - Gerador_BC015 - provisorio, validado na bancada', 'col'); d.zona(620, 45, 540, 500)
    d.box('b12', 650, 65, 200, 46, 'OB1 / ciclo', '1 vez por ciclo'); d.ar(750, 111, 750, 135)
    d.box('b12', 650, 135, 250, 54, 'fc_bancosEt200 v0.7', 'SO ORGANIZA: retorno -> FB -> saidas'); d.ar(750, 189, 750, 225, False, '1 chamada')
    d.box('b12', 650, 225, 250, 60, 'fb_bancosEt200 v0.2', 'inst. ibancosEt200 v0.1 (STAT) - ComOk + trava'); d.ar(770, 285, 700, 330); d.ar(780, 285, 880, 330)
    d.box('b12', 650, 330, 150, 60, 'fb_bancoEt200_16', 'v0.4 · _BC56 (multi-inst.)'); d.box('b12', 830, 330, 150, 60, 'fb_bancoEt200_16', 'v0.4 · _BC400 (multi-inst.)')
    d.box('bdb', 1000, 330, 140, 60, 'db38 / db39', 'v0.5 · 24 B'); d.ar(980, 360, 1000, 360)
    d.ar(905, 430, 905, 392, True, 'usa', 920, 412)
    d.box('b12', 830, 430, 170, 54, 'fb_supervisaoChaves16', 'v0.1 · dentro de cada banco')
    d.box('bio', 650, 430, 160, 54, 'Saidas "Resistencia n"', 'BC400 1..13 · BC56 16..28')
    d.box('bio', 1015, 430, 130, 54, 'Seletoras', '%I5.3 / %I5.2')
    d.txt(880, 505, '"Ligar Banco" fisico vem do fb_bancosEt200 (ComOk + trava apos queda)', 'lb')
    d.txt(590, 525, 'RETORNO PROVISORIO = a propria saida (sem contato auxiliar): nao detecta contator colado.', 'nota')
    return d.svg(555, 'Configuracao 1515 + ET200: quem chama quem')


def config_b():
    d = Desenho()
    lado_1515(d, '1515F (ensaio) - Reginaldo', 'fb101_ComCarga v0.9', 'inst. db3005i (BC56) / db3105i (BC400)',
              'chamadas BC56 e BC400 v0.5', 'ordem no OB1: 1) fb101_ComCarga  2) fb100_setupChaves  3) fb104', True)
    d.box('brede', 395, 140, 200, 54, 'PUT: pedido 10 B', 'P#DB3007.DBX0.0 BYTE 10')
    d.box('brede', 395, 230, 200, 54, 'GET: resposta 14 B', 'P#DB3007.DBX10.0 BYTE 14')
    d.box('brede', 395, 430, 200, 54, 'PUT: DSE 136 B', 'P#DB2000.DBX0.0 BYTE 136')
    d.ar(320, 167, 395, 167); d.ar(595, 167, 640, 167); d.txt(655, 150, 'grava no', 'lb', 'start'); d.txt(655, 162, 'db3007 / db3107', 'lb', 'start')
    d.ar(640, 257, 595, 257); d.txt(655, 262, 'le do db3007 / db3107', 'lb', 'start'); d.ar(395, 257, 320, 257)
    d.ar(320, 457, 395, 457); d.ar(595, 457, 640, 457)
    d.txt(495, 206, 'S7 PUT/GET (ID_Conexao a preencher)', 'lb'); d.txt(495, 220, 'BC400 usa o DB3107', 'lb')
    d.txt(900, 30, 'PLC de Carga 1214FC v0.17 (RASCUNHO) - Alexandre', 'col'); d.zona(620, 45, 540, 500)
    d.box('b12', 650, 65, 200, 46, 'OB1 / ciclo', '1 vez por ciclo'); d.ar(750, 111, 750, 135)
    d.box('b12', 650, 135, 250, 54, 'fc_bancosCarga1200 v0.16', 'SO ORGANIZA: copia tags <-> DB do FB'); d.ar(750, 189, 750, 225, False, '1 chamada')
    d.box('b12', 650, 225, 250, 60, 'fb_bancosCarga1200 v0.1', 'inst. db3006i_BancosCarga1200 (STAT)')
    d.ar(770, 285, 700, 330); d.ar(780, 285, 880, 330)
    d.box('b12', 650, 330, 150, 60, 'fb_bancoCarga16', 'v0.9 · _bc56 (multi-inst.)'); d.box('b12', 830, 330, 150, 60, 'fb_bancoCarga16', 'v0.9 · _bc400 (multi-inst.)')
    d.box('bdb', 1000, 330, 140, 60, 'db3007 / db3107', 'v0.13 · telegrama 24 B'); d.ar(980, 360, 1000, 360)
    d.ar(905, 430, 905, 392, True, 'usa', 920, 412)
    d.box('b12', 830, 430, 170, 54, 'fb_supervisaoChaves16', 'v0.9 · dentro de cada banco')
    d.box('bdb', 650, 430, 160, 54, 'db2000 v0.2 (DSE)', 'copia so leitura 136 B')
    d.box('bio', 1015, 430, 130, 54, 'Seus tags', 'retorno/seletora/saidas')
    d.txt(880, 505, 'saidas Q so pelo fc; "Ligar Banco" = LigarBancoBC56/BC400 (ComOk + trava)', 'lb')
    d.txt(590, 525, 'RETORNO = contato auxiliar REAL (apos o Retrofit): detecta contator colado e comando sem efeito.', 'nota')
    return d.svg(555, 'Configuracao 1515 + PLC de Carga 1200: quem chama quem')


def tabela(linhas):
    h = '<table><thead><tr><th>Bloco</th><th>Versao</th><th>Onde</th></tr></thead><tbody>'
    for b, v, o in linhas: h += '<tr><td>%s</td><td>%s</td><td>%s</td></tr>' % (b, v, o)
    return h + '</tbody></table>'


VERS_A = [
    ('fb100_setupChaves', 'v0.4', '1515 (igual nas duas entregas)'), ('db3000_BC56_Chaves / db3100_BC400_Chaves', 'v0.3', '1515 (igual nas duas entregas)'),
    ('fb101_ComEt200', 'v0.8', '1515'), ('chamadas_BC56_ET200 / chamadas_BC400_ET200', 'v0.1', '1515 (OB1)'),
    ('fc_bancosEt200', 'v0.7', 'ET200'), ('fb_bancosEt200', 'v0.2', 'ET200'), ('ibancosEt200 (DB de instancia)', 'v0.1', 'ET200'),
    ('fb_bancoEt200_16', 'v0.4', 'ET200'), ('fb_supervisaoChaves16', 'v0.1', 'ET200'), ('db38_ComBC56 / db39_ComBC400', 'v0.5', 'ET200 (24 bytes)')]
VERS_B = [
    ('fb100_setupChaves', 'v0.4', '1515 (igual nas duas entregas)'), ('db3000_BC56_Chaves / db3100_BC400_Chaves', 'v0.3', '1515 (igual nas duas entregas)'),
    ('fb101_ComCarga', 'v0.9', '1515 (= fb101_ComEt200 v0.8 com outro nome)'), ('chamadas_BC56 / chamadas_BC400', 'v0.5', '1515 (OB1)'),
    ('fb104_putDseCarga + chamadas_DSE', 'v0.1 / v0.1', '1515 (so informacao, DB2000 -> 1214FC)'),
    ('fc_bancosCarga1200', 'v0.16', '1214FC'), ('fb_bancosCarga1200 + db3006i_BancosCarga1200', 'v0.1 / v0.1', '1214FC'),
    ('fb_bancoCarga16', 'v0.9', '1214FC'), ('fb_supervisaoChaves16', 'v0.9', '1214FC'), ('db3007_BC56_Com / db3107_BC400_Com', 'v0.13', '1214FC (24 bytes)'),
    ('db2000_BancoTeste2_DSE', 'v0.2', '1214FC (so leitura)')]

CSS = '''
:root{--bg:#fff;--fg:#1d2733;--zona:#f3f6fa;--b15:#dbeafe;--b12:#dcfce7;--bdb:#fef3c7;--brede:#ede9fe;--bio:#fce7f3;--ln:#51607a;--mut:#5b6877}
@media (prefers-color-scheme:dark){:root{--bg:#10151c;--fg:#e6edf5;--zona:#18202b;--b15:#1e3a5f;--b12:#14532d;--bdb:#5a4510;--brede:#3b2f63;--bio:#5b2146;--ln:#9fb0c8;--mut:#9aa7b6}}
body{margin:0;background:var(--bg);color:var(--fg);font:14px system-ui,sans-serif}main{max-width:1180px;margin:0 auto;padding:16px}
h1{font-size:20px;margin:0 0 8px}h2{font-size:17px;margin:26px 0 4px}p.s{color:var(--mut);margin:0 0 8px}
svg{width:100%;height:auto}.zona{fill:var(--zona)}.b15{fill:var(--b15)}.b12{fill:var(--b12)}.bdb{fill:var(--bdb)}.brede{fill:var(--brede)}.bio{fill:var(--bio)}
rect{stroke:var(--ln);stroke-width:1}.zona{stroke:none}.t1{font-weight:600;font-size:13px;fill:var(--fg)}.t2{font-size:11px;fill:var(--fg)}.col{font-weight:700;font-size:15px;fill:var(--fg)}
.lb,.nota{font-size:11px;fill:var(--fg)}.ar{stroke:var(--ln);stroke-width:1.6;fill:none}.dash{stroke-dasharray:5 4}.leg{margin-top:10px;line-height:1.5}
table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0}th,td{border-bottom:1px solid var(--ln);padding:4px 8px;text-align:left}th{color:var(--mut);font-size:12px}
.st{border:1px solid var(--ln);border-radius:8px;padding:8px 12px;margin:8px 0;font-size:13px}
'''

html = ('<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chamadas dos blocos v0.8</title><style>' + CSS + '</style></head><body><main>'
        '<h1>Chamadas dos blocos v0.8: duas configuracoes separadas</h1>'
        '<p class="s">01/12/2026. Primeiro 1515F + ET200 (a que esta na bancada), depois 1515F + PLC de Carga 1200. O 1515 e o mesmo nas duas (setup e DBs de chaves iguais); muda o FB de comunicacao e o equipamento do outro lado.</p>'
        '<h2>A) 1515F + ET200 (IM151-8) &middot; entrega_et200_v0.7</h2>'
        + config_a() +
        '<div class="st"><b>Situacao:</b> PROVADO na bancada: comando das chaves BC56 e BC400 pelo ET200 (30/11, SIDSE em modo manual); 1515 em STOP derruba saidas e Ligar Banco; cabo de rede puxado derruba e so religa com novo comando (16/11). '
        '<b>Com ressalva:</b> no modo automatico de 30/11 varios comandos em rajada passaram de 2 s e deram 504 (ver ANALISE_TESTE_BANCADA_2026-11-30). '
        '<b>NAO provado:</b> contator colado / comando sem efeito (o retorno e a propria saida).</div>'
        + tabela(VERS_A) +
        '<h2>B) 1515F + PLC de Carga 1214FC &middot; entrega_1200_v0.17</h2>'
        + config_b() +
        '<div class="st"><b>Situacao:</b> RASCUNHO. <b>NAO provado:</b> nada foi compilado no TIA nem rodou no 1214FC. A logica e a mesma do ET200 (provada la com retorno provisorio); o retorno real so aparece aqui, depois do Retrofit.</div>'
        + tabela(VERS_B) +
        '<p class="leg">Azul = blocos do 1515. Verde = blocos do ET200 / PLC de Carga. Amarelo = DBs. Roxo = PUT/GET na rede. Rosa = o que o programador liga. Tracejado = "usa". '
        'No codigo da 1200: <b>//[F]</b> funcionamento e <b>//[M]</b> montagem no TIA. Versoes lidas dos cabecalhos dos arquivos das duas entregas.</p></main></body></html>')
open(OUT, 'w', encoding='utf-8').write(html)
print('ok', OUT)
