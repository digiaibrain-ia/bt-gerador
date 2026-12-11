#!/usr/bin/env python3
import subprocess
"""v1.81 (11/12/2026): FB101 v0.10 (DEV sem Ligar banco: watchdog robusto + DevMotivo). Resto igual a v1.80.
v1.80 (11/12/2026): medidor 1.10.261 (chips do Detalhes em Por patamar; dlgModo enxuto; dlgChHD 560x677). Resto igual a v1.79.
v1.79 (11/12/2026): medidor 1.10.261 (chip do card nao diz "Patamar: On" sem Operador Auto). Resto igual a v1.78.
v1.78 (11/12/2026): inclui fb1_supervisaoChaves16 com o numero no nome do bloco (erro "Data type fb_supervisaoChaves16 is unknown" no TIA). Resto igual a v1.77.
v1.77 (11/12/2026): blocos do ET200 com o numero no nome (fb1/fb2/fb3/fc5). Resto igual a v1.76.
v1.76 (11/12/2026): tag do DSE real CONFIRMADO (db2000 bitsStatus bit0) + teste D9 (simulador nao escreve leituraOk). Resto igual a v1.75.
v1.75 (11/12/2026): medidor 1.10.261 (Detalhes do Patamar em chips + batimento DEV) + 20_aguarda_ok_dev_sem_banco_v0.1 (fluxos v3.20 + blocos 1515/ET200 + passo a passo). Resto igual a v1.74.
v1.74 (11/12/2026): medidor 1.10.258 + plano DEV (so plano).
v1.73 (10/12/2026): medidor 1.10.257 (bloco Conferencia sai do card; so no dialogo). Resto igual a v1.72.
v1.72 (10/12/2026): medidor 1.10.256 (registro confere PS/NS/PN/NS na leitura de volta; PN e NS no relatorio PDF); DB2100 v0.5 + registro v1.13 (psns tambem String[40]) substituem v0.4/v1.12. Resto igual a v1.71.
v1.71 (10/12/2026): medidor 1.10.255 (PN sem o M, NS sem o S); DB2100 v0.4 (todas as String[20] -> [40]) + registro v1.12 substituem DB v0.3/v1.11 (que saem do pacote). Resto igual a v1.70.
v1.70 (10/12/2026): medidor 1.10.254 (Conferencia em dialogo proprio, DEV sem Ligar banco, PS/NS limpa o resto + rascunho), index v0.8 + catalogo SEM RNC, e (SO PARA APLICAR COM OK) DB2100 v0.3 + registro v1.11 em 19_aguarda_ok_db2100_v0.5. Resto igual a v1.69.
v1.69 (10/12/2026): medidor 1.10.250 (Conferencia passo a passo do Patamar). Resto igual a v1.68 (registro v0.12, FB108 v0.4 rascunho).
v1.66 (09/12/2026): MEDIDOR 1.10.248 (RNC retirado: botao, janela, aviso e modulo; fluxo rnc-api e paginas rnc_* saem do pacote) e registro_tempos_chaves v0.10 (duas colunas, sem a secao 4 de DBs). Resto igual a v1.65.
v1.65 (09/12/2026): registro_tempos_chaves v0.9 (pre-checagens, quarentena, leitura lenta, graficos, Importar DBs). Resto igual a v1.64.
v1.64 (09/12/2026): MEDIDOR 1.10.247 (sem menu ☰, sem arquivo externo; botao Patamar no PLC escondido). Resto igual a v1.63.
v1.63 (09/12/2026): MEDIDOR 1.10.246 (retirado o botao "Teste de chaves"; mais nada muda no Patamar). Resto igual a v1.62.
v1.62 (09/12/2026): registro_tempos_chaves v0.8 (degraus com 8 modelos de gerador, relatorio tecnico .html, instrucoes da secao 4). Resto igual a v1.61.
v1.61 (09/12/2026): registro_tempos_chaves v0.7 (teste novo: chave a chave so das habilitadas, Ligar banco, pausa 200/janela 5, degraus de gerador) + analise da 1a medicao. Resto igual a v1.60.
v1.60 (09/12/2026): registro_tempos_chaves v0.6 (titulo da tela corrigido) e plano de numeracao v7.8. Resto igual a v1.59.
v1.59 (08/12/2026): blocos de tempo v0.7 (fb4/fb5 com numero no nome; FB4 copia os arrays antes de chamar o FB5) + DBs reais do ET200 (db40i/db41i) em plc_et200 + doc ET200_BLOCOS_E_DBS. Resto igual a v1.58.
v1.58 (08/12/2026): blocos de tempo v0.6: fb_tempoEt200Banco sem UDInt (ET200 = S7-300 nao tem). Resto igual a v1.57.
v1.57 (08/12/2026): WT de tempos v0.5 com fim de linha do Windows (CRLF) para colar no TIA. Resto igual a v1.56.
v1.56 (08/12/2026): nomes reais dos DBs de tempo (db3020_tempoEtapas / db3120_tempoEtapas) nos WT e chamadas (tempo_etapas v0.4) e HTML registro_tempos_chaves v0.5 (reconhece esses nomes). Resto igual a v1.55.
v1.55 (08/12/2026): so troca o plano de numeracao v7.6 -> v7.7 (FB109, DB3020, DB3120 registrados). Resto igual a v1.54.
v1.54 (08/12/2026): blocos de tempo v0.3 SEM UDT (o TIA 1500 deu "Data type udt_tempoStat is unknown" com o UDT) e Registro de tempos v0.4. Resto igual a v1.53.
v1.53 (08/12/2026): blocos de tempo v0.2 (corrige o erro de compilacao do TIA: campos do UDT renomeados, MIN/MAX sao palavras do SCL) e Registro de tempos v0.3. Resto igual a v1.52.
v1.52 (08/12/2026): arquitetura v0.8, infografico v0.8 e padrao de fluxos v0.2 (a v1.51 levava v0.6/v0.7/v0.1); + Registro de tempos das chaves v0.2 (06_front_desenvolvimento, aparece no mesmo index/catalogo) e blocos de tempo 1515/ET200 (rascunho) em 18_tempo_etapas. Resto igual a v1.51.
v1.51 (03/12/2026): decisao tecnica do Reginaldo aplicada aos 4 bancos (os 4 bancos no mesmo numero v3.19: Ligar banco reescreve, sem quarentena, capacidade fora do fluxo); medidor 1.10.245.
Gera o pacote de implantacao v1.51 (zip + MANIFESTO.sha256) FORA do Git. Nao contem IP/senha/token: confere isso antes de gravar.
Uso: python3 scripts/pacote/gerar_pacote_implantacao_v1.81.py <pasta_de_saida>   (nao sobrescreve)"""
import hashlib, os, re, sys, zipfile
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FL = 'nodered/flows/bt2/'
def MIN(caminho):
    """v1.51: nome de arquivo todo em MAIUSCULAS (sem contar a versao e a extensao) passa para minusculas: LEIA-ME_PRIMEIRO.txt -> leia-me_primeiro.txt. Nomes com minusculas (codigo, fluxos, wt_) ficam como estao."""
    p = caminho.split('/'); m = re.match(r'^(.*?)((?:_v\d[\d._]*)?)(\.[^.]*)?$', p[-1]); base = m.group(1)
    if base and base != base.lower() and base == base.upper(): p[-1] = base.lower() + (m.group(2) or '') + (m.group(3) or '')
    return '/'.join(p)
def MAI(n):
    """v1.51: o JSON de fluxo mantem o nome do repositorio (minusculas, ex.: chaves-56-api-v3.19.json)"""
    return n
ARQ = [(FL + n + '.json', '01_fluxos_importar/' + MAI(n) + '.json') for n in (
    'chaves-56-api-v3.19', 'chaves-400-api-v3.19', 'chaves-550-api-v3.19', 'chaves-595-api-v3.19', 'gerador-capacidade-api-v1.0', 'registro-ensaio-db2100-api-v1.10', 'dev-logs-api-v1.3',
    'cliente-156-dse-plc-ensaio-v4.0', 'servidor-deepsea-api-gerador-v3_8')]
ARQ += [(FL + 'simulador-dse-demo-v7.json', '02_somente_bancada/simulador-dse-demo-v7.json'),
        ('dashboard/ferramentas/medidor_gerador_v1.10.261.html', '03_front_operacao/medidor_gerador_v1.10.261.html'),
        ('catalogo/catalogo_modelos_v0.1.csv', '03_front_operacao/catalogo_modelos_v0.1.csv'),
        ('dashboard/ferramentas/grafico_ensaio_v0.13.html', '03_front_operacao/grafico_ensaio_v0.13.html'),
        ('dashboard/ferramentas/medidor_gerador_v1.10.261.html', '06_front_desenvolvimento/medidor_gerador_v1.10.261.html'),
        ('dashboard/ferramentas/index_v0.8.html', '06_front_desenvolvimento/index.html'),
        ('catalogo/catalogo_modelos_v0.1.csv', '06_front_desenvolvimento/catalogo_modelos_v0.1.csv'),
        ('dashboard/ferramentas/gerenciador_logs_v1.10.html', '06_front_desenvolvimento/gerenciador_logs_v1.10.html'),
        ('dashboard/ferramentas/grafico_ensaio_v0.13.html', '06_front_desenvolvimento/grafico_ensaio_v0.13.html'),
        ('dashboard/ferramentas/mapa_fbs_v0.19.html', '06_front_desenvolvimento/mapa_fbs_v0.19.html'),
        ('dashboard/ferramentas/maquete_layout_v0.5.html', '06_front_desenvolvimento/maquete_layout_v0.5.html'),
        ('dashboard/ferramentas/api_cards_visor_v0.5.html', '06_front_desenvolvimento/api_cards_visor_v0.5.html'),
        ('dashboard/ferramentas/amostras_simulador_v0.7.html', '06_front_desenvolvimento/amostras_simulador_v0.7.html'),
        
        
        
        ('docs/bt2/auditoria/AUDITORIA_5_FUNDAMENTOS_v0.1.md', '05_documentos/AUDITORIA_5_FUNDAMENTOS_v0.1.md'), ('docs/bt2/auditoria/AUDITORIA_5_FUNDAMENTOS_RODADA2_v0.1.md', '05_documentos/AUDITORIA_5_FUNDAMENTOS_RODADA2_v0.1.md'), ('docs/bt2/auditoria/DECISOES_PERFIL_COMBUSTIVEL_E_ESCALONAMENTO_v0.1.md', '05_documentos/DECISOES_PERFIL_COMBUSTIVEL_E_ESCALONAMENTO_v0.1.md'), ('docs/bt2/auditoria/MODOS_DE_OPERACAO_v0.1.md', '05_documentos/MODOS_DE_OPERACAO_v0.1.md'),
        ('config/pc-bt2.env.example', '04_config/pc-bt2.env.example'),
        ('nodered/config/bancos_capacidade.json', '04_config/bancos_capacidade.json'),   # v1.32 (C1): arquivo de capacidade lido pelos fluxos de chaves (BT2_CAPACIDADE_JSON)
        ('nodered/config/LEIA-ME.md', '04_config/LEIA-ME_bancos_capacidade.md'),
        ('docs/bt2/migracao/IMPLANTACAO_C1_CHECKLIST_v0.1.md', '05_documentos/IMPLANTACAO_C1_CHECKLIST_v0.1.md'),
        ('docs/bt2/migracao/IMPLANTACAO_C2_PASSO6_CHECKLIST_v0.1.md', '05_documentos/IMPLANTACAO_C2_PASSO6_CHECKLIST_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_5_C2_RECUSA_DE_CAPACIDADE_E_DEGRAU_v0.1.md', '05_documentos/PASSO_5_C2_RECUSA_DE_CAPACIDADE_E_DEGRAU_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_6_ALARMES_E_LOGS_v0.1.md', '05_documentos/PASSO_6_ALARMES_E_LOGS_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_5_B1_B2_CATCH_DE_COMANDO_v0.1.md', '05_documentos/PASSO_5_B1_B2_CATCH_DE_COMANDO_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_5_C1_CAPACIDADE_NO_BACKEND_v0.1.md', '05_documentos/PASSO_5_C1_CAPACIDADE_NO_BACKEND_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_5_B3_B4_CATCH_VAZIO_v0.1.md', '05_documentos/PASSO_5_B3_B4_CATCH_VAZIO_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_3_BUILD_MODULAR_v0.1.md', '05_documentos/PASSO_3_BUILD_MODULAR_v0.1.md')]
for d in ('IMPLANTACAO_ROTEIRO_v0.11.md', 'CHECKLIST_BANCADA_v0.8.md', 'HANDOFF_IMPLANTACAO_v0.8.md', 'ROTEIRO_TESTE_PATAMAR_GERADOR_REAL_v0.1.md'): ARQ.append(('docs/bt2/migracao/' + d, '05_documentos/' + d))
ARQ.append(('docs/bt2/modulos/PATAMAR_CONFERENCIA_PASSO_A_PASSO_v0.2.md', '05_documentos/PATAMAR_CONFERENCIA_PASSO_A_PASSO_v0.2.md'))
ARQ += [('docs/bt2/ANALISE_CONCLUSAO_2026-11-10.md', '05_documentos/ANALISE_CONCLUSAO_2026-11-10.md'), ('BACKLOG_FORA_DE_ESCOPO.md', '05_documentos/BACKLOG_FORA_DE_ESCOPO.md'),
        ('docs/bt2/modulos/DADOS_ENSAIO_POR_NS_v0.1.md', '05_documentos/DADOS_ENSAIO_POR_NS_v0.1.md'), ('docs/bt2/modulos/REGISTRO_ENSAIO_V1.10_NS.md', '05_documentos/REGISTRO_ENSAIO_V1.10_NS.md'),
        ('docs/bt2/modulos/DECODIFICA_SERIE_MWM_v0.1.md', '05_documentos/DECODIFICA_SERIE_MWM_v0.1.md'),
        ('docs/bt2/modulos/ALARME_INTELIGENTE_v0.1.md', '05_documentos/ALARME_INTELIGENTE_v0.1.md'), ('docs/bt2/modulos/ALARME_INTELIGENTE_v0.2.md', '05_documentos/ALARME_INTELIGENTE_v0.2.md'), ('docs/bt2/modulos/CENTRAL_REGISTROS_v0.4_EXPORTAR.md', '05_documentos/CENTRAL_REGISTROS_v0.4_EXPORTAR.md'),
        ('docs/modulos/BANCOS_VISIVEIS_v0.1.md', '05_documentos/BANCOS_VISIVEIS_v0.1.md'),
        ('docs/bt2/modulos/MAPA_FBS_v0.18.md', '05_documentos/MAPA_FBS_v0.18.md'), ('docs/bt2/modulos/MAPA_FBS_v0.19.md', '05_documentos/MAPA_FBS_v0.19.md'),
        ('docs/bt2/plc/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx', '05_documentos/PLANO_NUMERACAO_BLOCOS_PLC_v7.8.xlsx'),
        ('docs/bt2/migracao/LEIA-ME_ENTREGA_IMPLANTACAO_v1.81.txt', 'LEIA-ME_PRIMEIRO.txt')]
ARQ += [('nodered/config/bt2_json_invalido_400_v0.1.js', '04_config/bt2_json_invalido_400_v0.1.js'),   # v1.32: middleware opcional (F2-1)
        ('docs/bt2/migracao/ROTEIRO_IMPLANTACAO_REGINALDO_v0.4.md', '05_documentos/ROTEIRO_IMPLANTACAO_REGINALDO_v0.4.md'),
        ('docs/bt2/migracao/CHECKLIST_GO_LIVE_v0.1.md', '05_documentos/CHECKLIST_GO_LIVE_v0.1.md'),
        ('docs/bt2/auditoria/RESULTADO_ANTES_E_DEPOIS_v0.1.md', '05_documentos/RESULTADO_ANTES_E_DEPOIS_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_7_PROVAR_OS_TESTES_v0.1.md', '05_documentos/PASSO_7_PROVAR_OS_TESTES_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_8_CONGELAMENTO_v0.1.md', '05_documentos/PASSO_8_CONGELAMENTO_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_9_CORRIDA_DE_CAPACIDADE_v0.1.md', '05_documentos/PASSO_9_CORRIDA_DE_CAPACIDADE_v0.1.md'),
        ('docs/bt2/auditoria/PASSO_10_LEITURA_EM_BLOCOS_E_LOTE_v0.1.md', '05_documentos/PASSO_10_LEITURA_EM_BLOCOS_E_LOTE_v0.1.md'),
        ('docs/bt2/contratos/CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md', '05_documentos/CONTRATO_HTTP_COMANDO_EM_LOTE_v0.1.md'),
        ('docs/bt2/auditoria/ANALISE_COMUNICACAO_S7_E_GATEWAY_v0.1.md', '05_documentos/ANALISE_COMUNICACAO_S7_E_GATEWAY_v0.1.md'),
        ('plc/bt2/entrega_lote_v0.1/COMO_USAR.txt', 'plc_lote_rascunho/COMO_USAR.txt'),
        ('plc/bt2/entrega_lote_v0.1/PLC_1515/fb105_loteMascara_v0.1.scl', 'plc_lote_rascunho/PLC_1515/fb105_loteMascara_v0.1.scl'),
        ('plc/bt2/entrega_lote_v0.1/PLC_1515/fb106_loteMascara32_v0.1.scl', 'plc_lote_rascunho/PLC_1515/fb106_loteMascara32_v0.1.scl'),
        ('plc/bt2/entrega_lote_v0.1/PLC_1515/db_campos_lote_v0.1.txt', 'plc_lote_rascunho/PLC_1515/db_campos_lote_v0.1.txt'),
        ('docs/bt2/auditoria/PROMESSAS_DOS_MODULOS_v0.1.md', '05_documentos/PROMESSAS_DOS_MODULOS_v0.1.md'),
        ('docs/bt2/auditoria/REVISAO_INDEPENDENTE_PASSO_7_v0.1.md', '05_documentos/REVISAO_INDEPENDENTE_PASSO_7_v0.1.md')]
# ---- v1.33 (02/12/2026): o que foi feito de 22/11 a 02/12
ARQ.append(('docs/bt2/ensaio/decisao_tecnica_chaves_2026-12-03_v0.2.md', '05_documentos/decisao_tecnica_chaves_2026-12-03_v0.2.md'))
ARQ += [(FL + 'patamar-plc-api-v0.2.json', '15_patamar_no_plc/fluxos/patamar-plc-api-v0.2.json'),
        ('docs/bt2/modulos/PATAMAR_NO_PLC_ESPECIFICACAO_v0.3.md', '15_patamar_no_plc/PATAMAR_NO_PLC_ESPECIFICACAO_v0.3.md'),
        ('docs/bt2/modulos/PATAMAR_NO_PLC_ESPECIFICACAO_v0.3.md', '05_documentos/PATAMAR_NO_PLC_ESPECIFICACAO_v0.3.md'),
        ('docs/bt2/ensaio/ANALISE_TESTE_CHAVES_2026-12-01.md', '05_documentos/ANALISE_TESTE_CHAVES_2026-12-01.md'),
        ('docs/bt2/modulos/TESTE_ACIONAMENTO_CHAVES_v0.1.md', '05_documentos/TESTE_ACIONAMENTO_CHAVES_v0.1.md'),
        ('docs/bt2/migracao/TRACE_TIA_CB_LIGAR_v0.1.md', '05_documentos/TRACE_TIA_CB_LIGAR_v0.1.md'),
        ('docs/bt2/migracao/ROTEIRO_TESTE_TARDE_2026-12-02_v0.2.md', '05_documentos/ROTEIRO_TESTE_TARDE_2026-12-02_v0.2.md')]
for _sub, _dst in (('plc/bt2/patamar_plc_v0.4', '15_patamar_no_plc/plc_patamar_v0.4'), ('plc/bt2/patamar_plc_v0.3', '15_patamar_no_plc/plc_patamar_v0.3'), ('plc/bt2/diagnostico_cb_v0.1', '16_diagnostico_cb/plc_diagnostico')):
    for _n in sorted(os.listdir(os.path.join(RAIZ, _sub))):
        if _n.startswith(('fb102_', 'fb105_', 'SUBSTITUIDO')) or _n in ('chamadas_diagCb_v0.1.scl', 'chamadas_diagCb_v0.2.scl'): continue   # numeracao antiga/errada (FB102 = BC59,5; FB105 = lote por mascara): so o FB107 (v0.4) vai no pacote
        _dn = re.sub(r'^nomes_tabela_observacao_(BC\d+)_(v[\d.]+)\.txt$', r'wt_diagCb_\1_\2.txt', _n)   # v1.51: watch table sempre wt_...
        if _n.endswith(('.scl', '.db', '.udt', '.md', '.txt')): ARQ.append((_sub + '/' + _n, _dst + '/' + _dn))
for _n in ('gerar_patamar_api_v0.2.py', 'gerar_guarda_patamar_v0.1.py', 'gerar_reescreve_v0.1.py', 'gerar_lote_pdu_v0.1.py', 'gerar_lote_janela_v0.1.py', 'gerar_corrige_lote_visual_v0.1.py', 'gerar_banco_reescreve_v0.1.py', 'gerar_unifica_versao_v0.1.py'):
    ARQ.append(('nodered/gerador/' + _n, '17_geradores/' + _n))
for _n in ('gerar_api_cards_visor_v0.5.py', 'gerar_gerenciador_logs_v1.10.py'):
    ARQ.append(('dashboard/gerador/' + _n, '17_geradores/' + _n))
# ---- v1.52 (08/12/2026): Registro de tempos das chaves (HTML) + blocos de tempo dos PLCs (rascunho; muda PLC so com backup e OK)
ARQ.append(('dashboard/ferramentas/registro_tempos_chaves_v0.12.html', '06_front_desenvolvimento/registro_tempos_chaves_v0.12.html'))
_T = 'plc/bt2/tempo_etapas_v0.7'
for _n in sorted(os.listdir(os.path.join(RAIZ, _T))):
    if _n.endswith(('.scl', '.udt', '.md', '.db')): ARQ.append((_T + '/' + _n, '18_tempo_etapas/' + _n))
    elif _n.startswith('nomes_tabela_observacao_') and _n.endswith('.txt'): ARQ.append((_T + '/' + _n, '18_tempo_etapas/' + re.sub(r'^nomes_tabela_observacao_(.+)_(v[\d.]+)\.txt$', r'wt_tempo_\1_\2.txt', _n)))

# ---- v1.70: DB2100 v0.3 + registro v1.11 (psns/pn/ns). NAO entram em 01_fluxos_importar (a v1.10 continua la): PLC e Node-RED mudam juntos, so com backup e OK do Reginaldo
ARQ.append(('docs/bt2/migracao/PLANO_DEV_SEM_LIGAR_BANCO_v0.1.md', '05_documentos/PLANO_DEV_SEM_LIGAR_BANCO_v0.1.md'))
ARQ += [(FL + 'registro-ensaio-db2100-api-v1.13.json', '19_aguarda_ok_db2100_v0.5/registro-ensaio-db2100-api-v1.13.json'),
        ('plc/bt2/bancos_cargas/db2100_BancoTeste2_SnapManual_v0.5.db', '19_aguarda_ok_db2100_v0.5/db2100_BancoTeste2_SnapManual_v0.5.db'),
        ('docs/bt2/modulos/REGISTRO_ENSAIO_V1.13_PSNS.md', '19_aguarda_ok_db2100_v0.5/REGISTRO_ENSAIO_V1.13_PSNS.md'),
        ('docs/bt2/modulos/REGISTRO_ENSAIO_V1.13_PSNS.md', '05_documentos/REGISTRO_ENSAIO_V1.13_PSNS.md'),
        ('nodered/gerador/gerar_registro_ensaio_v1.13_v0.3.py', '17_geradores/gerar_registro_ensaio_v1.13_v0.3.py')]

# ---- v1.81: modo DEV "sem Ligar banco" (SO COM OK; PLC e Node-RED juntos). Fora de 01_fluxos_importar
_D = '20_aguarda_ok_dev_sem_banco_v0.1/'
ARQ += [(FL + 'chaves-56-api-v3.20.json', _D + 'fluxos/chaves-56-api-v3.20.json'), (FL + 'chaves-400-api-v3.20.json', _D + 'fluxos/chaves-400-api-v3.20.json'),
        ('docs/bt2/migracao/APLICACAO_DEV_SEM_LIGAR_BANCO_v0.1.md', _D + 'APLICACAO_DEV_SEM_LIGAR_BANCO_v0.1.md'),
        ('docs/bt2/migracao/APLICACAO_DEV_SEM_LIGAR_BANCO_v0.1.md', '05_documentos/APLICACAO_DEV_SEM_LIGAR_BANCO_v0.1.md'),
        ('nodered/gerador/gerar_chaves_dev_sem_banco_v0.1.py', '17_geradores/gerar_chaves_dev_sem_banco_v0.1.py'),
        ('plc/bt2/gerador/gerar_dev_sem_banco_v0.1.py', '17_geradores/gerar_dev_sem_banco_v0.1.py')]
for _sub in ('PLC_1515', 'PLC_ET200'):
    for _n in sorted(os.listdir(os.path.join(RAIZ, 'plc/bt2/entrega_dev_sem_banco_v0.1', _sub))):
        ARQ.append(('plc/bt2/entrega_dev_sem_banco_v0.1/%s/%s' % (_sub, _n), '%s%s/%s' % (_D, _sub, _n)))
EXT = ('.scl', '.db')
PLC = 'plc/bt2/entrega_1200_v0.17'
for sub in ('PLC_1515', 'PLC_CARGA_1200'):
    for n in sorted(os.listdir(os.path.join(RAIZ, PLC, sub))):
        if n.endswith(EXT): ARQ.append(('%s/%s/%s' % (PLC, sub, n), 'plc/%s/%s' % (sub, n)))
ET = 'plc/bt2/entrega_et200_v0.7'   # v1.32: ET200 v0.7 (fb_bancosEt200 v0.2 com Ligar Banco seguro, fc v0.7, ibancosEt200.db)   # v1.9: blocos do ET200 (teste provisorio) + 1515 para o ET200
for sub in ('PLC_1515', 'PLC_ET200'):
    for n in sorted(os.listdir(os.path.join(RAIZ, ET, sub))):
        if n.endswith(EXT): ARQ.append(('%s/%s/%s' % (ET, sub, n), 'plc_et200/%s/%s' % (sub, n)))
ARQ.append((ET + '/COMO_USAR_et200.txt', 'plc_et200/COMO_USAR_et200.txt'))
ARQ += [('plc/bt2/et200_dbs_projeto_v0.1/' + _n, 'plc_et200/PLC_ET200/' + _n) for _n in ('db41i_bancosEt200_v0.1.db', 'db40i_bc56_bancoEt200_16_v0.3.db')]   # v1.59: DBs de instancia como estao no TIA
ARQ.append(('docs/bt2/plc/ET200_BLOCOS_E_DBS_DO_PROJETO_v0.1.md', '05_documentos/ET200_BLOCOS_E_DBS_DO_PROJETO_v0.1.md'))
ARQ.append(('docs/bt2/ensaio/ANALISE_REGISTRO_TEMPOS_2026-12-09.md', '05_documentos/ANALISE_REGISTRO_TEMPOS_2026-12-09.md'))
# v1.11: DBs de setup por tensao (o fluxo le o DB3002/DB3102) em cada pasta do 1515; padrao de fluxos e infografico; teste S7 isolado (diagnostico, usa ${PLC_IP})
for _d in ('plc/PLC_1515', 'plc_et200/PLC_1515'):
    for _n in ('db3002_BC56_SetupPorTensao_v0.2.db', 'db3102_BC400_SetupPorTensao_v0.2.db'): ARQ.append(('plc/bt2/bancos_cargas/' + _n, _d + '/' + _n))
ARQ += [('docs/bt2/padroes/PADRAO_FLUXOS_NODERED_v0.2.md', '05_documentos/PADRAO_FLUXOS_NODERED_v0.2.md'), ('docs/bt2/plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.6.html', '05_documentos/INFOGRAFICO_CHAMADAS_BLOCOS_v0.6.html'),
        (FL + 'teste-s7-isolado-v0.1.json', '07_diagnostico/teste-s7-isolado-v0.1.json')]
ARQ.append((PLC + '/COMO_USAR.txt', 'plc/COMO_USAR_1200.txt'))
# v1.51 (03/12/2026): kit de diagnostico da perda de ~7 % (v0.4: pagina HTML com botao, trace ao vivo, sem PowerShell; roda no PC BT2 = a bancada). Fica em 07_diagnostico/, fora de 01_fluxos_importar
ARQ.append((FL + 'diag-perda-bit-todas-v0.9.json', '07_diagnostico/diag_perda_bit/diag-perda-bit-todas-v0.9.json'))   # v1.51: UM arquivo com as 4 abas (3 desativadas)
ARQ += [('plc/bt2/diagnostico_perda_bit_v0.1/db3999_diagBit_v0.1.db', '07_diagnostico/diag_perda_bit/db3999_diagBit_v0.1.db'),
        ('scripts/diagnostico/rodar_diag_perda_bit_v0.2.ps1', '07_diagnostico/diag_perda_bit/rodar_diag_perda_bit_v0.2.ps1'),
        ('scripts/diagnostico/analisa_perda_bit_v0.1.py', '07_diagnostico/diag_perda_bit/analisa_perda_bit_v0.1.py'),
        ('docs/bt2/ensaio/diag_perda_bit_roteiro_v0.9.md', '07_diagnostico/diag_perda_bit/diag_perda_bit_roteiro_v0.9.md'),
        ('nodered/gerador/gerar_diag_perda_bit_v0.9.py', '17_geradores/gerar_diag_perda_bit_v0.9.py'), ('nodered/gerador/diag_perda_bit_pagina_v0.7.html', '17_geradores/diag_perda_bit_pagina_v0.7.html')]
# ---- v1.32 (17/11/2026): catalogo DSE, todos os .js do projeto, pacote do Alexandre (1200 v0.17), arquitetura v0.6, infografico v0.7, resumo
ARQ += [('scripts/catalogo/catalogo_dse_v0.1.py', '10_catalogo_dse/catalogo_dse_v0.1.py'),
        ('docs/bt2/arquitetura/arquitetura_bt2_v0.8_editavel.html', '05_documentos/arquitetura_bt2_v0.8_editavel.html'),
        ('docs/bt2/plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html', '05_documentos/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html'),
        ('docs/bt2/arquitetura/RESUMO_ARQUITETURA_REUNIAO_v0.1.md', '05_documentos/RESUMO_ARQUITETURA_REUNIAO_v0.1.md'),
        ('docs/bt2/arquitetura/arquitetura_bt2_v0.8_editavel.html', '06_front_desenvolvimento/arquitetura_bt2_v0.8_editavel.html'),
        ('docs/bt2/plc/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html', '06_front_desenvolvimento/INFOGRAFICO_CHAMADAS_BLOCOS_v0.8.html'),
        ('docs/bt2/migracao/LEIA-ME_PACOTE_ALEXANDRE_1200_v0.1.txt', '12_para_alexandre/LEIA-ME_PACOTE_ALEXANDRE_1200_v0.1.txt'),
        ('plc/bt2/entrega_1200_v0.17/COMO_USAR.txt', '12_para_alexandre/COMO_USAR.txt'),
        ('plc/bt2/entrega_1200_v0.17/PLC_CARGA_1200/fb_bancosCarga1200_v0.1.scl', '12_para_alexandre/PLC_CARGA_1200/fb_bancosCarga1200_v0.1.scl')]
# bibliotecas de terceiros usadas pelo projeto (OCR tesseract) e o exemplo sintetico do catalogo
_vendor = subprocess.run(['git', '-C', RAIZ, 'ls-files', 'dashboard/vendor/'], capture_output=True, text=True, check=True).stdout.split()
ARQ += [(v, '13_vendor/' + v[len('dashboard/vendor/'):]) for v in _vendor]
ARQ += [('catalogo/exemplo_SINTETICO_amostras.csv', '14_exemplo_sintetico/exemplo_SINTETICO_amostras.csv'), ('catalogo/exemplo_SINTETICO_resumo.txt', '14_exemplo_sintetico/exemplo_SINTETICO_resumo.txt')]
# todos os .js do projeto (node_modules fora; bibliotecas de terceiros estao em 13_vendor)

_js = subprocess.run(['git', '-C', RAIZ, 'ls-files', '*.js'], capture_output=True, text=True, check=True).stdout.split()
# guardas de producao com IPs reais escritos no codigo: NAO vao para o pacote (ver BACKLOG: IP real no Git)
_EXCLUIR_IP = {'tests/integracao/t0_trava_producao.test.js', 'tests/integracao/trava_producao.js'}
_js = [j for j in _js if '/node_modules/' not in j and j not in _EXCLUIR_IP]
ARQ += [(j, '09_todos_os_js/' + j) for j in _js]
IP = re.compile(rb'\b(10|172\.(1[6-9]|2[0-9]|3[01])|192\.168)\.\d{1,3}\.\d{1,3}(\.\d{1,3})?\b')
def _zip_alexandre(itens):
    import io
    itens = [(MIN(d), c) for d, c in itens]
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for d, c in itens: z.writestr('pacote_alexandre_1200/' + d, c)
        z.writestr('pacote_alexandre_1200/MANIFESTO.sha256', ''.join('%s  %s\n' % (hashlib.sha256(c).hexdigest(), d) for d, c in sorted(itens)))
    return b.getvalue()

def _versao(nome):
    m = re.search(r'_v(\d+(?:[._]\d+)*)\.js$', nome)
    return tuple(int(x) for x in re.split(r'[._]', m.group(1))) if m else ()
def _base(nome):
    return re.sub(r'_v\d+(?:[._]\d+)*(?=\.js$)', '', nome)
def filtra(arq):
    """v1.32: pacote por categoria. Corta versoes antigas, duplicatas e testes; mantem a versao atual de cada modulo JS."""
    cont = {}
    for o, d in arq:
        cont.setdefault(d, o)
    out, vistos = [], set()
    # 06_front_desenvolvimento mantem as ferramentas: o catalogo do menu (gerado a partir dela) precisa delas la
    # 2) fontes JS: so a versao atual de cada modulo, sem testes e sem bibliotecas
    js_atual = {}
    for o, d in arq:
        if d.startswith('09_todos_os_js/'):
            continue
    fontes = subprocess.run(['git', '-C', RAIZ, 'ls-files', 'dashboard/modulos-fonte/*.js', 'nodered/gerador/*.js'], capture_output=True, text=True, check=True).stdout.split()
    for f in fontes:
        if 'rnc' in os.path.basename(f).lower() or 'deif' in os.path.basename(f).lower(): continue   # RNC fora do pacote; teste DEIF (traz o IP do controlador) e entregue a parte, nao vai ao pacote de producao
        k = _base(os.path.basename(f))
        if k not in js_atual or _versao(f) > _versao(js_atual[k]):
            js_atual[k] = f
    for o, d in arq:
        if d.startswith('09_todos_os_js/') or d.startswith('12_para_alexandre/'):
            continue   # substituidos abaixo (fontes atuais) e pelo zip do programador
        if d.startswith('08_rnc/') and d.endswith('.js') and not d.endswith('rnc_teste_bancada_v0.3.js'):
            continue   # so a versao atual do teste de bancada do RNC
        if (o.startswith('tests/') or '/tests/' in o) and not d.startswith('08_rnc/'):   # o teste de bancada do RNC e usado na bancada: fica
            continue
        out.append((o, d))
    for k, f in sorted(js_atual.items()):
        out.append((f, '09_fontes_js_atuais/' + os.path.basename(f)))
    out.append(('plc/bt2/entrega_1200_v0.17/COMO_USAR.txt', '12_para_alexandre/COMO_USAR.txt'))
    out.append(('docs/bt2/migracao/LEIA-ME_PACOTE_ALEXANDRE_1200_v0.1.txt', '12_para_alexandre/LEIA-ME_PACOTE_ALEXANDRE_1200_v0.1.txt'))
    return out

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    saida = os.path.abspath(sys.argv[1]); os.makedirs(saida, exist_ok=True)
    zp = os.path.join(saida, 'entrega_implantacao_bt2_v1.81.zip'); assert not os.path.exists(zp), 'ja existe: ' + zp
    itens = []
    import importlib.util as _u
    _sp = _u.spec_from_file_location('alx', os.path.join(RAIZ, 'scripts', 'pacote', 'gerar_pacote_alexandre_1200_v0.1.py')); _alx = _u.module_from_spec(_sp); _sp.loader.exec_module(_alx)
    for o, d in filtra(ARQ):
        p = os.path.join(RAIZ, o); assert os.path.exists(p), 'falta ' + o
        b = open(p, 'rb').read()
        if d.endswith(('.json', '.html', '.js', '.md', '.txt', '.scl', '.db', '.example')): assert not IP.search(b), 'IP real em ' + o
        itens.append((MIN(d), b))
    itens += [('11_pacote_alexandre_zip/pacote_alexandre_1200_v0.17.zip', _zip_alexandre(_alx.monta_itens()))]   # o zip do programador, pronto para enviar
    # catalogo de ferramentas GERADO a partir dos arquivos da pasta de desenvolvimento deste pacote (maior versao de cada ferramenta; nome sem versao)
    import importlib.util
    sp = importlib.util.spec_from_file_location('cat', os.path.join(RAIZ, 'dashboard', 'gerador', 'gerar_catalogo_auto_v0.2.5.py')); cat = importlib.util.module_from_spec(sp); sp.loader.exec_module(cat)
    dev = [d.split('/')[-1] for d, _ in itens if d.startswith('06_front_desenvolvimento/')]
    cj = cat.monta(open(os.path.join(cat.PASTA, cat.BASE), encoding='utf-8').read(), dev, 'pacote v1.81').encode('utf-8')
    itens.append(('06_front_desenvolvimento/catalogo_ferramentas.js', cj)); itens.append(('03_front_operacao/catalogo_ferramentas.js', cj))   # v1.9: o menu da operacao tambem precisa do catalogo
    man = ''.join('%s  %s\n' % (hashlib.sha256(b).hexdigest(), d) for d, b in sorted(itens))
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        for d, b in itens: z.writestr('entrega_implantacao_bt2/' + d, b)
        z.writestr('entrega_implantacao_bt2/manifesto.sha256', man)
    print('gerado', zp, len(itens), 'arquivos')
if __name__ == '__main__': main()
