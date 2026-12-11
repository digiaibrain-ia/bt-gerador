#!/usr/bin/env python3
"""Gera os blocos PLC do modo DEV "sem Ligar banco" (11/12/2026) a partir da entrega_et200_v0.7. NAO aplica nada no PLC.
Saida: plc/bt2/entrega_dev_sem_banco_v0.1/{PLC_1515,PLC_ET200}. Versoes novas; as antigas ficam intactas.
Regras aprovadas: so SIDSE; seletora Manual NAO e liberada; DSE real derruba na hora (mesmo caminho da queda de comunicacao)."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(R, 'entrega_et200_v0.7'); DST = os.path.join(R, 'entrega_dev_sem_banco_v0.1')
for d in ('PLC_1515', 'PLC_ET200'): os.makedirs(os.path.join(DST, d), exist_ok=True)
def le(sub, nome): return open(os.path.join(SRC, sub, nome), encoding='utf-8').read()
def grava(sub, nome, txt): open(os.path.join(DST, sub, nome), 'w', encoding='utf-8', newline='\n').write(txt)
def troca(s, a, b, n=1):
    assert s.count(a) == n, (a[:60], s.count(a)); return s.replace(a, b)
AVISO = '//// MODO DEV "sem Ligar banco" (11/12/2026) - RASCUNHO, nao compilado, nao testado no PLC. Aplicar so com backup e OK do Reginaldo, carga DESACOPLADA, 1515 e ET200 JUNTOS (+ fluxos chaves v3.20).\n'

# ---------- DB 3000 / 3100 v0.4 ----------
for nome, novo, nb in (('db3000_BC56_Chaves_v0.3.db', 'db3000_BC56_Chaves_v0.4.db', 'db3000_BC56_Chaves'), ('db3100_BC400_Chaves_v0.3.db', 'db3100_BC400_Chaves_v0.4.db', 'db3100_BC400_Chaves')):
    s = le('PLC_1515', nome)
    s = troca(s, 'v0.3', 'v0.4', s.count('v0.3')) if False else s.replace('v0.3 (DB', 'v0.4 (DB').replace('VERSION : 0.3', 'VERSION : 0.4')
    s = troca(s, '////=====================================\n', '////=====================================\n' + AVISO + '//// v0.4: cbBanco ganha devSemBanco (X460.1) e devHb (X460.2); sbBanco ganha devAtivo (X462.2) e dseRealVisto (X462.3). Nenhum offset existente muda (os bits novos cabem nos mesmos bytes).\n', 1)
    s = troca(s, '         ligar : Bool;\n      END_STRUCT;\n\n      sbBanco', '         ligar : Bool;\n         devSemBanco : Bool;   // v0.4 X460.1: PEDIDO do modo DEV (Node-RED escreve; FB101 zera sozinho)\n         devHb : Bool;   // v0.4 X460.2: batimento do pedido DEV (Node-RED inverte a cada ~2 s; o PLC derruba o modo se parar)\n      END_STRUCT;\n\n      sbBanco', 1)
    s = troca(s, '         comEt200Ok : Bool;\n      END_STRUCT;', '         comEt200Ok : Bool;\n         devAtivo : Bool;   // v0.4 X462.2: o PLC aceitou o modo DEV (so SIDSE, ComOk, seletora Auto, batimento vivo)\n         dseRealVisto : Bool;   // v0.4 X462.3: o PLC ve o DSE real (derruba o modo DEV na hora)\n      END_STRUCT;', 1)
    assert 'DATA_BLOCK "%s"' % nb in s
    grava('PLC_1515', novo, s)

# ---------- FB101 v0.9 ----------
s = le('PLC_1515', 'fb101_ComEt200_v0.8.scl')
s = s.replace('TITLE = fb101_ComEt200 v0.8 (FB101)', 'TITLE = fb101_ComEt200 v0.10 (FB101)').replace('VERSION : 0.8\n', 'VERSION : 0.10\n', 1)
s = troca(s, '////====================================\n//// fb101_ComEt200 (FB101)\n',
 '////====================================\n//// fb101_ComEt200 v0.10 (11/12/2026) - ' + AVISO[5:] +
 '////   NOVO: modo DEV "sem Ligar banco". Liberado = ComOk E seletora Auto E (LigarBanco OU DevSemBanco). So vale com DSE real AUSENTE.\n'
 '////   DERRUBA (zera DevSemBanco, LigarBanco e TODOS os CbLigar, no mesmo ciclo, pelo mesmo caminho da queda de comunicacao) quando: DseRealPresente = TRUE,\n'
 '////   ComOk = FALSE, seletora fora de Auto ou o batimento DevHb parar por TempoDevHb (padrao 10 s). Nada religa sozinho.\n'
 '////   A saida fisica "Ligar Banco"/ventilador NAO e acionada pelo modo DEV (so pelo LigarBanco real). Bit enviado ao ET200 em tx.reserva.%X0 (DBX5.0; telegrama continua com 10 bytes).\n'
 '////   DseRealPresente: ligar na chamada ao bit do DSE real. Tag CONFIRMADO pelo Reginaldo (11/12/2026): "db2000_BancoTeste2_DSE".bitsStatus.%X0 (leituraOk). Quem escreve esse bit e SO o cliente do DSE real (cliente-156-dse-plc-carga); o simulador NUNCA pode escreve-lo (teste zz_dev_sem_banco).\n'
 '////   (v0.8 abaixo)\n//// fb101_ComEt200 (FB101)\n', 1)
s = troca(s, '      CiclosGraca : Int := 3;', '      DseRealPresente : Bool;   // v0.9: TRUE = ha DSE real (derruba o modo DEV na hora). Tag confirmado: db2000 bitsStatus bit0 leituraOk\n      TempoDevHb : Time := T#10S;   // v0.9: sem batimento do Node-RED por este tempo = modo DEV cai\n      CiclosGraca : Int := 3;', 1)
s = troca(s, '      RespEcoOk : Bool;   // v0.8', '      DevAtivo : Bool;   // v0.9: modo DEV aceito (ligar em sbBanco.devAtivo)\n      DseRealVisto : Bool;   // v0.9: copia de DseRealPresente (ligar em sbBanco.dseRealVisto)\n      DevMotivo : Int;   // v0.10: ultimo motivo da queda do modo DEV (0 nenhum, 1 DSE real, 2 seletora/comunicacao, 3 batimento parado). Ver na instancia (db3005i) no TIA\n      RespEcoOk : Bool;   // v0.8', 1)
s = troca(s, '      LigarBanco : Bool;   // <db banco>.cbBanco.ligar - Node-RED escreve, este FB le e zera\n', '      LigarBanco : Bool;   // <db banco>.cbBanco.ligar - Node-RED escreve, este FB le e zera\n      DevSemBanco : Bool;   // v0.9 <db banco>.cbBanco.devSemBanco - Node-RED escreve, este FB le e zera\n      DevHb : Bool;   // v0.9 <db banco>.cbBanco.devHb - batimento (Node-RED inverte)\n', 1)
s = troca(s, '      tVida : TON_TIME;\n', '      tVida : TON_TIME;\n      ptHb : Time;   // v0.10: tempo efetivo do watchdog (nao depende do valor inicial da entrada TempoDevHb)\n      tDevHb : TON_TIME;   // v0.9: watchdog do batimento do modo DEV\n      devHbAnt : Bool;   // v0.9\n      devBorda : Bool;   // v0.9: o batimento mudou neste ciclo\n      devQueda : Bool;   // v0.9: o modo DEV caiu neste ciclo\n', 1)
s = troca(s, '      #SeletoraAuto := #ComOk AND #rx.seletoraAuto;\n      IF NOT #SeletoraAuto THEN\n         #LigarBanco := FALSE;\n      END_IF;\n      IF NOT #LigarBanco THEN\n',
 '''      #SeletoraAuto := #ComOk AND #rx.seletoraAuto;
      // v0.9: modo DEV "sem Ligar banco" (so teste com SIDSE). Cai na hora com DSE real, sem comunicacao, seletora fora de Auto ou batimento parado.
      #DseRealVisto := #DseRealPresente;
      #devBorda := #DevHb <> #devHbAnt;
      #devHbAnt := #DevHb;
      #ptHb := T#10S;   // v0.10: nao confia no valor inicial da entrada (PT = 0 derrubaria o modo na hora)
      IF #TempoDevHb > T#0MS THEN
         #ptHb := #TempoDevHb;
      END_IF;
      #tDevHb(IN := #DevSemBanco AND NOT #devBorda, PT := #ptHb);   // reinicia a cada batimento; Q = batimento parou
      #devQueda := #DevSemBanco AND (#DseRealPresente OR NOT #SeletoraAuto OR #tDevHb.Q);
      IF #devQueda THEN
         IF #DseRealPresente THEN
            #DevMotivo := 1;
         ELSIF NOT #SeletoraAuto THEN
            #DevMotivo := 2;
         ELSE
            #DevMotivo := 3;
         END_IF;
         #DevSemBanco := FALSE;
         #LigarBanco := FALSE;   // derruba tambem o Ligar banco: mesmo caminho da queda de comunicacao
         FOR #i := 1 TO 16 DO
            #CbLigar[#i] := FALSE;
         END_FOR;
      END_IF;
      IF #DseRealPresente THEN
         #DevSemBanco := FALSE;   // com DSE real o pedido nunca fica armado
      END_IF;
      #DevAtivo := #DevSemBanco AND #SeletoraAuto;
      IF #DevAtivo THEN
         #DevMotivo := 0;
      END_IF;
      IF NOT #SeletoraAuto THEN
         #LigarBanco := FALSE;
         #DevSemBanco := FALSE;
      END_IF;
      IF NOT (#LigarBanco OR #DevAtivo) THEN   // v0.9: liberado = Ligar banco OU modo DEV
''', 1)
s = troca(s, '               #tx.ligarBanco := #LigarBanco;\n', '               #tx.ligarBanco := #LigarBanco;\n               #tx.reserva := B#16#0;\n               #tx.reserva.%X0 := #DevAtivo;   // v0.9: DBX5.0 do remoto = modo DEV (so libera comando de chave no ET200)\n', 1)
grava('PLC_1515', 'fb101_ComEt200_v0.10.scl', s)

# ---------- chamadas v0.2 ----------
for banco, db, nome, novo in (('BC56', 'db3000_BC56_Chaves', 'chamadas_BC56_ET200_v0.1.scl', 'chamadas_BC56_ET200_v0.2.scl'), ('BC400', 'db3100_BC400_Chaves', 'chamadas_BC400_ET200_v0.1.scl', 'chamadas_BC400_ET200_v0.2.scl')):
    s = le('PLC_1515', nome)
    s = troca(s, 'LigarBanco := "%s".cbBanco.ligar,' % db,
      'LigarBanco := "%s".cbBanco.ligar,\n    DevSemBanco := "%s".cbBanco.devSemBanco, DevHb := "%s".cbBanco.devHb,   // v0.2 modo DEV\n    DseRealPresente := "db2000_BancoTeste2_DSE".bitsStatus.%%X0,   // tag confirmado pelo Reginaldo: leituraOk do DB2000 (so o DSE real escreve; o simulador nunca)\n    DevAtivo => "%s".sbBanco.devAtivo, DseRealVisto => "%s".sbBanco.dseRealVisto,' % (db, db, db, db, db), 1)
    s = '// ' + AVISO[5:] + '// v0.2 (11/12/2026): FB101 v0.10 + DB v0.4. Resto igual a v0.1.\n' + s
    grava('PLC_1515', novo, s)

# ---------- ET200 ----------
for n, bc in (('38', 'BC56'), ('39', 'BC400')):
    s = le('PLC_ET200', 'db%s_Com%s_v0.5.scl' % (n, bc))
    s = s.replace('v0.5 (DB', 'v0.6 (DB').replace('VERSION : 0.5', 'VERSION : 0.6')
    s = troca(s, '////====================================\n', '////====================================\n' + AVISO + '//// v0.6: DBX5.0 passa a ser devSemBanco (antes reserva). Tamanho (24 B) e demais offsets IDENTICOS. S7-300 nao tem acesso %X: por isso Bool a Bool (CONFERIR no TIA: devSemBanco = DBX5.0, habPed = DBX6.0).\n', 1)
    import re; m = re.search(r'      resPut : Byte;[^\n]*\n', s); assert m
    s = troca(s, m.group(0),
      '      r41 : Bool; r42 : Bool; r43 : Bool; r44 : Bool; r45 : Bool; r46 : Bool; r47 : Bool;   // DBX4.1..4.7 reserva\n      devSemBanco : Bool;                // DBX5.0        PEDIDO  modo DEV aceito pelo 1515 (PUT): libera comando de chave sem LigarBanco\n      r51 : Bool; r52 : Bool; r53 : Bool; r54 : Bool; r55 : Bool; r56 : Bool; r57 : Bool;   // DBX5.1..5.7 reserva\n', 1)
    grava('PLC_ET200', 'db%s_Com%s_v0.6.scl' % (n, bc), s)
s = le('PLC_ET200', 'fb_bancoEt200_16_v0.4.scl')
s = s.replace('TITLE = fb_bancoEt200_16 v0.4', 'TITLE = fb_bancoEt200_16 v0.5').replace('VERSION : 0.4', 'VERSION : 0.5', 1)
s = troca(s, '////====================================\n', '////====================================\n' + AVISO + '//// v0.5: novo IN_OUT DevSemBanco (<DB remoto>.devSemBanco, so le). Saida da contatora = ComOk E (LigarBanco OU DevSemBanco) E seletora Auto E ... A queda de comunicacao zera tudo como antes.\n', 1)
s = troca(s, '      LigarBanco        : Bool;                    // <DB remoto>.ligarBanco (so le)\n', '      LigarBanco        : Bool;                    // <DB remoto>.ligarBanco (so le)\n      DevSemBanco       : Bool;                    // v0.5 <DB remoto>.devSemBanco (so le): modo DEV aceito pelo 1515 (so SIDSE)\n', 1)
s = troca(s, 'IF #ComOk AND #LigarBanco AND #SeletoraEntrada', 'IF #ComOk AND (#LigarBanco OR #DevSemBanco) AND #SeletoraEntrada', 1)
grava('PLC_ET200', 'fb_bancoEt200_16_v0.5.scl', s)
s = le('PLC_ET200', 'fb_bancosEt200_v0.2.scl')
s = s.replace('TITLE = fb_bancosEt200 v0.2', 'TITLE = fb_bancosEt200 v0.3').replace('VERSION : 0.2', 'VERSION : 0.3', 1)
s = s.replace('////====================================\n', '////====================================\n' + AVISO + '//// v0.3: repassa db38/db39 .devSemBanco ao fb_bancoEt200_16 v0.5. A saida fisica Ligar Banco (ventilador) segue SO o ligarBanco real.\n', 1)
s = troca(s, 'LigarBanco := "db38_ComBC56".ligarBanco,', 'LigarBanco := "db38_ComBC56".ligarBanco,\n          DevSemBanco := "db38_ComBC56".devSemBanco,', 1)
s = troca(s, 'LigarBanco := "db39_ComBC400".ligarBanco,', 'LigarBanco := "db39_ComBC400".ligarBanco,\n           DevSemBanco := "db39_ComBC400".devSemBanco,', 1)
grava('PLC_ET200', 'fb_bancosEt200_v0.3.scl', s)
print('ok ->', DST)

grava('PLC_ET200', 'fb_supervisaoChaves16_v0.1.scl', le('PLC_ET200', 'fb_supervisaoChaves16_v0.1.scl'))   # sem mudanca de logica; so ganha o numero no nome (renomeado abaixo)
# ---------- numeros dos blocos do ET200 (conferidos no TIA em 11/12/2026): nome do bloco e do arquivo levam o numero ----------
import re as _re, glob
NUM = {'fb_supervisaoChaves16': 'fb1_supervisaoChaves16', 'fb_bancoEt200_16': 'fb2_bancoEt200_16', 'fb_bancosEt200': 'fb3_bancosEt200', 'fc_bancosEt200': 'fc5_bancosEt200'}
for caminho in glob.glob(os.path.join(DST, '*', '*')):
    t = open(caminho, encoding='utf-8').read()
    for a, b in NUM.items(): t = _re.sub(r'(?<![A-Za-z0-9_])' + a + r'(?![A-Za-z0-9])', b, t)
    open(caminho, 'w', encoding='utf-8', newline='\n').write(t)
    d, n = os.path.split(caminho); n2 = n
    for a, b in NUM.items(): n2 = _re.sub('^' + a + '_v', b + '_v', n2)
    if n2 != n:
        os.replace(caminho, os.path.join(d, n2))
print('numeros dos blocos aplicados')
