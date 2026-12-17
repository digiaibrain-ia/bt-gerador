/* Emula no PLC SIMULADO (memoria) o que o fb950_totemEco faz no PLC real (mesma logica do .scl): 1a varredura habilita as chaves reais e zera CB/SB;
   a cada ciclo: chave desabilitada ou de reserva (> n) tem o CB zerado; SB = CB depois de `atraso` ms (desligar e imediato).
   So para teste: NAO prova o bloco SCL (nao compilado no TIA). Layout dos DBs: cb X0.0 · sb X2.0 · habilitada X4.0. */
'use strict';
function emulaFb(plc, db, { n = 13, atraso = 300, passo = 40 } = {}) {
  const bit = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  const CB = 0, SB = 2, HAB = 4, t = Array(17).fill(0);
  for (let i = 1; i <= 16; i++) { plc.escrever(bit(HAB, i), i <= n); plc.escrever(bit(CB, i), false); plc.escrever(bit(SB, i), false); }
  const id = setInterval(() => {
    for (let i = 1; i <= 16; i++) {
      if (!plc.ler(bit(HAB, i)) || i > n) { if (plc.ler(bit(CB, i))) plc.escrever(bit(CB, i), false); }
      const cmd = plc.ler(bit(CB, i)); let on = false;
      if (cmd) { if (!t[i]) t[i] = Date.now(); on = Date.now() - t[i] >= atraso; } else t[i] = 0;
      if (plc.ler(bit(SB, i)) !== on) plc.escrever(bit(SB, i), on);
    }
  }, passo);
  return { para: () => clearInterval(id) };
}
module.exports = { emulaFb };
