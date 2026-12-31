/* Ponte do totem para o banco principal (fb951_totemPonte): totem (Node-RED real, fluxo totem-1500) -> DB3950/3960 -> PONTE (gemeo JS do .scl) -> DB3000/3100 -> "FB101" emulado -> retorno real.
   PLC SIMULADO em memoria. NAO prova o bloco SCL (nao compilado no TIA), o FB101 real, o ET200 nem a bancada. Rodar: node --test tests/integracao/totem/totem_ponte.test.js */
'use strict';
process.env.BT2_AMBIENTE_TESTE = 'local';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { sobe } = require('../harness.js');
const { ENV_TESTE, esperaAte, get, post } = require('../ajudas.js');
const { emulaPonte } = require('./emula_ponte.js');
const R = path.join(__dirname, '../../..');
const FLUXO = path.join(R, 'nodered/flows/bt2/totem-1500-api-v0.4.json');
const PLC5 = path.join(R, 'plc/bt2/totem_1500_v0.5'), PLC6 = path.join(R, 'plc/bt2/totem_1500_v0.6'), PLC7 = path.join(R, 'plc/bt2/totem_1500_v0.7');
const semComentarios = t => t.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');

test('SCL da ponte: so escreve o COMANDO do principal (CbPrincipal), na borda, com as travas; sem I/O; OB30 liga cada banco ao DB certo', () => {
  const fb = semComentarios(fs.readFileSync(path.join(PLC7, 'fb951_totemPonte_v0.7.scl'), 'utf8'));
  assert.match(fb, /Totem\s*:\s*"udt_TotemBanco"/);
  assert.ok(!/%[IQM]|PEEK|POKE|"db\d+_/i.test(fb), 'sem I/O e sem DB fixo');
  assert.deepStrictEqual([...new Set((fb.match(/#(CbPrincipal|SbPrincipal|HabPrincipal|ColadoPrincipal)\[#i\]\s*:=/g) || []).map(x => x.replace(/\[#i\]\s*:=/, '')))], ['#CbPrincipal'], 'so o CbPrincipal pode ser escrito');
  assert.match(fb, /IF #libera AND #HabPrincipal\[#i\] AND \(NOT #ColadoPrincipal\[#i\]\) THEN\s+#CbPrincipal\[#i\] := TRUE;/);
  assert.match(fb, /#libera := #BancoLigado AND #SeletoraAuto AND #ComOk AND \(#ChaveSel = 0\)/);
  assert.match(fb, /ELSIF \(NOT #Totem\.cb\.ligar\[#i\]\) AND #cbAnt\[#i\] THEN[\s\S]*?#CbPrincipal\[#i\] := FALSE;/);        // desligar sempre permitido
  assert.match(fb, /#Totem\.sb\.ligada\[#i\] := #SbPrincipal\[#i\]/);                                                        // retorno REAL
  assert.strictEqual((fb.match(/#CbPrincipal\[#i\] := TRUE/g) || []).length, 2, 'so 2 escritas TRUE: a borda aceita e a reescrita, ambas dentro das travas');
  assert.match(fb, /ELSIF #derrubado THEN[^\n]*\n\s+IF #libera AND #HabPrincipal\[#i\] AND \(NOT #ColadoPrincipal\[#i\]\) AND \(#nReesc\[#i\] < #MaxReescritas\) THEN\s+IF #tmrReesc\[#i\]\.Q THEN\s+#CbPrincipal\[#i\] := TRUE;/);   // reescrita so com as travas
  assert.match(fb, /ReescritaMs : Time := T#500MS;[\s\S]*MaxReescritas : Int := 2;/);
  const ob = semComentarios(fs.readFileSync(path.join(PLC5, 'ob30_totem_v0.5.scl'), 'utf8'));
  for (const [inst, tot, main] of [['db3956i_totemPonte_BC56', 'db3950_TotemBC56', 'db3000_BC56_Chaves'], ['db3966i_totemPonte_BC400', 'db3960_TotemBC400', 'db3100_BC400_Chaves']]) {
    const m = new RegExp('"' + inst + '"\\(([\\s\\S]*?)\\);').exec(ob); assert.ok(m, inst + ' nao chamado');
    const c = m[1]; assert.match(c, new RegExp('Totem := "' + tot + '"'));
    for (const campo of ['cbBanco.ligar', 'sbBanco.seletoraAuto', 'sbBanco.comEt200Ok', 'setup.chaveSel', 'cb.ligar', 'sb.ligada', 'setup.habilitada', 'sbRet.contatorColado']) assert.match(c, new RegExp('"' + main + '"\\.' + campo.replace('.', '\\.')));
    const outros = [...c.matchAll(/"(db\d+_[A-Za-z0-9]+)"/g)].map(x => x[1]).filter(x => ![tot, main].includes(x)); assert.deepStrictEqual(outros, [], 'banco cruzado em ' + inst);
  }
  for (const i of ['db3956i_totemPonte_BC56_v0.5.db', 'db3966i_totemPonte_BC400_v0.5.db']) assert.match(fs.readFileSync(path.join(PLC5, i), 'utf8'), /"fb951_totemPonte"\s+BEGIN/);
});

test('ponte (gemeo JS) + Node-RED real do totem: liga/desliga pelo principal, travas recusam, principal derruba, so age na borda, BC56 e BC400 separados', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  const prepara = (main) => { h.plc.escrever('DB' + main + ',X460.0', true); h.plc.escrever('DB' + main + ',X462.0', true); h.plc.escrever('DB' + main + ',X462.1', true); for (let i = 0; i < 13; i++) h.plc.escrever('DB' + main + ',X' + (4 + (i >> 3)) + '.' + (i & 7), true); };
  prepara(3000); prepara(3100);
  const p56 = emulaPonte(h.plc, 3950, 3000), p400 = emulaPonte(h.plc, 3960, 3100);
  const chave = (b, i, ligar) => post(h, '/api/totem/' + b + '/chave', { indice: i, ligar });
  const bit = (db, base, i) => h.plc.ler('DB' + db + ',X' + (base + ((i - 1) >> 3)) + '.' + ((i - 1) & 7));
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/totem/bc56')).status === 200 && (await get(h, '/api/totem/bc400')).status === 200, 15000));
    // 1) liga: totem -> principal (CB) -> retorno REAL -> totem; 200 so com o retorno
    let r = await chave('bc56', 3, true); assert.strictEqual(r.status, 200, JSON.stringify(r.j));
    assert.strictEqual(bit(3000, 0, 3), true); assert.strictEqual(bit(3000, 2, 3), true); assert.strictEqual(bit(3950, 2, 3), true);
    await new Promise(res => setTimeout(res, 600));
    assert.strictEqual(p56.escritasPrincipalCb.filter(e => e.i === 3 && e.v).length, 1, 'a ponte so escreve TRUE na borda (nao a cada ciclo)');
    // 2) desliga (sempre permitido)
    r = await chave('bc56', 3, false); assert.strictEqual(r.status, 200); assert.strictEqual(bit(3000, 0, 3), false); assert.strictEqual(bit(3000, 2, 3), false);
    // 3) travas: banco desligado / seletora manual / sem ComOk / Setup em andamento / chave desabilitada no principal / contator colado => recusa; principal NAO e comandado
    const recusa = async (preparo, desfaz, i, rotulo) => {
      preparo(); const antes = p56.escritasPrincipalCb.filter(e => e.v).length;
      const x = await chave('bc56', i, true); assert.strictEqual(x.status, 504, rotulo + ': ' + JSON.stringify(x.j));
      assert.strictEqual(bit(3000, 0, i), false, rotulo + ': principal nao pode ser comandado'); assert.strictEqual(p56.escritasPrincipalCb.filter(e => e.v).length, antes, rotulo);
      assert.ok(await esperaAte(() => bit(3950, 0, i) === false, 2000), rotulo + ': o pedido do totem tem que cair'); desfaz();
    };
    await recusa(() => h.plc.escrever('DB3000,X460.0', false), () => h.plc.escrever('DB3000,X460.0', true), 4, 'banco desligado');
    await recusa(() => h.plc.escrever('DB3000,X462.0', false), () => h.plc.escrever('DB3000,X462.0', true), 4, 'seletora manual');
    await recusa(() => h.plc.escrever('DB3000,X462.1', false), () => h.plc.escrever('DB3000,X462.1', true), 4, 'sem comunicacao ET200');
    await recusa(() => h.plc.escrever('DB3000,INT456', 2), () => h.plc.escrever('DB3000,INT456', 0), 4, 'Setup em andamento');
    await recusa(() => h.plc.escrever('DB3000,X4.4', false), () => h.plc.escrever('DB3000,X4.4', true), 5, 'chave desabilitada no principal');
    await recusa(() => h.plc.escrever('DB3000,X468.5', true), () => h.plc.escrever('DB3000,X468.5', false), 6, 'contator colado');
    // 4) o principal derruba o comando (banco desligado/vigia): o pedido do totem cai e NAO religa sozinho
    r = await chave('bc56', 7, true); assert.strictEqual(r.status, 200);
    h.plc.escrever('DB3000,X460.0', false);                                                      // banco desligado (vigia/FB101): trava invalida, sem reescrita
    assert.ok(await esperaAte(() => bit(3950, 0, 7) === false && bit(3950, 2, 7) === false, 3000), 'o totem tem que refletir a queda'); h.plc.escrever('DB3000,X460.0', true);
    await new Promise(res => setTimeout(res, 500)); assert.strictEqual(bit(3000, 0, 7), false, 'nao pode religar sozinho');
    // 5) BC400 usa DB3960 -> DB3100, e nunca o DB3000
    const escritasDb3000 = p56.escritasPrincipalCb.length;
    r = await chave('bc400', 13, true); assert.strictEqual(r.status, 200); assert.strictEqual(bit(3100, 0, 13), true); assert.strictEqual(bit(3000, 0, 13), false);
    assert.strictEqual(p56.escritasPrincipalCb.length, escritasDb3000, 'o BC400 nao pode escrever no DB3000');
    r = await chave('bc400', 13, false); assert.strictEqual(r.status, 200); assert.strictEqual(bit(3100, 0, 13), false);
    // 6) o fluxo do totem nunca escreve fora dos DBs do totem
    assert.deepStrictEqual(h.plc.trace.filter(t => !/^DB(3950|3960),/.test(t.addr)), [], 'o Node-RED do totem escreveu fora dos DBs do totem');
  } finally { p56.para(); p400.para(); await h.para(); }
}, { timeout: 120000 });

test('v0.6 (REGIONs e comentarios): a LOGICA do fb950 e do fb951 v0.6 e identica a das versoes anteriores (v0.7 mudou de proposito); ASCII puro; cada REGION tem 5+ linhas de comentario', () => {
  const norm = p => { let t = fs.readFileSync(p, 'utf8'); t = t.slice(t.indexOf('FUNCTION_BLOCK')); return t.split('\n').filter(l => !/^\s*(TITLE|AUTHOR|VERSION)\b|^\s*(END_)?REGION\b/.test(l)).join('\n').replace(/\/\/.*/g, '').replace(/\s+/g, ' ').trim(); };
  const pares = [['totem_1500_v0.4/fb950_totemEco_v0.4.scl', 'totem_1500_v0.6/fb950_totemEco_v0.6.scl'], ['totem_1500_v0.5/fb951_totemPonte_v0.5.scl', 'totem_1500_v0.6/fb951_totemPonte_v0.6.scl']];
  for (const [a, b] of pares) {
    assert.strictEqual(norm(path.join(R, 'plc/bt2', b)), norm(path.join(R, 'plc/bt2', a)), b + ': a logica mudou');
    const t = fs.readFileSync(path.join(R, 'plc/bt2', b), 'utf8');
    assert.ok(!/[^\x00-\x7f]/.test(t), b + ': caractere fora do ASCII'); assert.ok(!t.includes('/*'), b + ': /* */ nao e SCL');
    assert.match(t, /TITLE = fb95[01]_\w+ v0\.6 \(FB95[01]\)\n\{ S7_Optimized_Access := 'FALSE' \}\nAUTHOR : 'Reginaldo Lobo'\nVERSION : 0\.6/);
    const regs = [...t.matchAll(/REGION "([^"]+)"\n((?:\s*\/\/.*\n)+)/g)]; assert.ok(regs.length >= 2, b + ': REGIONs');
    for (const m of regs) assert.ok(m[2].trim().split('\n').length >= 5, b + ' / ' + m[1] + ': comentario de secao com menos de 5 linhas');
    assert.strictEqual((t.match(/REGION "/g) || []).length, (t.match(/END_REGION/g) || []).length);
  }
});

test('v0.7 reescrita: FB100/FB101 zeram o cb principal 1x -> a ponte reescreve apos 500 ms e o POST da 200; 3 perdas -> esgota 2 reescritas e o POST da 504', async () => {
  const h = await sobe({ fluxosCaminho: [FLUXO], env: ENV_TESTE });
  const prepara = main => { for (const b of ['X460.0', 'X462.0', 'X462.1']) h.plc.escrever('DB' + main + ',' + b, true); for (let i = 0; i < 13; i++) h.plc.escrever('DB' + main + ',X' + (4 + (i >> 3)) + '.' + (i & 7), true); };
  prepara(3000); prepara(3100);
  const p56 = emulaPonte(h.plc, 3950, 3000, { perdeEscritas: 1 }), p400 = emulaPonte(h.plc, 3960, 3100, { perdeEscritas: 3 });
  const bit = (db, base, i) => h.plc.ler('DB' + db + ',X' + (base + ((i - 1) >> 3)) + '.' + ((i - 1) & 7));
  try {
    assert.ok(await esperaAte(async () => (await get(h, '/api/totem/bc56')).status === 200 && (await get(h, '/api/totem/bc400')).status === 200, 15000));
    const t0 = Date.now(); let r = await post(h, '/api/totem/bc56/chave', { indice: 3, ligar: true });
    assert.strictEqual(r.status, 200, JSON.stringify(r.j)); assert.ok(Date.now() - t0 >= 450, 'esperou ~500 ms antes de reescrever');
    assert.deepStrictEqual(p56.escritasPrincipalCb.filter(e => e.i === 3).map(e => e.v), [true, true], '1 escrita + 1 reescrita');
    assert.strictEqual(bit(3000, 0, 3), true); assert.strictEqual(bit(3950, 2, 3), true);
    r = await post(h, '/api/totem/bc400/chave', { indice: 2, ligar: true });                            // perde as 3 primeiras escritas: 1 + 2 reescritas, todas perdidas
    assert.strictEqual(r.status, 504, JSON.stringify(r.j)); assert.match(r.j.erro, /nao manteve o comando/);
    assert.strictEqual(p400.escritasPrincipalCb.filter(e => e.i === 2 && e.v).length, 3, 'no maximo 1 + 2 reescritas');
    assert.strictEqual(bit(3100, 0, 2), false); assert.strictEqual(bit(3960, 0, 2), false, 'o pedido do totem cai depois de esgotar');
    assert.deepStrictEqual(h.plc.trace.filter(t => !/^DB(3950|3960),/.test(t.addr)), [], 'o Node-RED do totem escreveu fora dos DBs do totem');
  } finally { p56.para(); p400.para(); await h.para(); }
}, { timeout: 90000 });

test('v0.7 (REGIONs e comentarios): fb951 v0.7 em ASCII, cabecalho no padrao, REGIONs com 5+ linhas, interface = v0.6 + 2 entradas no fim', () => {
  const t = fs.readFileSync(path.join(PLC7, 'fb951_totemPonte_v0.7.scl'), 'utf8');
  assert.ok(!/[^\x00-\x7f]/.test(t) && !t.includes('/*'));
  assert.match(t, /TITLE = fb951_totemPonte v0\.7 \(FB951\)\n\{ S7_Optimized_Access := 'FALSE' \}\nAUTHOR : 'Reginaldo Lobo'\nVERSION : 0\.7/);
  for (const m of t.matchAll(/REGION "([^"]+)"\n((?:\s*\/\/.*\n)+)/g)) assert.ok(m[2].trim().split('\n').length >= 5, m[1]);
  const iface = p => fs.readFileSync(p, 'utf8').replace(/\/\/.*/g, '').match(/VAR_INPUT[\s\S]*?END_VAR/)[0].replace(/\s+/g, ' ');
  assert.ok(iface(path.join(PLC7, 'fb951_totemPonte_v0.7.scl')).startsWith(iface(path.join(PLC6, 'fb951_totemPonte_v0.6.scl')).replace(' END_VAR', '')), 'as 5 entradas antigas continuam na mesma ordem');
});
