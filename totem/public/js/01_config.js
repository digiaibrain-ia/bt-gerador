/* 01_config.js — carrega totem.config.json (bancos, etapas, parametros). Sem IP; o endereco do PC BT2 so existe no servidor (totem.env). */
'use strict';
const $ = id => document.getElementById(id);
window.TOTEM = { cfg: null };
window.TOTEM.semServidor = false;
window.TOTEM.carrega = async function () {
  try {
    const r = await fetch('totem.config.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('totem.config.json: HTTP ' + r.status);
    window.TOTEM.cfg = await r.json();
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
