/* "Gemeo" em JavaScript do fb951_totemPonte (mesma logica do .scl) + uma emulacao simples do que o FB101 faz no banco principal (banco desligado zera o CB;
   o retorno SB segue o CB depois de `atraso` ms). Roda no PLC SIMULADO em memoria. NAO prova o bloco SCL (nao compilado no TIA).
   Layout: totem cb X0.0 / sb X2.0 / hab X4.0 · principal cb X0.0 / sb X2.0 / hab X4.0 / chaveSel INT456 / cbBanco X460.0 / seletora X462.0 / comOk X462.1 / colado X468.0 */
'use strict';
function emulaPonte(plc, dbTotem, dbMain, { n = 13, atraso = 300, passo = 40, reescritaMs = 500, maxReescritas = 2, perdeEscritas = 0 } = {}) {
  const bit = (db, base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  const T = (base, i) => bit(dbTotem, base, i), M = (base, i) => bit(dbMain, base, i);
  const cbAnt = Array(17).fill(false), t = Array(17).fill(0), escritasPrincipalCb = [], desde = Array(17).fill(0), nR = Array(17).fill(0), perdas = Array(17).fill(0);   // perdeEscritas: simula o FB100/FB101 zerando as N primeiras escritas de cada chave (BK-S7-01)
  for (let i = 1; i <= 16; i++) { plc.escrever(T(4, i), i <= n); plc.escrever(T(0, i), false); plc.escrever(T(2, i), false); }   // 1a varredura (nao toca no principal)
  const escMain = (i, v) => { escritasPrincipalCb.push({ i, v }); if (v && perdas[i] < perdeEscritas) { perdas[i]++; plc.escrever(M(0, i), false); return; } plc.escrever(M(0, i), v); };
  const id = setInterval(() => {
    // ---- fb951_totemPonte
    const libera = plc.ler('DB' + dbMain + ',X460.0') && plc.ler('DB' + dbMain + ',X462.0') && plc.ler('DB' + dbMain + ',X462.1') && plc.ler('DB' + dbMain + ',INT456') === 0;
    for (let i = 1; i <= 16; i++) {
      if (i > n || !plc.ler(T(4, i))) plc.escrever(T(0, i), false);
      const ped = plc.ler(T(0, i)), derr = ped && cbAnt[i] && !plc.ler(M(0, i));
      if (derr) { if (!desde[i]) desde[i] = Date.now(); } else desde[i] = 0;
      const ok = libera && plc.ler(M(4, i)) && !plc.ler(M(468, i));
      if (ped && !cbAnt[i]) { if (ok) { escMain(i, true); nR[i] = 0; } else plc.escrever(T(0, i), false); }
      else if (!ped && cbAnt[i]) { escMain(i, false); nR[i] = 0; }
      else if (derr) {                                                  // v0.7: principal derrubou -> reescreve (ate maxReescritas, a cada reescritaMs) ou o pedido cai
        if (ok && nR[i] < maxReescritas) { if (Date.now() - desde[i] >= reescritaMs) { escMain(i, true); nR[i]++; desde[i] = 0; } }
        else plc.escrever(T(0, i), false);
      }
      cbAnt[i] = plc.ler(T(0, i));
      plc.escrever(T(2, i), plc.ler(M(2, i)));                       // retorno REAL do principal -> totem
    }
    // ---- principal (o que o FB101/ET200 fazem): banco desligado zera o CB; SB segue o CB
    const banco = plc.ler('DB' + dbMain + ',X460.0');
    for (let i = 1; i <= 16; i++) {
      if (!banco && plc.ler(M(0, i))) plc.escrever(M(0, i), false);
      const cmd = plc.ler(M(0, i)) && banco; let on = false;
      if (cmd) { if (!t[i]) t[i] = Date.now(); on = Date.now() - t[i] >= atraso; } else t[i] = 0;
      if (plc.ler(M(2, i)) !== on) plc.escrever(M(2, i), on);
    }
  }, passo);
  return { para: () => clearInterval(id), escritasPrincipalCb };
}
module.exports = { emulaPonte };
