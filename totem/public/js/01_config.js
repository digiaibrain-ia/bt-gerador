/* 01_config.js — carrega totem.config.json (bancos, etapas, parametros). Sem IP; o endereco do PC BT2 so existe no servidor (totem.env). */
'use strict';
const $ = id => document.getElementById(id);
window.TOTEM = { cfg: null };
window.TOTEM.semServidor = false;
/* config = totem.config.json + um JSON por banco (cfg.bancos = lista de arquivos em bancos/bcXX.json; cada um traz kW das chaves e o DB do PLC) */
window.TOTEM.carrega = async function () {
  try {
    const r = await fetch('totem.config.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('totem.config.json: HTTP ' + r.status);
    const cfg = await r.json();
    cfg.bancos = await Promise.all(cfg.bancos.map(async f => {
      const rb = await fetch(f, { cache: 'no-store' });
      if (!rb.ok) throw new Error(f + ': HTTP ' + rb.status);
      return rb.json();
    }));
    window.TOTEM.cfg = cfg;
  } catch (e) {
    // pagina aberta direto do arquivo (file://): o navegador bloqueia o fetch. Usa a copia embutida so para PRE-VISUALIZAR a tela.
    if (!window.TOTEM_CFG_EMBUTIDA) throw e;
    window.TOTEM.cfg = window.TOTEM_CFG_EMBUTIDA; window.TOTEM.semServidor = true;
  }
  return window.TOTEM.cfg;
};
/* guarda local com try/catch: o navegador pode bloquear o armazenamento */
window.TOTEM.salva = (k, v) => { try { localStorage.setItem('totem.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue sem lembrar */ } };
window.TOTEM.le = (k, pad) => { try { const v = localStorage.getItem('totem.' + k); return v == null ? pad : JSON.parse(v); } catch (e) { return pad; } };
