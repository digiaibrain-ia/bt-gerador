/* =====================================================================================================================
   42_patamar_plc.js — PATAMAR CONDUZIDO PELO PLC (fase 2) · medidor 1.10.241 · 02/12/2026
   PARA QUE SERVE (leigo): com o Patamar dentro do PLC este painel PEDE e MOSTRA. Você escolhe as chaves; o PLC liga em grupos (com tempo entre eles), confere o retorno do ET200 e devolve o resultado.
   Manual = só executa quando você clica Aplicar. Auto = executa sozinho. Desabilitar uma chave a abre na hora. Nunca comanda chave por fora: só envia o PEDIDO (poucas palavras) à API do Node-RED.
   COMO (técnico): GET /api/patamar/{banco} a cada 1 s (cache de 200 ms do fluxo patamar-plc-api); POST .../pedido {ativo, modo, selecao[], grupo, espacoMs, kwPassoMax, kwTotalMax}, .../aplicar, .../rearma.
   O fluxo confirma pela leitura de volta (e reescreve se preciso) e responde 200/504; com o Patamar ativo o fluxo de chaves recusa LIGAR por fora (409 PATAMAR_NO_PLC).
   SEGURANÇA: só em DEMO + PLC ou real; "PLC conduz o Patamar" só habilita depois de marcar "carga DESACOPLADA"; padrão no PLC = desativado (nada muda ate alguem ativar). Estado e erros aparecem na linha de mensagem e no log (DEV.OBS, card bco.PLC).
   NÃO FAZ: não calcula rodízio/plano (isso continua no Patamar Guiado/FB mãe); não grava nada fora da API do Patamar; não guarda nada em disco.
   API: window.PATAMAR_PLC = { estado(), banco(), selecaoLocal(), atualiza() }
   ===================================================================================================================== */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), dlg = $('dlgPatPlc');
  if (!dlg || typeof BANCOS === 'undefined') return;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const EST = { ocioso: ['ocioso', 'ok'], executando: ['executando', 'exec'], 'aguarda-aplicar': ['aguarda Aplicar', 'aguarda'], bloqueado: ['bloqueado', 'er'], falha: ['FALHA', 'er'], desativado: ['desativado', 'off'] };
  const MOT = { intertravamento: 'banco desligado, seletora fora de Auto ou sem comunicação', 'sem-retorno': 'o ET200 não confirmou o grupo', 'passo-excede-limite': 'uma chave excede o limite de kW do passo', 'total-excede-limite': 'excede o limite de kW total', 'aguardando-histerese': 'aguardando o tempo mínimo da chave aberta' };
  let banco = '56', live = null, selLocal = new Set(), editando = false, timer = null, vidaAnt = null, vidaT = 0, msgFixa = false, ocupado = false;   // ocupado: um pedido em andamento (o fluxo atende um por vez): os botoes ficam desabilitados ate a resposta

  if (!$('ppCss')) {
    const st = document.createElement('style'); st.id = 'ppCss';
    st.textContent = `#dlgPatPlc .pprow{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:4px 0}#dlgPatPlc .ppl{font-size:11px;font-weight:700;color:var(--mut,#5b6877);min-width:46px;text-transform:uppercase;letter-spacing:.3px}
#dlgPatPlc .ppg{display:flex;gap:6px}#dlgPatPlc .ppck{display:inline-flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;border:1px solid var(--line,#b9c4d0);border-radius:14px;padding:1px 10px;background:var(--card,#fff)}
#dlgPatPlc .ppck:has(input:checked){border-color:#1a4a78;background:rgba(26,74,120,.12);font-weight:600}#dlgPatPlc .ppck:has(input:disabled){opacity:.55;cursor:not-allowed}
#dlgPatPlc .tcav{border:1px solid #b42318;border-radius:6px;padding:2px 8px;margin:0 0 5px;font-size:12px;background:rgba(180,35,24,.08)}#dlgPatPlc .tcest{margin-left:8px;font-size:11px;font-weight:600;border:1px solid rgba(255,255,255,.7);border-radius:10px;padding:0 8px}
#dlgPatPlc .ppchv{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0 4px}#dlgPatPlc .ppk{width:42px;height:38px;border:2px solid var(--line,#b9c4d0);border-radius:7px;font:600 12px/1.05 system-ui,sans-serif;text-align:center;background:var(--card,#fff);color:var(--mut,#5b6877);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0}
#dlgPatPlc .ppk small{font-size:9px;font-weight:400;opacity:.8}#dlgPatPlc .ppk.plano{border-style:dashed;border-color:#1a4a78}#dlgPatPlc .ppk.cb{border-style:solid;border-color:#b7791f;background:rgba(183,121,31,.22)}
#dlgPatPlc .ppk.sb{border-style:solid;border-color:#1a7f37;background:rgba(26,127,55,.28);color:#145c28}#dlgPatPlc .ppk.falha{border-style:solid;border-color:#b42318;background:rgba(180,35,24,.25);color:#b42318}
#dlgPatPlc .ppk.bloq{border-color:#8a8f98;background:repeating-linear-gradient(135deg,transparent 0 5px,rgba(120,120,120,.25) 5px 7px);text-decoration:line-through;cursor:not-allowed}
#dlgPatPlc .ppk.sel{box-shadow:0 0 0 3px rgba(26,98,200,.55)}#dlgPatPlc .ppk:focus-visible{outline:2px solid #1a4a78;outline-offset:2px}
#dlgPatPlc .ppleg{font-size:11px;color:var(--mut,#5b6877);margin:2px 0 6px}#dlgPatPlc .ppn{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:6px 0}#dlgPatPlc .ppn input[type=number]{width:84px}
#dlgPatPlc .ppkw{font-size:12px;font-variant-numeric:tabular-nums}#dlgPatPlc .ppmsg{min-height:18px;font-size:12px;margin:4px 0}#dlgPatPlc .ppmsg.er{color:#b42318}#dlgPatPlc .ppmut{font-size:11px;color:var(--mut,#5b6877)}
#dlgPatPlc .ppvida{font-size:14px;color:#8a8f98}#dlgPatPlc .ppvida.vivo{color:#1a7f37;animation:ppBate 1s ease-in-out infinite}#dlgPatPlc .ppdet summary{cursor:pointer;font-size:12px}
@keyframes ppBate{0%,100%{opacity:.35}50%{opacity:1}}@media (prefers-reduced-motion:reduce){#dlgPatPlc .ppvida.vivo{animation:none}}`;
    document.head.appendChild(st);
  }

  const srvOk = () => { try { return srvChave() !== 'demoLocal'; } catch (e) { return false; } };
  const info = (t, erro) => { const m = $('ppMsg'); m.textContent = t; m.className = 'ppmsg' + (erro ? ' er' : ''); };
  async function api(metodo, suf, corpo) {
    const base = (typeof srvBase === 'function') ? srvBase() : ''; if (!base) throw new Error('informe a URL do Node-RED do PLC no botão Demo (campo Servidor)');
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), metodo === 'GET' ? 4000 : 9000);
    try {
      const r = await fetch(base + '/api/patamar/' + banco + (suf || ''), { method: metodo, cache: 'no-store', signal: ctl.signal, headers: corpo !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: corpo !== undefined ? JSON.stringify(corpo) : undefined });
      let j = null; try { j = await r.json(); } catch (e) { /* sem corpo */ }
      if (!r.ok) { const e = new Error((j && j.erro) || ('HTTP ' + r.status)); e.status = r.status; e.codigo = j && j.codigo; throw e; }
      return j;
    } catch (e) { if (e && e.name === 'AbortError') throw new Error('sem resposta do Node-RED (timeout)'); throw e; } finally { clearTimeout(t); }
  }
  const log = (acao, res, det) => { try { if (window.devObs) window.devObs.log('bco.PLC', 'api', acao, res, det); } catch (e) { /* ignorado */ } };
  const nChaves = () => { const b = BANCOS.find(x => x.id === banco); return b ? b.chaves.length : 13; };

  function montaBancos() {
    const c = $('ppBancos'); c.textContent = '';
    ['56', '400'].forEach(id => { const l = el('label', 'ppck'), r = el('input'); r.type = 'radio'; r.name = 'ppBanco'; r.value = id; r.checked = id === banco; l.appendChild(r); l.appendChild(document.createTextNode(' BC' + id)); c.appendChild(l); });
  }
  function desenha() {
    const n = nChaves(), c = $('ppChaves'); if (c.children.length !== n) { c.textContent = ''; for (let i = 1; i <= n; i++) { const b = el('button', 'ppk'); b.type = 'button'; b.dataset.k = String(i); b.appendChild(document.createTextNode(String(i))); b.appendChild(el('small', '', '')); c.appendChild(b); } }
    const L = live || {}, set = a => new Set(a || []), plano = set(L.plano), apl = set(L.aplicada), conf = set(L.confirmada), bloq = set(L.bloqueada), falha = set(L.falha);
    BANCOS.find(x => x.id === banco) && [...c.children].forEach((b, idx) => {
      const k = idx + 1, kw = (BANCOS.find(x => x.id === banco).chaves[idx] || {}).kw;
      let cls = 'ppk'; if (plano.has(k)) cls += ' plano'; if (apl.has(k)) cls += ' cb'; if (conf.has(k)) cls += ' sb'; if (falha.has(k)) cls += ' falha'; if (bloq.has(k)) cls += ' bloq'; if (editando && selLocal.has(k)) cls += ' sel';
      b.className = cls; b.querySelector('small').textContent = kw != null ? kw + ' kW' : ''; b.title = 'Chave ' + k + (bloq.has(k) ? ' (desabilitada)' : '') + (conf.has(k) ? ' — confirmada' : apl.has(k) ? ' — comandada' : plano.has(k) ? ' — no plano' : '');
    });
    const kw = L.kw || {}; $('ppKw').textContent = live ? 'plano ' + (kw.plano ?? '—') + ' kW · aplicado ' + (kw.aplicado ?? '—') + ' kW · diferença ' + (kw.diferenca ?? '—') + ' kW · passo ' + (L.passo ?? '—') : '';
    const e = $('ppEstado'), t = live ? (EST[L.estadoTxt] || [L.estadoTxt || '?']) : ['sem leitura']; e.textContent = t[0] + (L.motivoTxt ? ' · ' + (MOT[L.motivoTxt] || L.motivoTxt) : '');
    $('ppAtivo').checked = !!L.ativo; $('ppAtivo').disabled = ocupado || (!$('ppConf').checked && !L.ativo); const m = L.modo || 'manual'; dlg.querySelectorAll('input[name=ppModo]').forEach(r => { r.checked = r.value === m; });
    $('ppAplica').disabled = ocupado || !L.ativo; $('ppRearma').disabled = ocupado || !L.ativo || L.estadoTxt !== 'falha'; $('ppEnvia').disabled = ocupado || !live; $('ppParams').disabled = ocupado;
    dlg.querySelectorAll('input[name=ppModo]').forEach(r => { r.disabled = ocupado; });
    if (!msgFixa && L.estadoTxt === 'falha') info('FALHA: ' + (MOT[L.motivoTxt] || 'o PLC parou a sequência') + (L.falha && L.falha.length ? ' (chaves ' + L.falha.join(', ') + ')' : '') + '. Confira o campo e use "Rearmar falha".', true);
    const v = $('ppVida'); if (L.vida !== undefined && L.vida !== vidaAnt) { vidaAnt = L.vida; vidaT = Date.now(); } v.className = 'ppvida' + (Date.now() - vidaT < 3000 && live ? ' vivo' : '');
    $('ppLido').textContent = live && L.lidoEm ? 'lido ' + new Date(L.lidoEm).toLocaleTimeString('pt-BR') : '';
    if (!editando && live) selLocal = new Set(L.selecao || []);
  }
  async function atualiza() {
    if (!dlg.open) return; if (!srvOk()) { live = null; info('Só disponível no modo DEMO + PLC ou real.', true); desenha(); return; }
    try { live = await api('GET'); if (!msgFixa && (!live || live.estadoTxt !== 'falha')) info(''); } catch (e) { live = null; if (!msgFixa) info('Sem leitura do Patamar do PLC: ' + e.message, true); }
    desenha();
  }
  async function envia(suf, corpo, rotulo) {
    msgFixa = true; ocupado = true; desenha(); info('Enviando ' + rotulo + '…');
    try { const r = await api('POST', suf, corpo); info(rotulo + ': ok' + (r && r.reescritas ? ' (o fluxo reescreveu ' + r.reescritas + 'x)' : '') + ' · ' + (r && r.ms != null ? r.ms + ' ms' : ''), false); log('POST patamar BC' + banco + suf + ' → 200', 'ok', { corpo, reescritas: r && r.reescritas }); return r; }
    catch (e) { info(rotulo + ': ' + e.message + (e.codigo === 'PATAMAR_DESATIVADO' ? '' : ''), true); log('POST patamar BC' + banco + suf + ' → ' + (e.status || 'erro'), 'falha', { corpo, erro: e.message }); throw e; }
    finally { ocupado = false; setTimeout(() => { msgFixa = false; }, 2500); await atualiza(); }
  }
  // ---------- ligações ----------
  montaBancos();
  $('ppBancos').addEventListener('change', e => { if (e.target && e.target.name === 'ppBanco') { banco = e.target.value; live = null; editando = false; selLocal = new Set(); vidaAnt = null; $('ppChaves').textContent = ''; atualiza(); } });
  $('ppChaves').addEventListener('click', e => { const b = e.target.closest('.ppk'); if (!b || b.classList.contains('bloq')) return; const k = +b.dataset.k; if (!editando) { editando = true; selLocal = new Set(live ? live.selecao : []); } selLocal.has(k) ? selLocal.delete(k) : selLocal.add(k); desenha(); });
  $('ppConf').addEventListener('change', desenha);
  $('ppEnvia').onclick = async () => { try { await envia('/pedido', { selecao: [...selLocal].sort((a, b) => a - b) }, 'seleção'); editando = false; desenha(); } catch (e) { /* mensagem ja mostrada */ } };
  $('ppAplica').onclick = () => envia('/aplicar', {}, 'Aplicar').catch(() => {});
  $('ppRearma').onclick = () => envia('/rearma', {}, 'Rearmar').catch(() => {});
  $('ppAtivo').addEventListener('change', async e => { const on = e.target.checked; try { await envia('/pedido', on ? { modo: dlg.querySelector('input[name=ppModo]:checked').value, selecao: editando ? [...selLocal] : (live ? live.selecao : []), ativo: true } : { ativo: false }, on ? 'ativar o Patamar no PLC' : 'desativar o Patamar no PLC'); editando = false; } catch (x) { e.target.checked = !on; } });
  dlg.querySelectorAll('input[name=ppModo]').forEach(r => r.addEventListener('change', async () => { if (!r.checked) return; try { await envia('/pedido', { modo: r.value }, 'modo ' + r.value); } catch (x) { desenha(); } }));
  $('ppParams').onclick = () => envia('/pedido', { grupo: +$('ppGrupo').value, espacoMs: +$('ppEspaco').value, kwPassoMax: +$('ppKwPasso').value, kwTotalMax: +$('ppKwTotal').value }, 'parâmetros').catch(() => {});
  const PATAMAR_PLC_VISIVEL = false;   // 1.10.247: botao ESCONDIDO ate o fluxo patamar-plc-api e o FB108 estarem em producao no PC BT2 (decisao do Reginaldo, 09/12/2026). Para reabilitar: true.
  const b = $('bPatPlc');
  if (b) b.hidden = !PATAMAR_PLC_VISIVEL;
  if (b) b.onclick = () => { if (!dlg.open) { const w = Math.min(780, innerWidth - 16); dlg.style.position = 'fixed'; dlg.style.margin = '0'; dlg.style.right = 'auto'; dlg.style.bottom = 'auto'; dlg.style.left = Math.max(4, Math.min(175, innerWidth - w - 8)) + 'px'; dlg.style.top = Math.max(4, Math.min(38, innerHeight - 320)) + 'px'; dlg.style.maxHeight = 'calc(100vh - 16px)'; dlg.style.overflow = 'auto'; dlg.dataset.jwPos = '1'; dlg.show(); } atualiza(); };
  timer = setInterval(() => { try { if (b) b.disabled = !srvOk(); if (dlg.open) atualiza(); } catch (e) { /* ignorado */ } }, 1000);
  window.PATAMAR_PLC = { estado: () => live, banco: () => banco, selecaoLocal: () => [...selLocal], atualiza };
})();
