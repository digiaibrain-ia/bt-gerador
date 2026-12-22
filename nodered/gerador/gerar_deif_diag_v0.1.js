#!/usr/bin/env node
/* =====================================================================================================================
   gerar_deif_diag_v0.1.js — gera nodered/flows/deif-diagnostico-v0.1.json  ·  10/12/2026
   PARA QUE SERVE (leigo): descobrir POR QUE o AGC 150 respondeu "Modbus exception 1: Illegal function" no teste v0.4. Faz 21 leituras (SO LEITURA)
     = 7 pedidos x 3 IDs de escravo (1, 0 e 3) e mostra UMA tabela: qual pedido/ID o controlador aceitou e qual recusou.
   PEDIDOS (todos conferidos no manual 4189341435-B ou na planilha Rev. Y): FC04@22315 (bateria, manual 4.3.1), FC04@567 (DC supply, planilha), FC04@500 (versao da aplicacao),
     FC04@501 (tensao L1-L2), FC03@4407 (nominal frequency 1, exemplo do manual 4.3), FC02@4000 (alarme ativo, inicio da faixa), FC01@2000 (enable, inicio da faixa).
   NAO FAZ: nao escreve (sem FC 05/06/15/16), nao liga a fluxo do BT2. IP padrao 192.168.1.100, porta 502 (confirmado na bancada em 10/12/2026).
   COMO USAR: importar em aba nova, Deploy, clicar "Rodar diagnostico", esperar ~10 s e ler a ULTIMA mensagem do Debug ("tabela").
   ===================================================================================================================== */
const fs = require('fs'), path = require('path');
const IP = process.env.DEIF_IP || '192.168.1.100', PORTA = process.env.DEIF_PORTA || '502';
const TAB = 'deif_d_tab', CLI = 'deif_d_cli';
const FUNC_MONTA = `// SO LEITURA. 7 pedidos x 3 IDs de escravo.
const pedidos = [
  { n: 'FC04@22315 bateria (manual)', fc: 4, address: 22315 }, { n: 'FC04@567 DC supply (planilha)', fc: 4, address: 567 },
  { n: 'FC04@500 versao aplicacao', fc: 4, address: 500 }, { n: 'FC04@501 tensao L1-L2', fc: 4, address: 501 },
  { n: 'FC03@4407 nominal freq 1 (manual)', fc: 3, address: 4407 }, { n: 'FC02@4000 alarme ativo (inicio)', fc: 2, address: 4000 }, { n: 'FC01@2000 enable (inicio)', fc: 1, address: 2000 }];
const ids = [1, 0, 3], run = Date.now(); let i = 0;
flow.set('deif_d_run', run); flow.set('deif_d_res', []);
for (const u of ids) for (const p of pedidos) node.send({ run, teste: 'ID ' + u + ' · ' + p.n, payload: { fc: p.fc, unitid: u, address: p.address, quantity: 1 } });
return null;`;
const FUNC_COLETA = `// junta as respostas (ok ou erro) e, 4 s depois da ultima, emite UMA tabela.
if (msg.run !== flow.get('deif_d_run')) return null;
const r = flow.get('deif_d_res') || [];
const erro = (msg.error && (msg.error.message || String(msg.error))) || null;
const val = Array.isArray(msg.payload) ? msg.payload : null;
r.push(erro ? ('✖ ' + msg.teste + ' → ' + erro) : ('✔ ' + msg.teste + ' → valor ' + JSON.stringify(val)));
flow.set('deif_d_res', r);
node.status({ fill: 'yellow', shape: 'dot', text: r.length + '/21 respostas' });
const t = context.get('t'); if (t) clearTimeout(t);
context.set('t', setTimeout(() => { const f = flow.get('deif_d_res') || []; node.status({ fill: f.some(x => x[0] === '✔') ? 'green' : 'red', shape: 'dot', text: f.filter(x => x[0] === '✔').length + ' ok / ' + f.length }); node.send({ payload: { tabela: f.slice().sort(), recebidas: f.length, esperadas: 21 } }); }, 4000));
return null;`;
const N = [
  { id: TAB, type: 'tab', label: 'DEIF AGC150 · diagnostico (so leitura)', disabled: false, info: 'v0.1 (10/12/2026). 21 leituras para descobrir o ID e a funcao que o AGC150 aceita. Nao escreve nada.' },
  { id: CLI, type: 'modbus-client', name: 'AGC150 diag (Modbus TCP)', clienttype: 'tcp', bufferCommands: true, stateLogEnabled: false, queueLogEnabled: false, failureLogEnabled: false, tcpHost: IP, tcpPort: PORTA, tcpType: 'DEFAULT', serialPort: '', serialType: 'RTU-BUFFERD', serialBaudrate: '9600', serialDatabits: '8', serialStopbits: '1', serialParity: 'none', serialConnectionDelay: '100', serialAsciiResponseStartDelimiter: '0x3A', unit_id: '1', commandDelay: '50', clientTimeout: '2000', reconnectOnTimeout: true, reconnectTimeout: '2000', parallelUnitIdsAllowed: true, showWarnings: false, showLogs: false },
  { id: 'deif_d_inj', type: 'inject', z: TAB, name: 'Rodar diagnostico', props: [{ p: 'payload' }], repeat: '', crontab: '', once: false, onceDelay: 0.1, topic: '', payload: '', payloadType: 'date', x: 130, y: 100, wires: [['deif_d_prep']] },
  { id: 'deif_d_prep', type: 'function', z: TAB, name: 'monta 21 leituras (so leitura)', func: FUNC_MONTA, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 380, y: 100, wires: [['deif_d_get']] },
  { id: 'deif_d_get', type: 'modbus-flex-getter', z: TAB, name: 'le AGC150', showStatusActivities: false, showErrors: false, showWarnings: false, logIOActivities: false, server: CLI, useIOFile: false, ioFile: '', useIOForPayload: false, emptyMsgOnFail: false, keepMsgProperties: true, delayOnStart: false, startDelayTime: '', x: 620, y: 100, wires: [['deif_d_col'], ['deif_d_col']] },
  { id: 'deif_d_col', type: 'function', z: TAB, name: 'junta e monta a tabela', func: FUNC_COLETA, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 860, y: 100, wires: [['deif_d_dbg']] },
  { id: 'deif_d_dbg', type: 'debug', z: TAB, name: 'tabela', active: true, tosidebar: true, console: false, tostatus: false, complete: 'payload', targetType: 'msg', statusVal: '', statusType: 'auto', x: 1080, y: 100, wires: [] }
];
const saida = path.join(__dirname, '..', 'flows', 'deif-diagnostico-v0.1.json');
fs.writeFileSync(saida, JSON.stringify(N, null, 2) + '\n', 'utf8'); console.log('gerado ' + saida + ' (' + N.length + ' nos)');
