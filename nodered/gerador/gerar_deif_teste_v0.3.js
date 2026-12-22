#!/usr/bin/env node
/* =====================================================================================================================
   gerar_deif_teste_v0.3.js — gera nodered/flows/deif-teste-comunicacao-v0.3.json  ·  09/12/2026
   PARA QUE SERVE (leigo): fluxo de TESTE de comunicacao Node-RED -> DEIF AGC 150 (Modbus TCP, 192.168.2.2:502). SO LE. Nao comanda nada.
   NOVO NA v0.3 (10/12/2026): IP padrao 192.168.2.2 (lido no USW > Ethernet setting: 192.168.2.2 / 255.255.255.0 / gw 192.168.2.1). Antes na v0.2: enderecos CONFERIDOS na planilha oficial agc-150-modbus-server-tables (Rev. Y, sw 1.38) e no manual 4189341435-B.
   Le 4 blocos, todos FC04 (input register):
     A) 501..538 (38 reg): tensoes gerador (501-506, V), frequencias (507-509, escala 2), correntes (513-515, A), potencias kW (516-519), kVAr (520-523), kVA (524-527), FP (538, escala 2).
     B) 558..576 (19 reg): alarmes (558 total, 559 nao reconhecidos, 560 ativos reconhecidos), tentativas de partida (566), bateria (567, escala 1, V), RPM (576).
     C) 1018..1019 (2 reg, bits): GB ligado/desligado, MB, motor rodando; modos BLOCK/MANUAL/AUTO/TEST.
     D) 22315 (1 reg): bateria pelo metodo "Address 315 + 22000" (manual 4.3.1) — confere com o bloco B (567).
   ESCALA: valor real = registrador x 10^(-escala). Enderecos tal como na planilha (base zero; coluna PLC address = 30001 + endereco).
   NAO FAZ: nao grava registrador, nao usa FC 05/06/15/16, nao liga a fluxo do BT2. Outros valores (motor via ECU 593-595 etc.) so se houver ECU/J1939.
   COMO USAR: importar em ABA NOVA (backup antes), conferir IP/porta/ID, Deploy, clicar "Ler tudo 1x". Precisa node-red-contrib-modbus.
   ===================================================================================================================== */
const fs = require('fs'), path = require('path');
const IP = process.env.DEIF_IP || '192.168.2.2', PORTA = process.env.DEIF_PORTA || '502', UNIT = process.env.DEIF_UNIT || '1';
const TAB = 'deif_t_tab', CLI = 'deif_t_cli';
const FUNC_MONTA = `// SO LEITURA (FC04). Envia 4 pedidos em fila; cada um leva msg.bloco para o interpretador.
flow.set('deif_t0', Date.now());
const U = ${UNIT};
const blocos = [
  { bloco: 'A_eletrico', address: 501, quantity: 38 },
  { bloco: 'B_contadores_bateria_rpm', address: 558, quantity: 19 },
  { bloco: 'C_status_modos', address: 1018, quantity: 2 },
  { bloco: 'D_bateria_22315', address: 22315, quantity: 1 }
];
blocos.forEach(b => node.send({ bloco: b.bloco, payload: { fc: 4, unitid: U, address: b.address, quantity: b.quantity } }));
return null;`;
const FUNC_INTERPRETA = `const r = Array.isArray(msg.payload) ? msg.payload : null;
if (!r) { node.status({ fill: 'red', shape: 'ring', text: 'sem valor ' + msg.bloco }); return { payload: { ok: false, bloco: msg.bloco, bruto: msg.payload } }; }
const s = v => (v > 32767 ? v - 65536 : v);            // INT16s
const esc = (v, e) => Math.round(s(v) * Math.pow(10, -e) * 1e4) / 1e4;   // valor = reg x 10^-escala
const bit = (v, n) => ((v >> n) & 1) === 1;
const ms = Date.now() - (flow.get('deif_t0') || Date.now());
let o = { ok: true, bloco: msg.bloco, latenciaMs: ms };
if (msg.bloco === 'A_eletrico') {
  const g = a => r[a - 501];
  o.tensaoV = { L1L2: esc(g(501), 0), L2L3: esc(g(502), 0), L3L1: esc(g(503), 0), L1N: esc(g(504), 0), L2N: esc(g(505), 0), L3N: esc(g(506), 0) };
  o.frequenciaHz = { L1: esc(g(507), 2), L2: esc(g(508), 2), L3: esc(g(509), 2) };
  o.correnteA = { L1: esc(g(513), 0), L2: esc(g(514), 0), L3: esc(g(515), 0) };
  o.potenciaKW = { L1: esc(g(516), 0), L2: esc(g(517), 0), L3: esc(g(518), 0), total: esc(g(519), 0) };
  o.reativaKVAr = esc(g(523), 0); o.aparenteKVA = esc(g(527), 0); o.fp = esc(g(538), 2);
  node.status({ fill: 'green', shape: 'dot', text: o.tensaoV.L1L2 + ' V · ' + o.frequenciaHz.L1 + ' Hz · ' + ms + ' ms' });
} else if (msg.bloco === 'B_contadores_bateria_rpm') {
  const g = a => r[a - 558];
  o.alarmesTotal = s(g(558)); o.alarmesNaoReconhecidos = s(g(559)); o.alarmesAtivosReconhecidos = s(g(560)); o.tentativasPartida = s(g(566));
  o.bateriaV = esc(g(567), 1); o.rpm = s(g(576));
  node.status({ fill: 'green', shape: 'dot', text: o.bateriaV + ' V · ' + o.rpm + ' rpm · ' + ms + ' ms' });
} else if (msg.bloco === 'C_status_modos') {
  const a = r[0], b = r[1];
  o.motorRodando = bit(a, 6); o.gbLigado = bit(a, 4); o.gbDesligado = bit(a, 11); o.mbLigado = bit(a, 1); o.mbDesligado = bit(a, 12);
  o.modo = bit(b, 0) ? 'BLOCK' : bit(b, 2) ? 'MANUAL' : bit(b, 3) ? 'AUTO' : bit(b, 4) ? 'TEST' : (bit(b, 1) ? 'SEM REGULACAO' : 'indefinido');
  o.bruto = { reg1018: a, reg1019: b };
  node.status({ fill: 'green', shape: 'dot', text: 'modo ' + o.modo + ' · motor ' + (o.motorRodando ? 'ON' : 'off') + ' · ' + ms + ' ms' });
} else {
  const v = esc(r[0], 1); o.registrador22315 = r[0]; o.bateriaV = v;
  node.status({ fill: (v >= 5 && v <= 40) ? 'green' : 'yellow', shape: 'dot', text: v + ' V · ' + ms + ' ms' });
}
return { payload: o };`;
const N = [
  { id: TAB, type: 'tab', label: 'DEIF AGC150 · teste de comunicacao v0.3 (so leitura)', disabled: false, info: 'v0.3 (09/12/2026). So le (FC04): eletrico 501-538, contadores/bateria/RPM 558-576, status/modos 1018-1019, bateria 22315. Nao escreve nada. Nao ligar a fluxos do BT2.' },
  { id: CLI, type: 'modbus-client', name: 'AGC150 (Modbus TCP)', clienttype: 'tcp', bufferCommands: true, stateLogEnabled: true, queueLogEnabled: false, failureLogEnabled: true, tcpHost: IP, tcpPort: PORTA, tcpType: 'DEFAULT', serialPort: '', serialType: 'RTU-BUFFERD', serialBaudrate: '9600', serialDatabits: '8', serialStopbits: '1', serialParity: 'none', serialConnectionDelay: '100', serialAsciiResponseStartDelimiter: '0x3A', unit_id: UNIT, commandDelay: '1', clientTimeout: '3000', reconnectOnTimeout: true, reconnectTimeout: '2000', parallelUnitIdsAllowed: true, showWarnings: true, showLogs: true },
  { id: 'deif_t_nota', type: 'comment', z: TAB, name: 'SO LEITURA · FC04 · enderecos da planilha oficial (Rev. Y) · nao escreve', info: 'Escala: real = registrador x 10^-escala. Se nao responder, trocar o ID do escravo (1 -> 0 ou o configurado no AGC150).', x: 300, y: 40, wires: [] },
  { id: 'deif_t_inj1', type: 'inject', z: TAB, name: 'Ler tudo 1x', props: [{ p: 'payload' }], repeat: '', crontab: '', once: false, onceDelay: 0.1, topic: '', payload: '', payloadType: 'date', x: 120, y: 100, wires: [['deif_t_prep']] },
  { id: 'deif_t_inj2', type: 'inject', z: TAB, name: 'Ler a cada 5 s (desativado: ative para acompanhar)', props: [{ p: 'payload' }], repeat: '5', crontab: '', once: false, onceDelay: 0.1, topic: '', payload: '', payloadType: 'date', d: true, x: 220, y: 160, wires: [['deif_t_prep']] },
  { id: 'deif_t_prep', type: 'function', z: TAB, name: 'monta 4 leituras FC04', func: FUNC_MONTA, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 440, y: 100, wires: [['deif_t_get']] },
  { id: 'deif_t_get', type: 'modbus-flex-getter', z: TAB, name: 'le AGC150', showStatusActivities: true, showErrors: true, showWarnings: true, logIOActivities: false, server: CLI, useIOFile: false, ioFile: '', useIOForPayload: false, emptyMsgOnFail: false, keepMsgProperties: true, delayOnStart: false, startDelayTime: '', x: 650, y: 100, wires: [['deif_t_ok'], ['deif_t_erro']] },
  { id: 'deif_t_ok', type: 'function', z: TAB, name: 'interpreta (escala + bits)', func: FUNC_INTERPRETA, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 880, y: 80, wires: [['deif_t_dbg']] },
  { id: 'deif_t_erro', type: 'function', z: TAB, name: 'sem resposta', func: "node.status({ fill: 'red', shape: 'ring', text: 'sem resposta do AGC150' });\nmsg.payload = { ok: false, bloco: msg.bloco || null, motivo: 'sem resposta / erro Modbus', erro: (msg.error && msg.error.message) || msg.error || null, confira: 'IP " + IP + ", porta " + PORTA + ", ID do escravo " + UNIT + " (tente 0), cabo/rede, Modbus TCP no AGC150' };\nreturn msg;", outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 880, y: 140, wires: [['deif_t_dbg']] },
  { id: 'deif_t_dbg', type: 'debug', z: TAB, name: 'resultado do teste', active: true, tosidebar: true, console: false, tostatus: false, complete: 'payload', targetType: 'msg', statusVal: '', statusType: 'auto', x: 1120, y: 110, wires: [] }
];
const saida = path.join(__dirname, '..', 'flows', 'deif-teste-comunicacao-v0.3.json');
fs.writeFileSync(saida, JSON.stringify(N, null, 2) + '\n', 'utf8'); console.log('gerado ' + saida + ' (' + N.length + ' nos)');
