'use strict';
/* tests/fb/patamar_plc_v0.4.js — MODELO em JavaScript do fb108_patamarPlc v0.4 (plc/bt2/patamar_plc_v0.4). v0.4 (10/12/2026): (1) kW em INTEIROS (milesimos de kW) nas somas e limites; (2) grupo, espacoMs, confMs e histMs sao FIXOS (3, 1000, 3000, 2000): o valor escrito no pedido e ignorado e o FB devolve o valor fixo. Base: patamar_plc.js (v0.3). 02/12/2026
   Espelha o SCL passo a passo (mesmas variaveis e ordem). Serve para PROVAR as regras antes do PLC; NAO prova o SCL compilado. Mantenha igual ao SCL.
   Tempo: cada chamada de passo(dt, E, If) avanca dt ms (ciclo do OB1). As mascaras (selecao/plano/aplicada/...) sao inteiros: bit (i-1) = chave i. */
const bit = i => 1 << (i - 1), tem = (m, i) => (m & bit(i)) !== 0;
const mascara = (arr, n) => { let m = 0; for (let i = 1; i <= n; i++) if (arr[i]) m |= bit(i); return m; };
const EST = { OCIOSO: 0, EXECUTANDO: 1, AGUARDA_APLICAR: 2, BLOQUEADO: 3, FALHA: 4, DESATIVADO: 5 };
const MOT = { NENHUM: 0, INTERTRAVAMENTO: 1, SEM_RETORNO: 2, PASSO_EXCEDE: 3, TOTAL_EXCEDE: 4, HISTERESE: 5 };
const PAR = Object.freeze({ grupo: 3, espacoMs: 1000, confMs: 3000, histMs: 2000 });   // v0.4: parametros fixos (constantes do FB)
const milli = kw => Math.round(kw * 1000);   // kW -> milesimos de kW (inteiro): a soma nao acumula erro de ponto flutuante
function novaIf() {
  return { ativo: false, modo: 0, selecao: 0, selId: 0, aplicarId: 0, rearmaId: 0, grupo: 3, espacoMs: 1000, confMs: 3000, histMs: 2000, kwPassoMax: 0, kwTotalMax: 0,
    respAplicarId: 0, estado: EST.DESATIVADO, motivo: 0, passo: 0, planoMask: 0, aplicadaMask: 0, confirmadaMask: 0, pendenteMask: 0, bloqueadaMask: 0, falhaMask: 0, kwPlano: 0, kwAplicado: 0, kwDiferenca: 0, vida: 0 };
}
function novoFb() {
  const s = { fase: 0, grpMask: 0, tConf: 0, tEsp: 0, passoN: 0, hist: Array(17).fill(1e9), aplicarAnt: 0, rearmaAnt: 0, selIdAnt: 0, modoAnt: -1, aplicando: false, adota: false, falha: false, falhaMask: 0 };
  s.passo = (dt, E, If) => {   // E = { n, cb[], sb[], hab[], nominal[], lig, sel, com }  — o FB ESCREVE em E.cb
    If.vida = (If.vida + 1) & 0xFFFF;
    If.grupo = PAR.grupo; If.espacoMs = PAR.espacoMs; If.confMs = PAR.confMs; If.histMs = PAR.histMs;   // v0.4: valor escrito no pedido e ignorado; devolve o fixo
    const n = E.n, valido = (1 << n) - 1;
    const cbM0 = mascara(E.cb, n), sbM = mascara(E.sb, n), habM = mascara(E.hab, n) & valido;
    If.confirmadaMask = sbM & cbM0; If.aplicadaMask = cbM0;
    if (!If.ativo) { If.estado = EST.DESATIVADO; If.motivo = 0; If.planoMask = 0; If.pendenteMask = 0; If.bloqueadaMask = 0; return; }   // compatibilidade: ativo=FALSE nao escreve nada
    if (If.modo === 1 && s.modoAnt === 0) s.adota = true;          // Manual -> Auto: parte do que esta ligado agora
    if (If.selId !== s.selIdAnt) { s.adota = false; s.selIdAnt = If.selId; }   // nova selecao do HTML vale de novo
    s.modoAnt = If.modo;
    if (If.rearmaId !== s.rearmaAnt) { s.rearmaAnt = If.rearmaId; s.falha = false; s.falhaMask = 0; }
    if (If.aplicarId !== s.aplicarAnt) { s.aplicarAnt = If.aplicarId; s.aplicando = true; If.respAplicarId = If.aplicarId; s.falha = false; s.falhaMask = 0; }
    const selecao = s.adota ? (cbM0 & habM) : (If.selecao & valido);
    const desej = selecao & habM, bloq = selecao & ~habM & valido;
    const autoriza = If.modo === 1 || s.aplicando;
    for (let i = 1; i <= n; i++) s.hist[i] = E.cb[i] ? 0 : Math.min(1e9, s.hist[i] + dt);   // tempo que a chave esta aberta
    // ABRIR: desabilitada SEMPRE (seguranca); nao selecionada so quando autorizado
    let abrir = cbM0 & ~habM; if (autoriza) abrir |= cbM0 & ~desej;
    for (let i = 1; i <= n; i++) if (tem(abrir, i)) { E.cb[i] = false; s.hist[i] = 0; }
    if (tem(abrir, 1) || abrir) s.grpMask &= ~abrir;               // chave retirada sai do grupo em curso
    let cbM = mascara(E.cb, n);
    const intertrav = !(E.lig && E.sel && E.com);
    let motivo = MOT.NENHUM;
    if (s.fase === 1) {                                            // aguardando retorno (sb) do grupo
      s.tConf += dt;
      if ((s.grpMask & ~sbM) === 0) { s.fase = 2; s.tEsp = 0; }
      else if (s.tConf >= PAR.confMs) { s.falha = true; s.falhaMask = s.grpMask & ~sbM; s.fase = 0; }
    } else if (s.fase === 2) { s.tEsp += dt; if (s.tEsp >= PAR.espacoMs) s.fase = 0; }
    if (s.fase === 0 && autoriza && !s.falha) {
      if (intertrav) motivo = MOT.INTERTRAVAMENTO;
      else {
        let entrar = desej & ~cbM, espera = 0;
        for (let i = 1; i <= n; i++) if (tem(entrar, i) && s.hist[i] < PAR.histMs) { entrar &= ~bit(i); espera |= bit(i); }
        if (entrar) {
          let kw = 0, cnt = 0, kwAp = 0, grp = 0; for (let i = 1; i <= n; i++) if (E.cb[i]) kwAp += milli(E.nominal[i]);
          const passoMaxM = milli(If.kwPassoMax), totalMaxM = milli(If.kwTotalMax);
          for (let i = 1; i <= n; i++) {
            if (!tem(entrar, i)) continue;
            if (cnt >= PAR.grupo) break;
            if (passoMaxM > 0 && kw + milli(E.nominal[i]) > passoMaxM) { if (cnt === 0) motivo = MOT.PASSO_EXCEDE; break; }
            if (totalMaxM > 0 && kwAp + kw + milli(E.nominal[i]) > totalMaxM) { if (cnt === 0) motivo = MOT.TOTAL_EXCEDE; break; }
            grp |= bit(i); kw += milli(E.nominal[i]); cnt++;
          }
          if (grp) { for (let i = 1; i <= n; i++) if (tem(grp, i)) E.cb[i] = true; s.grpMask = grp; s.fase = 1; s.tConf = 0; s.passoN++; cbM = mascara(E.cb, n); }
        } else if (espera) motivo = MOT.HISTERESE;
      }
    }
    if (s.falha) motivo = MOT.SEM_RETORNO;
    cbM = mascara(E.cb, n);
    if (s.aplicando && s.fase === 0 && !s.falha && (desej & ~cbM) === 0 && (cbM & ~desej) === 0) s.aplicando = false;   // aplicar concluido
    const dif = (desej ^ cbM);
    let kwPl = 0, kwAp = 0; for (let i = 1; i <= n; i++) { if (tem(desej, i)) kwPl += milli(E.nominal[i]); if (E.cb[i]) kwAp += milli(E.nominal[i]); }
    If.planoMask = desej; If.bloqueadaMask = bloq; If.aplicadaMask = cbM; If.confirmadaMask = sbM & cbM; If.pendenteMask = dif & valido; If.falhaMask = s.falhaMask; If.passo = s.passoN; If.motivo = motivo;
    If.kwPlano = kwPl / 1000; If.kwAplicado = kwAp / 1000; If.kwDiferenca = (kwPl - kwAp) / 1000;
    if (s.falha) If.estado = EST.FALHA;
    else if (dif && intertrav && autoriza) If.estado = EST.BLOQUEADO;
    else if (s.fase !== 0 || (dif && autoriza)) If.estado = EST.EXECUTANDO;
    else if (dif && If.modo === 0) If.estado = EST.AGUARDA_APLICAR;
    else If.estado = EST.OCIOSO;
  };
  return s;
}
// ET200 simulado: o retorno (sb) acompanha o comando (cb) depois de `atrasoMs`; `semRetorno` = chaves que nao respondem
function novoEt200(atrasoMs = 200) {
  const e = { t: Array(17).fill(0), semRetorno: new Set(), atrasoMs };
  e.passo = (dt, E) => { for (let i = 1; i <= E.n; i++) { if (E.cb[i] === E.sb[i]) { e.t[i] = 0; continue; } e.t[i] += dt; if (e.t[i] >= e.atrasoMs && !(e.semRetorno.has(i) && E.cb[i])) E.sb[i] = E.cb[i]; } };
  return e;
}
const novoBanco = (n = 13, kw = 5) => ({ n, cb: Array(17).fill(false), sb: Array(17).fill(false), hab: Array(17).fill(false).map((_, i) => i >= 1 && i <= n), nominal: Array(17).fill(kw), lig: true, sel: true, com: true });
module.exports = { PAR, milli, novoFb, novaIf, novoEt200, novoBanco, mascara, bit, tem, EST, MOT };
