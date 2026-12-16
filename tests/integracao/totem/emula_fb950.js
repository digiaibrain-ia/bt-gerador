/* Emula no PLC SIMULADO (memoria) o que o bloco fb950/fb951_totemEco faz no PLC real: copia o COMANDO (cb.ligar, cbBanco.ligar) para o RETORNO (sb.ligada)
   depois de `atraso` ms, eco da habilitacao, seletora Auto e comunicacao OK. Mesmo layout dos DBs 3950 (BC56) e 3960 (BC400).
   So para teste: NAO prova o bloco SCL (que nao foi compilado no TIA). */
'use strict';
function emulaFb(plc, db, { n = 13, atraso = 300, passo = 40 } = {}) {
  const bit = (base, i) => 'DB' + db + ',X' + (base + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8);
  const t = Array(17).fill(0);
  for (let i = 1; i <= 16; i++) { plc.escrever(bit(4, i), i <= n); plc.escrever(bit(6, i), i <= n); }   // 1a varredura: habilita as chaves reais
  plc.escrever('DB' + db + ',X460.0', false);
  const id = setInterval(() => {
    const banco = plc.ler('DB' + db + ',X460.0');
    for (let i = 1; i <= 16; i++) {
      const cmd = plc.ler(bit(0, i)) && banco && i <= n;
      let on = false;
      if (cmd) { if (!t[i]) t[i] = Date.now(); on = Date.now() - t[i] >= atraso; } else t[i] = 0;
      if (plc.ler(bit(2, i)) !== on) plc.escrever(bit(2, i), on);
      plc.escrever(bit(464, i), plc.ler(bit(4, i))); plc.escrever(bit(466, i), false); plc.escrever(bit(468, i), false);
    }
    plc.escrever('DB' + db + ',X462.0', true); plc.escrever('DB' + db + ',X462.1', true); plc.escrever('DB' + db + ',X470.0', true);
  }, passo);
  return { para: () => clearInterval(id) };
}
module.exports = { emulaFb };
