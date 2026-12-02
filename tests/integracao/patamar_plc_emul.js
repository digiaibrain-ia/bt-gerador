'use strict';
// EMULADOR do fb106_patamarPlc para o PLC SIMULADO do harness: roda o MODELO JavaScript (tests/fb/patamar_plc.js) contra a memoria do PlcSimulado,
// lendo o DB de interface (DB3008/DB3108) e o DB do banco (cb/sb/hab) e escrevendo de volta cb e a resposta. Inclui um ET200 simulado (sb segue cb).
// NAO prova o SCL; prova o fluxo e o HTML contra o comportamento DECIDIDO do bloco.
const { novoFb, novaIf, novoEt200, novoBanco } = require('../fb/patamar_plc.js');
const { enderecos } = require('./ajudas.js');
const DB_IF = { '56': 3008, '400': 3108 };
const CAMPOS = [['ativo', 'X0.0'], ['modo', 'INT2'], ['selecao', 'WORD4'], ['selId', 'WORD6'], ['aplicarId', 'WORD8'], ['rearmaId', 'WORD10'], ['grupo', 'INT12'], ['espacoMs', 'DINT14'], ['confMs', 'DINT18'], ['histMs', 'DINT22'],
  ['kwPassoMax', 'REAL26'], ['kwTotalMax', 'REAL30'], ['respAplicarId', 'WORD34'], ['estado', 'INT36'], ['motivo', 'INT38'], ['passo', 'INT40'], ['planoMask', 'WORD42'], ['aplicadaMask', 'WORD44'], ['confirmadaMask', 'WORD46'],
  ['pendenteMask', 'WORD48'], ['bloqueadaMask', 'WORD50'], ['falhaMask', 'WORD52'], ['kwPlano', 'REAL54'], ['kwAplicado', 'REAL58'], ['kwDiferenca', 'REAL62'], ['vida', 'WORD66']];
const ENTRADAS = ['ativo', 'modo', 'selecao', 'selId', 'aplicarId', 'rearmaId', 'grupo', 'espacoMs', 'confMs', 'histMs', 'kwPassoMax', 'kwTotalMax'];
function emulaPatamar(plc, banco, { cicloMs = 10, et200Ms = 150, n = 13, kw = 5 } = {}) {
  const db = DB_IF[banco], e = enderecos(banco), ad = c => 'DB' + db + ',' + CAMPOS.find(x => x[0] === c)[1];
  const fb = novoFb(), et = novoEt200(et200Ms), E = novoBanco(n, kw), If = novaIf();
  // valores iniciais do DB (como no .db do PLC)
  plc.escrever(ad('grupo'), 3); plc.escrever(ad('espacoMs'), 1000); plc.escrever(ad('confMs'), 3000); plc.escrever(ad('histMs'), 2000);
  const tick = () => {
    for (const c of ENTRADAS) If[c] = plc.ler(ad(c));
    for (let i = 1; i <= n; i++) { E.cb[i] = plc.ler(e.cb(i)); E.sb[i] = plc.ler(e.sb(i)); E.hab[i] = plc.ler(e.hab(i)); }
    E.lig = plc.ler(e.cbBanco); E.sel = plc.ler(e.seletora); E.com = plc.ler(e.comOk);
    const antes = E.cb.slice(); fb.passo(cicloMs, E, If); et.passo(cicloMs, E);
    for (let i = 1; i <= n; i++) { if (E.cb[i] !== antes[i]) plc.escrever(e.cb(i), E.cb[i]); if (plc.ler(e.sb(i)) !== E.sb[i]) plc.escrever(e.sb(i), E.sb[i]); }
    for (const [c] of CAMPOS) if (!ENTRADAS.includes(c)) plc.escrever(ad(c), If[c]);
  };
  const h = setInterval(tick, cicloMs);
  return { fb, et, If, E, para: () => clearInterval(h), ad };
}
module.exports = { emulaPatamar, DB_IF, CAMPOS };
