#!/usr/bin/env python3
"""gerar_totem_db_teste_v0.1.py — gera os blocos do PLC para o teste do TOTEM (pasta plc/bt2/totem_db_teste_v0.1/).

PARA QUE SERVE (leigo): permite validar o caminho completo do totem (tela -> Node-RED -> PLC -> bloco -> resposta) SEM o PC BT2 e SEM comandar carga.
Cria DBs de TESTE (copias do layout dos DBs de producao, com OUTRO numero) e um bloco que apenas COPIA o comando (cb) para o retorno (sb) dentro do proprio DB.
NADA aqui le entrada ou escreve saida fisica: o bloco so mexe nos DBs de teste. Os DBs/FBs de producao nao sao alterados.

SAIDA (v0.1):  db3950/db3952 (BC56) · db3960/db3962 (BC400) · fb950_totemEcoBC56 · fb951_totemEcoBC400 · chamadas_totem · LEIA-ME
FONTES: bancos_cargas/db3000 v0.3, db3002 v0.2, db3100 v0.3, db3102 v0.2 e simulacao_plcsim_v0.1/fb900_simBanco v0.1 (so o texto e adaptado).
NUMEROS (livres no projeto; 3900/3999 sao da simulacao PLCSim e do diagnostico de bit): DBs 3950/3952/3960/3962 · instancias 3955/3965 · FBs 950/951.
"""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parents[3]
BC = R / 'plc/bt2/bancos_cargas'; SIM = R / 'plc/simulacao_plcsim_v0.1'
OUT = R / 'plc/bt2/totem_db_teste_v0.1'; OUT.mkdir(parents=True, exist_ok=True)
AVISO = ('//// *** DB DE TESTE DO TOTEM (copia do layout de {orig}). SO para validar o totem; nenhum FB/OB de producao o usa. Gerado por plc/bt2/gerador/gerar_totem_db_teste_v0.1.py. NAO compilado no TIA. ***\n')

def db(origem, nome_velho, num_velho, nome_novo, num_novo, banco):
    t = (BC / origem).read_text(encoding='utf-8')
    t = t.replace('"%s"' % nome_velho, '"%s"' % nome_novo).replace(nome_velho, nome_novo)
    t = re.sub(r'(?<![0-9A-Za-z])DB%d(?!\d)' % num_velho, 'DB%d' % num_novo, t)
    t = re.sub(r'VERSION : [0-9.]+', 'VERSION : 0.1', t, count=1)
    t = re.sub(r'TITLE = (\S+) v[0-9.]+', lambda m: 'TITLE = %s v0.1' % m.group(1), t, count=1)
    linhas = t.split('\n'); i = next(k for k, l in enumerate(linhas) if l.startswith('////=====')) + 1   # depois do cabecalho de comentarios
    linhas.insert(i, AVISO.format(orig='DB%d' % num_velho).rstrip('\n'))
    return '\n'.join(linhas)

def fb(banco, nome_db, nfb, nome_fb):
    t = (SIM / 'fb900_simBanco_v0.1.scl').read_text(encoding='utf-8')
    t = t.replace('"db3000_BC56_Chaves"', '"%s"' % nome_db)
    t = t.replace('fb900_simBanco', nome_fb)
    cab = ('// ============================================================================\n'
           '// %s v0.1 (RASCUNHO, NAO COMPILADO) - ECO DO TOTEM (FB%d). Copia de fb900_simBanco v0.1 apontando para o DB de TESTE do totem (%s).\n'
           '// O QUE FAZ: le o COMANDO (cb.ligar[], cbBanco.ligar) que o Node-RED do totem escreveu e escreve o RETORNO (sb.ligada[]) no MESMO DB depois de AtrasoMs;\n'
           '//   habResp = eco da habilitacao; seletoraAuto / comEt200Ok / respEcoOk vem das entradas (padrao TRUE; mude para testar os bloqueios da tela).\n'
           '// NAO FAZ: nenhuma leitura de entrada fisica, nenhuma escrita em saida, nenhum acesso a DB de producao (DB3000/3100/3002/3102), nada de ET200 ou contator.\n'
           '// Por isso nao comanda carga: so valida pedido e resposta do totem.\n'
           '// ============================================================================\n') % (nome_fb, nfb, nome_db)
    t = re.sub(r'^// =+\n// fb900.*?// =+\n', '', t, flags=re.S) if False else t
    corpo = t[t.index('FUNCTION_BLOCK'):]
    corpo = corpo.replace('FUNCTION_BLOCK "%s"' % nome_fb, 'FUNCTION_BLOCK "%s"' % nome_fb)
    corpo = corpo.replace("VERSION : 0.1", "VERSION : 0.1")
    # entradas extras para forcar bloqueios nos testes da tela
    corpo = corpo.replace("      Reinicia         : Bool;            // borda de subida refaz a 1a varredura\n",
                          "      Reinicia         : Bool;            // borda de subida refaz a 1a varredura\n"
                          "      SeletoraAuto     : Bool := TRUE;    // FALSE = a tela do totem mostra Manual (testa o bloqueio)\n"
                          "      ComEt200Ok       : Bool := TRUE;    // FALSE = a tela mostra sem comunicacao (testa o bloqueio)\n")
    corpo = corpo.replace('"%s".sbBanco.seletoraAuto := TRUE;' % nome_db, '"%s".sbBanco.seletoraAuto := #SeletoraAuto;' % nome_db)
    corpo = corpo.replace('"%s".sbBanco.comEt200Ok   := TRUE;' % nome_db, '"%s".sbBanco.comEt200Ok   := #ComEt200Ok;' % nome_db)
    # banco nao fica "ligado" sozinho no inicio (como o PLC real): igual ao FB900 (cbBanco.ligar := FALSE na 1a varredura)
    assert '#SeletoraAuto;' in corpo and '#ComEt200Ok;' in corpo and nome_db in corpo
    for velho in ('db3000_BC56_Chaves', 'db3100_BC400_Chaves'):
        assert velho not in corpo, 'sobrou DB de producao: ' + velho
    return cab + corpo

arquivos = {
  'db3950_TotemBC56_Chaves_v0.1.db':          db('db3000_BC56_Chaves_v0.3.db', 'db3000_BC56_Chaves', 3000, 'db3950_TotemBC56_Chaves', 3950, '56'),
  'db3952_TotemBC56_SetupPorTensao_v0.1.db':  db('db3002_BC56_SetupPorTensao_v0.2.db', 'db3002_BC56_SetupPorTensao', 3002, 'db3952_TotemBC56_SetupPorTensao', 3952, '56'),
  'db3960_TotemBC400_Chaves_v0.1.db':         db('db3100_BC400_Chaves_v0.3.db', 'db3100_BC400_Chaves', 3100, 'db3960_TotemBC400_Chaves', 3960, '400'),
  'db3962_TotemBC400_SetupPorTensao_v0.1.db': db('db3102_BC400_SetupPorTensao_v0.2.db', 'db3102_BC400_SetupPorTensao', 3102, 'db3962_TotemBC400_SetupPorTensao', 3962, '400'),
  'fb950_totemEcoBC56_v0.1.scl':              fb('56', 'db3950_TotemBC56_Chaves', 950, 'fb950_totemEcoBC56'),
  'fb951_totemEcoBC400_v0.1.scl':             fb('400', 'db3960_TotemBC400_Chaves', 951, 'fb951_totemEcoBC400'),
  'chamadas_totem_v0.1.scl': (
    '// ============================================================================\n'
    '// chamadas_totem v0.1 (RASCUNHO, NAO COMPILADO). Duas chamadas, uma por banco. Crie os DBs de instancia "db3955i_totemEcoBC56" e "db3965i_totemEcoBC400" no TIA.\n'
    '// ONDE CHAMAR: de preferencia num OB ciclico de INTERRUPCAO NOVO (ex.: OB30, 100 ms) - assim o OB1 de producao nao e editado. Decisao do Reginaldo (plano + backup + OK).\n'
    '// Para testar os bloqueios da tela, force SeletoraAuto/ComEt200Ok = FALSE numa tabela de observacao.\n'
    '// ============================================================================\n'
    '"db3955i_totemEcoBC56"(NumChaves := 13, AtrasoMs := T#300MS, HabilitarNoInicio := TRUE, Reinicia := FALSE, SeletoraAuto := TRUE, ComEt200Ok := TRUE);\n'
    '"db3965i_totemEcoBC400"(NumChaves := 13, AtrasoMs := T#300MS, HabilitarNoInicio := TRUE, Reinicia := FALSE, SeletoraAuto := TRUE, ComEt200Ok := TRUE);\n'),
}
for nome, txt in arquivos.items():
    for velho in ('"db3000_', '"db3002_', '"db3100_', '"db3102_'):
        if velho in txt and nome.endswith('.scl') and 'chamadas' not in nome: sys.exit('DB de producao em ' + nome)
    (OUT / nome).write_text(txt, encoding='utf-8')
print('Gerado em', OUT.relative_to(R), ':', ', '.join(sorted(arquivos)))
