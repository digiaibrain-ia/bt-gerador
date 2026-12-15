/* 01_config.js — carrega totem.config.json (bancos, etapas, parametros). Sem IP; o endereco do PC BT2 so existe no servidor (totem.env). */
'use strict';
const $ = id => document.getElementById(id);
window.TOTEM = { cfg: null };
window.TOTEM.carrega = async function () {
  const r = await fetch('totem.config.json', { cache: 'no-store' });
  if (!r.ok) throw new Error('totem.config.json: HTTP ' + r.status);
  window.TOTEM.cfg = await r.json();
  return window.TOTEM.cfg;
};
/* guarda local com try/catch: o navegador pode bloquear o armazenamento */
window.TOTEM.salva = (k, v) => { try { localStorage.setItem('totem.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue sem lembrar */ } };
window.TOTEM.le = (k, pad) => { try { const v = localStorage.getItem('totem.' + k); return v == null ? pad : JSON.parse(v); } catch (e) { return pad; } };
