/* =====================================================================================================================
   41_teste_acionamento_chaves.js — TESTE DE ACIONAMENTO DAS CHAVES (Demo + PLC) · medidor 1.10.239 · 02/12/2026 (v1: 1.10.236)
   Pedido do Reginaldo: um botão no Patamar que, no modo DEMO + PLC, liga e desliga as chaves REAIS de forma individual, em grupos de 2, 3, 4, 5, muitas ou todas, mede quanto o fluxo/PLC/ET200 levam
   para responder e gera um log para ele mandar para análise ("vamos descomplicar este problema das chaves").

   PARA QUE SERVE (leigo): aperta um botão e o medidor liga um grupo de chaves, espera o PLC confirmar, desliga, pausa e repete com outros tamanhos de grupo. No fim mostra uma tabela com o tempo de cada passo
   (quando o comando foi aceito, quando o PLC leu o comando, quando o ET200 devolveu o retorno) e os erros (504 etc.). Dá para baixar o relatório (.md), os dados (.json) e a tabela (.csv).
   SEGURANÇA: só no modo DEMO + PLC (DSE simulado, chaves reais), com ensaio parado e Patamar Guiado desligado, e só depois de marcar "carga de potência DESACOPLADA". Começa e termina com TODAS as chaves do banco abertas
   (abertura urgente, a mesma da parada de emergência); "Parar teste" interrompe e abre tudo. Se o banco não está ligado/em Auto, ou há falha de retorno/contator colado, o banco é pulado.
   COMO (técnico): usa window.CH_TESTE_REQ (31_chaves_e_bancos_painel.js), que passa pelo MESMO caminho de POST/GET das chaves (fila de POST do navegador, quarentena, ocorrências). Modos: LOTE = 1 POST /lote por grupo;
   RAJADA = 1 POST /ligar por chave, todos de uma vez (o comportamento antigo que gerava 504); UM A UM = 1 POST por chave esperando cada resposta. Amostra o GET do banco a cada 200 ms para medir cbLigar (comando lido
   no PLC do 1515) e ligada (retorno do ET200). Tamanho 1 (individual) roda uma vez por banco. Cada passo vai para o log de desenvolvimento (DEV.OBS, card bco.TST) e para a tabela.
   1.10.237 (depois da primeira bancada): (1) detecta o Node-RED SEM a rota /lote (404) e PULA o modo Lote, com aviso (antes gastava 15 s por passo e enchia o relatório de falsos erros); (2) PRESETS: Rápido (padrão), Completo e Personalizado, com
   estimativa de tempo; (3) quando um passo falha guarda o DIAGNÓSTICO do banco (falha de retorno, contator colado, eco, comunicação) e REPETE a chave perdida sozinha, para separar "comando perdido" de "comando lento";
   (4) ícone animado no título e janela que nasce no lugar pedido.
   1.10.239 (pedidos do Reginaldo): janela mais enxuta (aviso de uma linha, presets como botões pequenos); BANCOS sempre visíveis e valem para TODOS os tipos de teste (e ficam lembrados);
   novo preset VALIDAÇÃO (o que o Patamar usa: lote, grupos de 1, 3 e 8, 10 repetições; aprovado = 0 perdidos e 0 erros 504); conta as REESCRITAS do fluxo (campo "reescritas" da resposta);
   painel visual animado (comando -> PLC 1515 -> ET200 e as chaves acendendo) para acompanhar cada passo.
   NÃO FAZ: não mexe em "Ligar banco"/seletora, não grava nada no PLC além dos comandos de chave, não corre fora do Demo + PLC, não guarda nada em disco sozinho (só os downloads que você pedir).
   1.10.242 (pedido do Reginaldo, 03/12/2026): preset ENSAIO REDUZIDO. Escolhe um MODELO na mesma lista da Tabela de potência (só os que cabem nos bancos marcados; ⭐ = pior caso = mais chaves), calcula os
   patamares 30/50/100/107 % (kW a 100 % do modelo), escolhe as chaves (soma mais perto do alvo, empate = MAIS chaves) e comuta de verdade com poucos segundos por patamar. Mede: (1) COMUTAÇÃO: o PLC e o ET200
   confirmaram cada lote; (2) DEGRAU: cada sub-degrau liga no máximo "degrau máx. % do kW a 100 %" (padrão 30 %, PROVISÓRIO, BK-AUD-10); chave única maior que o degrau é apontada; (3) kW ligado x alvo (± tolerância).
   Avanço AUTOMÁTICO ou MANUAL (pausa controlada: o botão "Aplicar patamar" libera cada patamar). Para no primeiro passo com falha e abre tudo. Carga DESACOPLADA. O cálculo é PRÓPRIO deste teste (não comanda o Guiado):
   serve para conferir a comutação e o degrau; a comparação com a sugestão do Guiado fica para depois.
   API: window.TESTE_CHAVES = { dados(), md(), csv(), rodando(), planoReduzido, melhorSubconjunto }
   ===================================================================================================================== */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), dlg = $('dlgTesteChv');
  if (!dlg || typeof BANCOS === 'undefined') return;
  const dorme = ms => new Promise(r => setTimeout(r, ms));
  const agora = () => performance.now();
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const MODOS = { lote: 'Lote (1 comando por grupo)', rajada: 'Rajada (1 comando por chave, todos juntos)', seq: 'Um a um (espera cada resposta)' };
  const TAMANHOS = [[1, '1 (individual)'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [8, '8 (muitas)'], [0, 'Todas']];
  const LIM_CONF_MS = 15000, AMOSTRA_MS = 200, QUARENTENA_ESPERA_MS = 12000;
  const PRESETS = {   // o que cada preset marca na tela (os BANCOS são escolha própria e valem para todos)
    rapido: { rot: 'Rápido', tam: ['1', '2', '4', '8'], modos: ['rajada', 'lote'], rep: 2, hold: 1000, pausa: 1000 },
    completo: { rot: 'Completo', tam: ['1', '2', '3', '4', '5', '8', '0'], modos: ['lote', 'rajada'], rep: 2, hold: 1500, pausa: 3000 },
    validacao: { rot: 'Validação', tam: ['1', '3', '8'], modos: ['lote'], rep: 10, hold: 1000, pausa: 1000 } };   // o que o Patamar usa (lote; grupo padrão 3)
  PRESETS.red = { rot: 'Ensaio reduzido' };   // 1.10.242: não usa tamanhos/modos: usa modelo + patamares (bloco #tcRed)
  const PCTS = [30, 50, 100, 107];   // patamares do roteiro (% do kW a 100 %); 110 % é o limite de segurança e nunca é alvo
  let aguardaApl = false, resolveApl = null, abortaMsg = '';
  let rodando = false, parar = false, passos = [], meta = {}, resumo = [], fim = '', mostraMotivo = true, preset = 'rapido';   // mostraMotivo: depois do fim do teste a mensagem final fica na tela até você mexer nas opções

  /* ---------- estilo próprio (sem ::after; hover não muda tamanho) ---------- */
  if (!$('tcCss')) {
    const st = document.createElement('style'); st.id = 'tcCss';
    st.textContent = `#dlgTesteChv .tcg{display:flex;flex-wrap:wrap;gap:3px 8px;margin:0}#dlgTesteChv .tcg label{display:inline-flex;align-items:center;gap:4px;font-size:12px;cursor:pointer}#dlgTesteChv .tcrow{display:flex;align-items:center;gap:8px;margin:3px 0}#dlgTesteChv .tcl{font-size:11px;font-weight:700;color:var(--mut,#5b6877);min-width:46px;text-transform:uppercase;letter-spacing:.3px}
#dlgTesteChv h4{margin:8px 0 2px;font-size:13px}#dlgTesteChv .tcav{border:1px solid #b42318;border-radius:6px;padding:2px 8px;margin:0 0 5px;font-size:12px;background:rgba(180,35,24,.08)}
#dlgTesteChv .tcn{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:4px 0}#dlgTesteChv .tcn input[type=number]{width:84px}
#dlgTesteChv .tcst{min-height:16px;font-size:12px;margin:3px 0}#dlgTesteChv .tcst.er{color:#b42318}#dlgTesteChv .tctw{max-height:200px;overflow:auto;border:1px solid var(--line,#b9c4d0);border-radius:6px}
#dlgTesteChv table{width:100%;border-collapse:collapse;font-size:12px}#dlgTesteChv th,#dlgTesteChv td{border-bottom:1px solid var(--line,#d5dce4);padding:2px 6px;text-align:left;white-space:nowrap}
#dlgTesteChv th{position:sticky;top:0;background:var(--card,#fff)}#dlgTesteChv tr.f td{color:#b42318}#dlgTesteChv tr.a td{color:#9a6700}
#dlgTesteChv .tcpre{display:flex;flex-wrap:wrap;gap:6px}#dlgTesteChv .tcp{display:block;border:2px solid var(--line,#b9c4d0);border-radius:14px;padding:1px 12px;cursor:pointer;background:var(--card,#fff)}
#dlgTesteChv .tcp input{position:absolute;opacity:0;pointer-events:none}#dlgTesteChv .tcp b{display:block;font-size:13px}
#dlgTesteChv .tcp:has(input:checked){border-color:#1a4a78;background:rgba(26,74,120,.14)}#dlgTesteChv .tcp:has(input:focus-visible){outline:2px solid #1a4a78;outline-offset:2px}
#dlgTesteChv .tcdet{border:1px solid var(--line,#b9c4d0);border-radius:8px;padding:3px 8px;margin:0 0 5px}#dlgTesteChv .tcdet[hidden]{display:none}
#dlgTesteChv .tcg label{border:1px solid var(--line,#b9c4d0);border-radius:14px;padding:1px 10px;background:var(--card,#fff)}#dlgTesteChv .tcg label:has(input:checked){border-color:#1a4a78;background:rgba(26,74,120,.12);font-weight:600}
#dlgTesteChv .tcplano{border-left:3px solid #1a4a78;background:rgba(26,74,120,.07);padding:2px 8px;margin:4px 0;font-size:12px}#dlgTesteChv .tcav2{margin:0;font-size:12px;display:flex;gap:6px;align-items:center}
#dlgTesteChv .tcicon{display:inline-flex;width:26px;height:26px;margin-right:6px;vertical-align:middle}#dlgTesteChv .tcicon svg{width:26px;height:26px;overflow:visible}
#dlgTesteChv .tcicon .tcalav{transform-box:fill-box;transform-origin:8% 50%;transform:rotate(-32deg);transition:transform .25s}#dlgTesteChv .tcicon .tchalo{opacity:.0}
#dlgTesteChv.tc-rodando .tcicon .tcalav{animation:tcFecha 1.4s ease-in-out infinite}#dlgTesteChv.tc-rodando .tcicon .tchalo{animation:tcRespira 1.4s ease-in-out infinite}
#dlgTesteChv .tcest{margin-left:8px;font-size:11px;font-weight:600;letter-spacing:.3px;border:1px solid rgba(255,255,255,.7);border-radius:10px;padding:0 8px}
@keyframes tcFecha{0%,18%{transform:rotate(-32deg)}45%,70%{transform:rotate(0deg)}100%{transform:rotate(-32deg)}}@keyframes tcRespira{0%,18%{opacity:.35}45%,70%{opacity:.9}100%{opacity:.35}}
@media (prefers-reduced-motion:reduce){#dlgTesteChv.tc-rodando .tcicon .tcalav,#dlgTesteChv.tc-rodando .tcicon .tchalo{animation:none}#dlgTesteChv.tc-rodando .tcicon .tcalav{transform:rotate(0deg)}#dlgTesteChv.tc-rodando .tcicon .tchalo{opacity:.8}}

#dlgTesteChv .tcvis{border:1px solid var(--line,#b9c4d0);border-radius:10px;padding:6px 10px;margin:4px 0 6px;background:var(--card,#fff)}
#dlgTesteChv .tcvh{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:600}#dlgTesteChv .tcvh span:last-child{color:var(--mut,#5b6877);font-weight:400}
#dlgTesteChv .tcbarra{height:4px;border-radius:2px;background:rgba(26,74,120,.15);margin:4px 0 6px;overflow:hidden}#dlgTesteChv .tcbarra i{display:block;height:100%;width:0;background:#1a4a78;transition:width .4s}
#dlgTesteChv .tcpipe{display:flex;align-items:center;gap:0;margin:2px 0 6px}#dlgTesteChv .tcno{flex:0 0 auto;min-width:96px;border:2px solid var(--line,#b9c4d0);border-radius:10px;padding:2px 8px;text-align:center;background:var(--card,#fff)}
#dlgTesteChv .tcno b{display:block;font-size:11px}#dlgTesteChv .tcno small{display:block;font-size:12px;font-variant-numeric:tabular-nums}
#dlgTesteChv .tcno.esp{border-color:#b7791f;animation:tcPisca 1.2s ease-in-out infinite}#dlgTesteChv .tcno.ok{border-color:#1a7f37;background:rgba(26,127,55,.12)}#dlgTesteChv .tcno.er{border-color:#b42318;background:rgba(180,35,24,.12)}
#dlgTesteChv .tcseta{position:relative;flex:1;height:14px;min-width:30px;overflow:hidden}#dlgTesteChv .tcseta:before{content:"";position:absolute;left:0;right:0;top:6px;height:2px;background:var(--line,#b9c4d0)}
#dlgTesteChv .tcseta i{position:absolute;top:3px;width:8px;height:8px;border-radius:50%;background:#1a4a78;opacity:0;left:0}#dlgTesteChv .tcseta.on i{animation:tcCorre 1.2s linear infinite}#dlgTesteChv .tcseta.on i:nth-child(2){animation-delay:.4s}#dlgTesteChv .tcseta.on i:nth-child(3){animation-delay:.8s}
#dlgTesteChv .tcchv{display:flex;flex-wrap:wrap;gap:3px}#dlgTesteChv .tck{width:24px;height:22px;border:2px solid var(--line,#b9c4d0);border-radius:5px;font-size:10px;line-height:18px;text-align:center;background:var(--card,#fff);color:var(--mut,#5b6877)}
#dlgTesteChv .tck.cb{border-color:#b7791f;background:rgba(183,121,31,.22)}#dlgTesteChv .tck.on{border-color:#1a7f37;background:rgba(26,127,55,.28);color:#145c28;font-weight:700}
#dlgTesteChv .tck.alvo{border-style:dashed;border-color:#1a4a78;animation:tcPisca 1.2s ease-in-out infinite}#dlgTesteChv .tck.er{border-color:#b42318;background:rgba(180,35,24,.25);color:#b42318;font-weight:700}
@keyframes tcPisca{0%,100%{box-shadow:0 0 0 0 rgba(26,74,120,0)}50%{box-shadow:0 0 0 3px rgba(26,74,120,.28)}}@keyframes tcCorre{0%{left:0;opacity:0}15%{opacity:1}85%{opacity:1}100%{left:calc(100% - 8px);opacity:0}}
@media (prefers-reduced-motion:reduce){#dlgTesteChv .tcno.esp,#dlgTesteChv .tck.alvo{animation:none}#dlgTesteChv .tcseta.on i{animation:none;opacity:1;left:calc(50% - 4px)}}
#dlgTesteChv .tcprev{border-left:3px solid #1a4a78;background:rgba(26,74,120,.07);padding:2px 8px;margin:4px 0;font-size:12px;line-height:1.5}#dlgTesteChv .tcprev.av{border-left-color:#b7791f}#dlgTesteChv #tcModelo{max-width:480px;font-size:12px}
#dlgTesteChv .tcfimb{border:3px solid;border-radius:12px;padding:10px 14px;margin:4px 0;text-align:center}#dlgTesteChv .tcfimb b{display:block;font-size:20px;letter-spacing:.3px}#dlgTesteChv .tcfimb span{display:block;font-size:13px;margin-top:2px}
#dlgTesteChv .tcfimb.ok{border-color:#1a7f37;background:rgba(26,127,55,.16);color:#145c28}#dlgTesteChv .tcfimb.er{border-color:#b42318;background:rgba(180,35,24,.14);color:#8a1c12}#dlgTesteChv .tcfimb.av{border-color:#b7791f;background:rgba(183,121,31,.16);color:#7a4f0c}
#dlgTesteChv .tcst.fin{font-weight:700;font-size:13px}#dlgTesteChv .tcst.fin.ok{color:#145c28}
#dlgTesteChv td.ok{color:#1a7f37;font-weight:600}#dlgTesteChv td.er{color:#b42318;font-weight:600}`;
    document.head.appendChild(st);
  }

  /* ---------- opções na tela ---------- */
  const bancosPlc = () => BANCOS.filter(b => !b.semPlc);
  function montaOpcoes() {
    const mk = (cont, itens, nome, marcados) => { cont.textContent = ''; itens.forEach(([v, rot]) => { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = String(v); c.name = nome; c.checked = marcados(v); l.appendChild(c); l.appendChild(document.createTextNode(' ' + rot)); cont.appendChild(l); }); };
    let lembrados = null; try { lembrados = JSON.parse(localStorage.getItem('bt2.tc.bancos') || 'null'); } catch (e) { /* ignorado: sem armazenamento */ }
    mk($('tcBancos'), bancosPlc().map(b => [b.id, b.nome || ('BC' + b.id)]), 'tcb', v => !Array.isArray(lembrados) || !lembrados.length || lembrados.includes(String(v)));
    mk($('tcTam'), TAMANHOS, 'tct', () => true);
    mk($('tcModos'), Object.entries(MODOS), 'tcm', v => v !== 'seq');
    aplicaPreset('rapido');
  }
  function aplicaPreset(nome) {
    preset = nome; const r = dlg.querySelector('input[name=tcp][value=' + nome + ']'); if (r) r.checked = true;
    const P = PRESETS[nome]; if (P && P.tam) { dlg.querySelectorAll('input[name=tct]').forEach(c => { c.checked = P.tam.includes(c.value); });
      dlg.querySelectorAll('input[name=tcm]').forEach(c => { c.checked = P.modos.includes(c.value); }); $('tcRep').value = P.rep; $('tcHold').value = P.hold; $('tcPausa').value = P.pausa; }
    const det = $('tcDet'); if (det) det.hidden = nome !== 'pers'; const red = $('tcRed'); if (red) red.hidden = nome !== 'red'; if (nome === 'red') montaRed(); atualizaPlano();
  }
  /* estimativa de tempo (minutos): rajada ~0,6 s por chave (medido na bancada), lote/um a um ~0,8 s, mais a leitura final de ~0,5 s */
  function estimaMin() {
    const bs = marcados('tcb'), R = Math.max(1, Math.round(num('tcRep', 2))), hold = num('tcHold', 1500) / 1000, pausa = num('tcPausa', 3000) / 1000; let seg = 0;
    bs.forEach(bid => { const bi = BANCOS.findIndex(b => b.id === bid), n = bi < 0 ? 13 : BANCOS[bi].chaves.length, tams = [...new Set(marcados('tct').map(Number).map(t => t === 0 ? n : Math.min(t, n)))];
      const passoS = (modo, t) => (modo === 'rajada' ? 0.6 * t : modo === 'lote' ? 0.8 : 0.7 * t) + 0.5;
      tams.forEach(t => { const ms = t === 1 ? ['seq'] : marcados('tcm'); ms.forEach(m => { seg += R * (passoS(m, t) * 2 + hold + pausa); }); }); });
    return Math.max(1, Math.round(seg * 1.1 / 60));
  }
  function atualizaPlano() {
    const el2 = $('tcPlano'); if (!el2) return; if (preset === 'red') { el2.textContent = textoPlanoRed(); return; } const bs = marcados('tcb').map(b => 'BC' + b), t = marcados('tct').map(x => x === '0' ? 'todas' : x), m = marcados('tcm').map(x => ({ lote: 'lote', rajada: 'rajada', seq: 'um a um' })[x]);
    el2.textContent = (bs.length ? bs.join(' e ') : 'nenhum banco') + ' · grupos de ' + (t.length ? t.join(', ') : '—') + ' · ' + (m.length ? m.join(' + ') : 'só individual') + ' · ' + Math.round(num('tcRep', 2)) + ' repetições · ≈ ' + estimaMin() + ' min' + (marcados('tcm').includes('lote') ? ' (se o Node-RED não tiver o lote, esse modo é pulado e o tempo cai)' : '');
  }
  const marcados = nome => [...dlg.querySelectorAll('input[name=' + nome + ']:checked')].map(c => c.value);
  const num = (id, d) => { const v = +$(id).value; return isFinite(v) && v >= 0 ? v : d; };

  /* ---------- regras para poder rodar ---------- */
  function motivoBloqueio() {
    if (rodando) return 'Teste em andamento.';
    let m = ''; try { m = srvChave(); } catch (e) { m = '?'; }
    if (m !== 'demoPlc') return 'Só no modo DEMO + PLC (DSE simulado, chaves reais). Abra o botão Demo e marque "Usar o PLC real".';
    try { if (T && T.started && !T.fim) return 'Há um ensaio em andamento: pare ou grave o ensaio antes.'; } catch (e) { /* ignorado: sem cronômetro, segue */ }
    try { if (typeof GUIADO_MAE !== 'undefined' && GUIADO_MAE.armada) return 'O Patamar Guiado está ligado (Patamar: On): desligue-o antes.'; } catch (e) { /* ignorado: sem FB mãe, segue */ }
    if (!marcados('tcb').length) return 'Escolha ao menos um banco.';
    if (preset === 'red') { if (!(+$('tcModelo').value > 0)) return 'Escolha um modelo (nenhum cabe nos bancos marcados?).'; if (!marcados('tcpt').length) return 'Escolha ao menos um patamar.'; }
    else {
      if (!marcados('tct').length) return 'Escolha ao menos um tamanho de grupo.';
      if (!marcados('tcm').length && !(marcados('tct').length === 1 && marcados('tct')[0] === '1')) return 'Escolha ao menos um modo de acionamento.';
    }
    if (!$('tcDesac').checked) return 'Marque a confirmação: a carga de potência está DESACOPLADA.';
    return '';
  }
  function atualizaBotoes() {
    const mot = motivoBloqueio(), demo = (() => { try { return srvChave() === 'demoPlc'; } catch (e) { return false; } })();
    $('tcIni').disabled = !!mot; $('tcPara').disabled = !rodando; $('tcExp').disabled = !passos.length; dlg.classList.toggle('tc-rodando', rodando); const es = $('tcEstado'); if (es) es.textContent = rodando ? '▶ em andamento' : '■ parado';
    $('tcIni').title = mot || 'Inicia o teste (liga e desliga chaves reais).';
    const b = $('bTesteChv'); if (b) { b.disabled = !demo && !rodando; b.title = demo ? 'Liga e desliga as chaves reais em grupos de vários tamanhos e mede a resposta (Demo + PLC, carga desacoplada).' : 'Só disponível no modo DEMO + PLC (botão Demo, "Usar o PLC real").'; }
    if (!rodando && mot && dlg.open && mostraMotivo) status(mot, false);
  }
  const status = (t, erro) => { const s = $('tcStatus'); s.textContent = t; s.className = 'tcst' + (erro ? ' er' : ''); };

  /* ---------- painel visual: comando -> PLC 1515 (cb) -> ET200 (retorno) e as chaves acendendo ---------- */
  let vis = null;
  function visMonta(n, bid) {
    const c = $('tcVis'); if (!c) return null;
    if (vis && vis.bid === bid && vis.n === n) return vis;
    c.textContent = '';
    const h = el('div', 'tcvh'), tit = el('span', '', ''), pas = el('span', '', ''); h.appendChild(tit); h.appendChild(pas); c.appendChild(h);
    const bar = el('div', 'tcbarra'), prog = el('i'); bar.appendChild(prog); c.appendChild(bar);
    const pipe = el('div', 'tcpipe'), no = (nome) => { const d = el('div', 'tcno'), b = el('b', '', nome), t = el('small', '', '—'); d.appendChild(b); d.appendChild(t); return { d, t }; }, seta = () => { const a = el('div', 'tcseta'); a.appendChild(el('i')); a.appendChild(el('i')); a.appendChild(el('i')); return a; };
    const n1 = no('Comando (HTTP)'), a1 = seta(), n2 = no('PLC 1515 (cb)'), a2 = seta(), n3 = no('ET200 (retorno)'); [n1.d, a1, n2.d, a2, n3.d].forEach(x => pipe.appendChild(x)); c.appendChild(pipe);
    const ch = el('div', 'tcchv'), ks = []; for (let k = 1; k <= n; k++) { const d = el('div', 'tck', String(k)); ks.push(d); ch.appendChild(d); } c.appendChild(ch);
    vis = { bid, n, tit, pas, prog, n1, n2, n3, a1, a2, ks }; return vis;
  }
  const nodo = (x, cls, txt) => { x.d.className = 'tcno' + (cls ? ' ' + cls : ''); if (txt != null) x.t.textContent = txt; };
  /* 1.10.244: no FIM do teste o painel vira um aviso grande (verde = concluido sem falha; vermelho = com falha/erro; ambar = interrompido), em vez de ficar parado no ultimo passo */
  function visFinal() {
    const c = $('tcVis'); if (!c) return; c.textContent = ''; vis = null;
    const falhas = passos.filter(p => !p.ok).length, int = fim.startsWith('Interrompido'), erro = fim.startsWith('Erro') || (falhas > 0 && !int), cls = int ? 'av' : (erro || falhas ? 'er' : 'ok');
    const ver = leitura().filter(x => /^(REDUZIDO|VALIDAÇÃO):/.test(x)).join(' ');
    const b = el('div', 'tcfimb ' + cls); b.setAttribute('role', 'status'); b.appendChild(el('b', '', (cls === 'ok' ? '✔ TESTE CONCLUÍDO' : cls === 'av' ? '■ TESTE INTERROMPIDO' : '✖ TESTE TERMINOU COM FALHA') + (fim.startsWith('Interrompido: ') ? ' — ' + fim.slice(14) : '')));
    b.appendChild(el('span', '', passos.length + ' passo(s) · ' + falhas + ' com falha' + (ver ? ' · ' + ver : '') + ' · todas as chaves abertas')); c.appendChild(b);
  }
  function visOcioso() { const c = $('tcVis'); if (!c) return; c.textContent = ''; c.appendChild(el('div', 'tcvh', 'Acompanhamento do teste: aparece aqui quando você iniciar.')); vis = null; }
  function visInicio(bid, rotulo, grupo, acao, rep) {
    try {
      const bi = BANCOS.findIndex(b => b.id === bid), n = bi < 0 ? 16 : BANCOS[bi].chaves.length, v = visMonta(n, bid); if (!v) return;
      v.tit.textContent = 'BC' + bid + ' · ' + rotulo + ' ×' + grupo.length + ' · ' + (acao === 'ligar' ? 'ligar' : 'desligar') + ' · repetição ' + rep; v.pas.textContent = 'passo ' + (passos.length + 1) + ' de ~' + (meta.total || '?');
      v.prog.style.width = Math.min(100, Math.round(100 * passos.length / Math.max(1, meta.total || 1))) + '%';
      nodo(v.n1, 'esp', 'enviando…'); nodo(v.n2, '', 'aguardando'); nodo(v.n3, '', 'aguardando'); v.a1.className = 'tcseta on'; v.a2.className = 'tcseta';
      v.ks.forEach((d, i) => { d.className = 'tck' + (grupo.includes(i + 1) ? ' alvo' : ''); });
    } catch (e) { /* ignorado: o painel é só visual */ }
  }
  function visCmd(ms, falhou) { try { if (!vis) return; nodo(vis.n1, falhou ? 'er' : 'ok', ms + ' ms'); vis.a1.className = 'tcseta'; if (!falhou) vis.a2.className = 'tcseta on'; } catch (e) { /* ignorado */ } }
  function visAmostra(j, ks, alvo, o) {
    try {
      if (!vis) return;
      vis.ks.forEach((d, i) => { const cb = j.cbLigar[i] === true, sb = j.ligada[i] === true, noGrupo = ks.includes(i + 1), pend = noGrupo && (j.cbLigar[i] !== alvo || j.ligada[i] !== alvo); d.className = 'tck' + (sb ? ' on' : cb ? ' cb' : '') + (pend ? ' alvo' : ''); });
      if (o.msCb != null) { nodo(vis.n2, 'ok', o.msCb + ' ms'); vis.a2.className = 'tcseta'; if (o.msSb == null) vis.a1.className = 'tcseta'; } else nodo(vis.n2, 'esp', 'esperando…');
      if (o.msSb != null) nodo(vis.n3, 'ok', o.msSb + ' ms'); else if (o.msCb != null) nodo(vis.n3, 'esp', 'esperando…');
    } catch (e) { /* ignorado */ }
  }
  function visFim(p) {
    try {
      if (!vis) return; nodo(vis.n1, p.falhas.length ? 'er' : 'ok', p.msCmd + ' ms'); nodo(vis.n2, p.msCb == null ? 'er' : 'ok', p.msCb == null ? 'não chegou' : p.msCb + ' ms' + (p.reescritas ? ' · reesc ' + p.reescritas : '')); nodo(vis.n3, p.msSb == null ? 'er' : 'ok', p.msSb == null ? 'não voltou' : p.msSb + ' ms');
      vis.a1.className = 'tcseta'; vis.a2.className = 'tcseta'; p.faltaCb.concat(p.faltaSb).forEach(k => { const d = vis.ks[k - 1]; if (d) d.className = 'tck er'; });
      vis.prog.style.width = Math.min(100, Math.round(100 * passos.length / Math.max(1, meta.total || 1))) + '%';
    } catch (e) { /* ignorado */ }
  }

  /* ---------- medição de um passo ---------- */
  const mediana = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : null; };
  async function amostra(bid, ks, alvo, t0, f) {
    const o = { msCb: null, msSb: null, gets: 0, getFalhas: 0, ultimo: null };
    while (agora() - t0 < LIM_CONF_MS) {
      const r = await CH_TESTE_REQ(bid, 'GET'); o.gets++;
      if (r.ok && r.j && Array.isArray(r.j.cbLigar)) {
        const j = r.j; o.ultimo = j; const t = Math.round(agora() - t0);
        if (o.msCb == null && ks.every(k => j.cbLigar[k - 1] === alvo)) o.msCb = t;
        if (o.msSb == null && ks.every(k => j.ligada[k - 1] === alvo)) o.msSb = t;
        visAmostra(j, ks, alvo, o);
        if (o.msCb != null && o.msSb != null && f.cmd) break;
      } else o.getFalhas++;
      await dorme(AMOSTRA_MS);
    }
    return o;
  }
  async function passo(bid, modo, rotulo, grupo, acao, rep) {
    const alvo = acao === 'ligar', t0 = agora(), f = { cmd: false }, hora = new Date().toISOString();
    visInicio(bid, rotulo, grupo, acao, rep);
    const amo = amostra(bid, grupo, alvo, t0, f), res = [];
    const um = async k => { const r = await CH_TESTE_REQ(bid, 'POST', 'ligar', { indice: k, ligar: alvo }); res.push({ k, status: r.status, ms: r.ms, erro: r.erro || null, reesc: (r.j && +r.j.reescritas) || 0 }); };
    if (modo === 'lote') { const r = await CH_TESTE_REQ(bid, 'POST', 'lote', alvo ? { ligar: grupo } : { desligar: grupo }); res.push({ k: 'lote', status: r.status, ms: r.ms, erro: r.erro || null, reesc: (r.j && +r.j.reescritas) || 0 }); }
    else if (modo === 'rajada') await Promise.all(grupo.map(um));
    else for (const k of grupo) await um(k);
    const msCmd = Math.round(agora() - t0); f.cmd = true; visCmd(msCmd, res.some(x => x.status !== 200));
    const a = await amo, falhas = res.filter(x => x.status !== 200), j = a.ultimo;
    const faltaCb = j ? grupo.filter(k => j.cbLigar[k - 1] !== alvo) : grupo.slice(), faltaSb = j ? grupo.filter(k => j.ligada[k - 1] !== alvo) : grupo.slice();
    const st = {}; res.forEach(x => { st[x.status] = (st[x.status] || 0) + 1; });
    const msHttp = mediana(res.map(x => x.ms)), msHttpMax = res.length ? Math.max(...res.map(x => x.ms)) : null;
    const reescritas = res.reduce((a, x) => a + (x.reesc || 0), 0);
    const p = { n: passos.length + 1, hora, banco: bid, modo: rotulo, tamanho: grupo.length, chaves: grupo.slice(), acao, rep, http: st, msCmd, msHttpMediana: msHttp, msHttpMax, msCb: a.msCb, msSb: a.msSb, reescritas, faltaCb, faltaSb,
      falhas: falhas.map(x => ({ chave: x.k, status: x.status, erro: x.erro })), gets: a.gets, getsFalhos: a.getFalhas, ok: !falhas.length && !faltaCb.length && !faltaSb.length, incerto: falhas.some(x => x.status === 504) };
    p.perdido = p.incerto && faltaCb.length > 0;   // 504 e o PLC NUNCA mostrou o comando em 15 s: escrita perdida (não é só lenta)
    if (!p.ok && j) p.diag = { falhaRetorno: (j.falhaRetorno || []).slice(0, 16), contatorColado: (j.contatorColado || []).slice(0, 16), habResp: (j.habResp || []).slice(0, 16), respEcoOk: j.respEcoOk, comEt200Ok: j.comEt200Ok, seletora: j.seletora, bancoLigado: j.bancoLigado, cbLigar: (j.cbLigar || []).slice(0, 16), ligada: (j.ligada || []).slice(0, 16) };
    passos.push(p); linha(p); visFim(p);
    try { if (window.devObs) window.devObs.log('bco.TST', 'sistema', 'Teste chaves BC' + bid + ' ' + rotulo + ' x' + grupo.length + ' ' + acao + ' #' + rep + ': ' + (p.ok ? 'ok' : 'FALHA') + ' cmd ' + msCmd + ' ms, cb ' + (a.msCb == null ? 'nao' : a.msCb + ' ms') + ', sb ' + (a.msSb == null ? 'nao' : a.msSb + ' ms'), p.ok ? 'ok' : 'falha', p); } catch (e) { /* ignorado: log de desenvolvimento é opcional */ }
    return p;
  }

  /* depois da quarentena: repete SOZINHA cada chave que ficou sem aplicar (uma por vez) para ver se o PLC aceita; separa "comando perdido uma vez" de "chave que não obedece" */
  async function retenta(bid, p) {
    const alvo = p.acao === 'ligar', chaves = [...new Set(p.faltaCb.concat(p.faltaSb))]; p.retentativa = [];
    for (const k of chaves) {
      const t0 = agora(), r = await CH_TESTE_REQ(bid, 'POST', 'ligar', { indice: k, ligar: alvo }); let aplicou = false, msCb = null;
      while (agora() - t0 < 4000) { const g = await CH_TESTE_REQ(bid, 'GET'); if (g.ok && g.j && Array.isArray(g.j.cbLigar) && g.j.cbLigar[k - 1] === alvo) { aplicou = true; msCb = Math.round(agora() - t0); break; } await dorme(AMOSTRA_MS); }
      p.retentativa.push({ chave: k, status: r.status, ms: r.ms, aplicou, msCb });
    }
  }

  /* ---------- segurança: tudo aberto ---------- */
  async function garanteAberto(bid, bi, n) {
    const base = CH.findIndex(c => c.b === bi), todas = Array.from({ length: n }, (_, k) => base + k);
    for (let t = 0; t < 3; t++) {
      const r = await CH_TESTE_REQ(bid, 'GET');
      if (r.ok && r.j && Array.isArray(r.j.cbLigar) && r.j.cbLigar.slice(0, n).every(v => v === false) && r.j.ligada.slice(0, n).every(v => v === false)) return true;
      if (typeof CH_ABRE_URGENTE === 'function' || window.CH_ABRE_URGENTE) await window.CH_ABRE_URGENTE(bid, todas); await dorme(4000);
    }
    return false;
  }

  /* ---------- um banco ---------- */
  async function rodaBanco(bid) {
    const bi = BANCOS.findIndex(b => b.id === bid), n = BANCOS[bi].chaves.length;
    const pula = (m) => { status('BC' + bid + ': pulado. ' + m, true); meta.pulados.push({ banco: bid, motivo: m }); };
    const r = await CH_TESTE_REQ(bid, 'GET'); if (!r.ok || !r.j || !Array.isArray(r.j.cbLigar)) return pula('sem leitura do PLC (' + (r.erro || 'sem resposta') + ').');
    const j = r.j;
    if (!(j.bancoLigado === true && j.seletora === 'auto')) return pula('acione "Ligar banco" com a seletora em Auto antes.');
    if ((j.falhaRetorno || []).slice(0, n).some(Boolean) || (j.contatorColado || []).slice(0, n).some(Boolean)) return pula('há falha de retorno ou contator colado; resolva antes.');
    const hab = []; for (let k = 1; k <= n; k++) if (j.habilitada && j.habilitada[k - 1] === true) hab.push(k);
    if (!hab.length) return pula('nenhuma chave habilitada.');
    if (!await garanteAberto(bid, bi, n)) return pula('não consegui deixar todas as chaves abertas antes de começar.');
    const tams = [...new Set(marcados('tct').map(Number).map(t => t === 0 ? hab.length : Math.min(t, hab.length)))].sort((a, b) => a - b);
    let modos = marcados('tcm'); const R = Math.max(1, Math.round(num('tcRep', 2))), hold = num('tcHold', 1500), pausa = num('tcPausa', 3000);
    if (modos.includes('lote')) { const pr = await CH_TESTE_REQ(bid, 'POST', 'lote', { desligar: [hab[0]] });   // sonda inofensiva: desligar uma chave que já está aberta
      if (pr.status === 404) { modos = modos.filter(m => m !== 'lote'); meta.avisos.push('BC' + bid + ': o Node-RED não tem a rota /lote (fluxo antigo, p.ex. chaves-' + bid + ' v3.7): modo Lote NÃO testado.'); status('BC' + bid + ': Node-RED sem a rota /lote; o modo Lote será pulado.', false); await dorme(1500); } }
    const combos = []; tams.forEach(t => { if (t === 1) combos.push(['seq', 'individual', 1]); else modos.forEach(m => combos.push([m, m, t])); });
    if (!meta.total) meta.total = 0; meta.total += combos.length * R * 2;
    for (const [modo, rotulo, t] of combos) {
      const grupo = hab.slice(0, t);
      for (let rep = 1; rep <= R; rep++) {
        if (parar) return;
        status('BC' + bid + ' · ' + rotulo + ' · ' + t + ' chave(s) · repetição ' + rep + '/' + R + ' · passo ' + (passos.length + 1) + ' de ~' + meta.total);
        const on = await passo(bid, modo, rotulo, grupo, 'ligar', rep); await dorme(hold);
        const off = await passo(bid, modo, rotulo, grupo, 'desligar', rep);
        if (!on.ok || !off.ok) { status('BC' + bid + ': houve falha; aguardo a quarentena, repito a chave perdida e reabro tudo antes de seguir.', true); await dorme(QUARENTENA_ESPERA_MS); for (const q of [on, off]) if (!q.ok && (q.faltaCb.length || q.faltaSb.length)) await retenta(bid, q); if (!await garanteAberto(bid, bi, n)) { meta.pulados.push({ banco: bid, motivo: 'não reabriu tudo depois de falha' }); return; } }
        else if (!parar) await dorme(pausa);
      }
    }
  }

  async function seguro() {
    for (const bid of meta.bancos || []) { try { const bi = BANCOS.findIndex(b => b.id === bid); await garanteAberto(bid, bi, BANCOS[bi].chaves.length); } catch (e) { /* ignorado: o aviso abaixo cobre */ } }
  }
  async function inicia() {
    const mot = motivoBloqueio(); if (mot) { status(mot, true); return; }
    rodando = true; parar = false; passos = []; resumo = []; fim = '';
    meta = { versao: typeof VERSAO !== 'undefined' ? VERSAO : '?', inicio: new Date().toISOString(), modo: srvChave(), bancos: marcados('tcb'), tamanhos: marcados('tct'), modosAcionamento: marcados('tcm'),
      repeticoes: num('tcRep', 2), pausaMs: num('tcPausa', 3000), seguraMs: num('tcHold', 1500), preset, reduzido: null, patamares: [], pulados: [], avisos: [], total: 0, servidor: (() => { try { return location.origin; } catch (e) { return ''; } })() };
    $('tcTab').tBodies[0].textContent = ''; $('tcResumo').textContent = ''; visOcioso(); atualizaBotoes();
    try { if (window.devObs) window.devObs.log('bco.TST', 'sistema', 'Teste de acionamento das chaves INICIADO (bancos ' + meta.bancos.join(',') + ')', 'info', meta); } catch (e) { /* ignorado */ }
    abortaMsg = '';
    try { if (preset === 'red') await rodaReduzido(); else for (const bid of meta.bancos) { if (parar) break; await rodaBanco(bid); } fim = parar ? 'Interrompido' : (abortaMsg ? 'Interrompido: ' + abortaMsg : 'Concluído'); }
    catch (e) { fim = 'Erro: ' + (e && e.message ? e.message : e); }
    status('Abrindo tudo e conferindo…'); await seguro();
    meta.fim = new Date().toISOString(); meta.resultado = fim; resumo = calcResumo(); rodando = false; aguardaApl = false; resolveApl = null; { const ba = $('tcAplica'); if (ba) ba.hidden = true; } desenhaResumo(); desenhaReduzido();
    mostraMotivo = false; status(fim + ' · ' + passos.length + ' passo(s), ' + passos.filter(p => !p.ok).length + ' com falha. Baixe o relatório em Exportar ▾ e envie o arquivo.', fim.startsWith('Erro'));
    try { visFinal(); const sf = $('tcStatus'); if (sf) sf.className += ' fin' + (passos.every(q => q.ok) && fim === 'Concluído' ? ' ok' : ''); } catch (e) { /* ignorado: aviso é só visual */ }
    try { if (window.devObs) window.devObs.log('bco.TST', 'sistema', 'Teste de acionamento das chaves ' + fim.toUpperCase(), 'info', { passos: passos.length, falhas: passos.filter(p => !p.ok).length }); } catch (e) { /* ignorado */ }
    atualizaBotoes();
  }

  /* ================= ENSAIO REDUZIDO (1.10.242) =================
     PARA QUE SERVE (leigo): em vez de esperar o tempo real do ensaio, liga as chaves como o ensaio de um modelo faria (30, 50, 100 e 107 % da potência) só que com poucos segundos em cada patamar, para provar
     que as chaves comutam e que o cálculo do degrau está certo.
     COMO (técnico): kW100 = 1ª coluna da Tabela de potência (window.TABPOT). Para cada patamar sobe-se do que já está ligado até o alvo; as chaves novas vêm de uma busca (programação dinâmica, passo de 0,5 kW) pela soma
     mais perto do alvo (empate: MAIS chaves; teto = 110 % de kW100). Depois as novas são repartidas em sub-degraus de no máximo degPct % de kW100. Funções puras, testáveis. */
  const U5 = x => Math.round(x * 2);   // unidades de 0,5 kW
  const f1 = x => String(Math.round(x * 10) / 10).replace('.', ',');
  function melhorSubconjunto(itens, alvo, teto) {
    if (!(alvo > 0) || !itens.length) return [];
    let dp = new Map([[0, { q: 0, it: -1, prev: null }]]); const TETO = U5(teto);
    itens.forEach((it, i) => { const u = U5(it.kw), novo = new Map(dp); dp.forEach((v, s) => { const t = s + u; if (t > TETO) return; const c = novo.get(t); if (!c || c.q < v.q + 1) novo.set(t, { q: v.q + 1, it: i, prev: v }); }); dp = novo; });
    let melhor = null; const A = U5(alvo);
    dp.forEach((v, s) => { if (!melhor || Math.abs(s - A) < Math.abs(melhor.s - A) || (Math.abs(s - A) === Math.abs(melhor.s - A) && v.q > melhor.v.q)) melhor = { s, v }; });
    const sai = []; for (let n = melhor.v; n && n.it >= 0; n = n.prev) sai.push(itens[n.it]); return sai.reverse();
  }
  /** itens = [{bid,k,kw}] (chaves habilitadas dos bancos). Devolve um item por patamar: {pct,alvoKw,kwFinal,erroKw,nChaves,subs:[{kwAdd,chaves}],excede:[chaves maiores que o degrau],acumulado}.
      1.10.243: na 1.10.242 so se subia do menor para o maior patamar e as chaves pequenas acabavam cedo (a 100 % ficou +11 kW de erro). Agora testa varias estrategias e fica com a de menor erro maximo. */
  function planoReduzido(o) {
    const kw100 = +o.kw100, degKw = kw100 * (+o.degPct || 30) / 100, teto = kw100 * 1.10, pcts = (o.pcts || PCTS).slice().sort((a, b) => a - b), n = pcts.length;
    const alvos = pcts.map(p => kw100 * p / 100), soma = c => c.reduce((a, x) => a + x.kw, 0), erroMax = conj => Math.max(...conj.map((c, i) => Math.abs(soma(c) - alvos[i])));
    const porKw = o.itens.slice().sort((a, b) => a.kw - b.kw);
    /* Candidatos (conjuntos aninhados, cada patamar = anterior + chaves novas):
       - "reserva r": sobe do menor para o maior patamar, mas os patamares antes dos dois ultimos NAO usam as r chaves MENORES (guardadas para o ajuste fino do alvo no fim);
       - "de tras para a frente": escolhe o maior patamar primeiro e cada menor e subconjunto do maior.
       Fica o candidato de MENOR erro maximo; empate: o que liga MAIS chaves no maior patamar (pior caso de comutacao). */
    const cands = [];
    for (let r = 0; r <= Math.min(14, porKw.length); r++) {
      const res = new Set(porKw.slice(0, r)), conj = []; let lig = [];
      for (let i = 0; i < n; i++) { const livres = o.itens.filter(x => !lig.includes(x) && !(i < n - 2 && res.has(x))), add = melhorSubconjunto(livres, alvos[i] - soma(lig), teto - soma(lig)); lig = lig.concat(add); conj.push(lig.slice()); }
      cands.push(conj);
    }
    { const conj = new Array(n); let disp = o.itens.slice(); for (let i = n - 1; i >= 0; i--) { conj[i] = melhorSubconjunto(disp, alvos[i], teto); disp = conj[i]; } cands.push(conj); }
    let melhor = null; cands.forEach(c => { const e = erroMax(c), q = c[n - 1].length; if (!melhor || e < melhor.e - 1e-9 || (Math.abs(e - melhor.e) <= 1e-9 && q > melhor.q)) melhor = { c, e, q }; });
    /* 1.10.244: se um patamar nao muda nada (mesmas chaves do anterior: 4,5 kW com chaves de 3 a 5 kW) ou passa da tolerancia, o plano pode TROCAR chaves (desliga algumas e liga outras)
       em vez de so somar. Escolhe, entre "so somar a partir do que ja esta ligado" e "melhor conjunto novo", o de menor erro; nunca deixa o patamar igual ao anterior se houver conjunto diferente. */
    const tol = +o.tolKw || 3, mesmo = (a, b) => a.length === b.length && a.every(x => b.includes(x)), conj = [], desl = [];
    pcts.forEach((pct, i) => {
      const cur = i ? conj[i - 1] : [], base = melhor.c[i], eBase = Math.abs(soma(base) - alvos[i]);
      let esc = base;
      const aninhado = cur.every(x => base.includes(x));
      if (!(aninhado && !mesmo(base, cur) && eBase <= tol + 1e-9)) {
        const addN = melhorSubconjunto(o.itens.filter(x => !cur.includes(x)), alvos[i] - soma(cur), teto - soma(cur)), N = cur.concat(addN), I = melhorSubconjunto(o.itens, alvos[i], teto), eN = Math.abs(soma(N) - alvos[i]), eI = Math.abs(soma(I) - alvos[i]);
        const cand = [[N, eN], [I, eI]].filter(([c]) => !mesmo(c, cur)).sort((a, b) => a[1] - b[1] || b[0].length - a[0].length);
        esc = cand.length ? cand[0][0] : base;
      }
      conj.push(esc); desl.push(cur.filter(x => !esc.includes(x)));
    });
    const out = []; let prev = [];
    pcts.forEach((pct, i) => {
      const add = conj[i].filter(x => !prev.includes(x)), bins = [];
      add.slice().sort((a, b) => b.kw - a.kw).forEach(it => { let b = bins.find(x => x.kwAdd + it.kw <= degKw + 1e-9); if (!b) { b = { kwAdd: 0, chaves: [] }; bins.push(b); } b.kwAdd += it.kw; b.chaves.push(it); });
      out.push({ pct, alvoKw: alvos[i], kwFinal: soma(conj[i]), erroKw: soma(conj[i]) - alvos[i], nChaves: conj[i].length, desliga: desl[i], igual: i > 0 && mesmo(conj[i], prev), subs: bins, excede: add.filter(x => x.kw > degKw + 1e-9), degKw, acumulado: conj[i].slice() }); prev = conj[i];
    });
    return out;
  }
  const itensTodas = () => marcados('tcb').flatMap(bid => { const b = BANCOS.find(x => x.id === bid); return b ? b.chaves.map((kw, i) => ({ bid, k: i + 1, kw })) : []; });
  const avancoRed = () => { const r = dlg.querySelector('input[name=tcav]:checked'); return r ? r.value : 'A'; };
  const pctsRed = () => marcados('tcpt').map(Number).sort((a, b) => a - b);
  const rotModelo = r => r[1].join(' / ') + ' kVA · 100 % = ' + f1(r[0]) + ' kW · 107 % = ' + f1(r[0] * 1.07) + ' kW';
  /* lista de modelos = a da Tabela de potência, só os que alcançam 107 % com os bancos marcados; ⭐ = pior caso (mais chaves ligadas em algum patamar marcado) */
  function listaModelos() {
    const tab = Array.isArray(window.TABPOT) ? window.TABPOT : [], itens = itensTodas(), cap = itens.reduce((a, i) => a + i.kw, 0), pcts = pctsRed().length ? pctsRed() : PCTS;
    const ok = tab.filter(r => r[0] * 1.07 <= cap + 0.01);
    let pior = null; ok.forEach(r => { planoReduzido({ kw100: r[0], pcts, itens, degPct: num('tcDegPct', 30), tolKw: num('tcTolKw', 3) }).forEach(p => { if (!pior || p.nChaves > pior.n) pior = { k100: r[0], n: p.nChaves, pct: p.pct }; }); });
    return { ok, cap, pior, total: tab.length };
  }
  function montaRed() {
    const pc = $('tcPats'); if (pc && !pc.children.length) { PCTS.forEach(v => { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.name = 'tcpt'; c.value = String(v); c.checked = true; l.appendChild(c); l.appendChild(document.createTextNode(' ' + v + ' %')); pc.appendChild(l); }); }
    const sel = $('tcModelo'); if (!sel) return; const ant = sel.value, L = listaModelos(); sel.textContent = '';
    L.ok.forEach(r => { const o = el('option', '', (L.pior && L.pior.k100 === r[0] ? '⭐ ' : '') + rotModelo(r)); o.value = String(r[0]); sel.appendChild(o); });
    let alvo = ant && L.ok.some(r => String(r[0]) === ant) ? ant : null;
    if (!alvo) { const dm = window.DADOS_MODELO, k = dm ? +dm.kW : 0, r = k > 0 ? L.ok.find(x => Math.abs(x[0] - k) < 0.6) : null; alvo = r ? String(r[0]) : (L.pior ? String(L.pior.k100) : (L.ok[0] ? String(L.ok[0][0]) : '')); }
    sel.value = alvo; previaRed();
  }
  function planoAtual() {
    const kw100 = +$('tcModelo').value; if (!(kw100 > 0)) return null;
    return planoReduzido({ kw100, pcts: pctsRed(), itens: itensTodas(), degPct: num('tcDegPct', 30), tolKw: num('tcTolKw', 3) });
  }
  function previaRed() {
    const c = $('tcPrev'); if (!c) return; const L = listaModelos(), pl = planoAtual(), tol = num('tcTolKw', 3);
    if (!pl) { c.textContent = 'Nenhum modelo da lista cabe nos bancos marcados (capacidade ' + f1(L.cap) + ' kW; precisa de 107 % do kW a 100 %).'; c.className = 'tcprev av'; return; }
    c.className = 'tcprev'; c.textContent = '';
    c.appendChild(el('div', '', 'Capacidade dos bancos marcados: ' + f1(L.cap) + ' kW · ' + L.ok.length + ' de ' + L.total + ' modelos da tabela cabem' + (L.pior ? ' · ⭐ pior caso: ' + L.pior.n + ' chaves a ' + L.pior.pct + ' % (kW100 ' + f1(L.pior.k100) + ')' : '') + '.'));
    pl.forEach(p => { const aviso = p.excede.length ? ' · ⚠ chave única de ' + p.excede.map(i => f1(i.kw)).join('/') + ' kW maior que o degrau (' + f1(p.degKw) + ' kW)' : '', er = Math.abs(p.erroKw) > tol ? ' · ⚠ erro de ' + f1(p.erroKw) + ' kW > ±' + f1(tol) : '';
      c.appendChild(el('div', '', p.pct + ' %: alvo ' + f1(p.alvoKw) + ' kW → ' + p.nChaves + ' chaves = ' + f1(p.kwFinal) + ' kW (' + (p.erroKw >= 0 ? '+' : '') + f1(p.erroKw) + ') · ' + (p.desliga.length ? 'TROCA: desliga ' + p.desliga.length + ' chave(s) (' + f1(p.desliga.reduce((a, i) => a + i.kw, 0)) + ' kW) e liga outras · ' : '') + p.subs.length + ' sub-degrau(s)' + (p.igual ? ' · ⚠ mesmas chaves do patamar anterior (granularidade das chaves)' : '') + aviso + er)); });
    c.classList.toggle('av', pl.some(p => p.excede.length || p.igual || Math.abs(p.erroKw) > tol));
  }
  function textoPlanoRed() {
    const pl = planoAtual(), bs = marcados('tcb').map(b => 'BC' + b); if (!pl) return 'Ensaio reduzido · escolha um modelo.';
    const lotes = pl.reduce((a, p) => a + p.subs.length, 0) * Math.max(1, bs.length), seg = num('tcRedSeg', 5), min = Math.max(1, Math.round((lotes * 2 * 1.2 + pl.length * seg) / 60));
    return 'Ensaio reduzido · ' + (bs.join(' + ') || 'nenhum banco') + ' · modelo ' + f1(+$('tcModelo').value) + ' kW a 100 % · patamares ' + pl.map(p => p.pct + ' %').join(', ') + ' · ' + seg + ' s por patamar · avanço ' + (avancoRed() === 'M' ? 'MANUAL (clique em Aplicar patamar)' : 'automático') + ' · ≈ ' + min + ' min' + (avancoRed() === 'M' ? ' + seus cliques' : '');
  }
  async function esperaAplica(msg) {
    if (avancoRed() !== 'M' || parar) return;
    aguardaApl = true; $('tcAplica').hidden = false; status(msg, false); atualizaBotoes();
    await new Promise(r => { resolveApl = r; }); aguardaApl = false; $('tcAplica').hidden = true;
  }
  /* confere um banco antes de começar (mesmas regras do teste normal) e devolve {bi,n,hab} ou null (banco pulado, com o motivo no relatório) */
  async function preparaBanco(bid) {
    const bi = BANCOS.findIndex(b => b.id === bid), n = BANCOS[bi].chaves.length, pula = m => { status('BC' + bid + ': pulado. ' + m, true); meta.pulados.push({ banco: bid, motivo: m }); return null; };
    const r = await CH_TESTE_REQ(bid, 'GET'); if (!r.ok || !r.j || !Array.isArray(r.j.cbLigar)) return pula('sem leitura do PLC (' + (r.erro || 'sem resposta') + ').');
    const j = r.j; if (!(j.bancoLigado === true && j.seletora === 'auto')) return pula('acione "Ligar banco" com a seletora em Auto antes.');
    if ((j.falhaRetorno || []).slice(0, n).some(Boolean) || (j.contatorColado || []).slice(0, n).some(Boolean)) return pula('há falha de retorno ou contator colado; resolva antes.');
    const hab = []; for (let k = 1; k <= n; k++) if (j.habilitada && j.habilitada[k - 1] === true) hab.push(k); if (!hab.length) return pula('nenhuma chave habilitada.');
    if (!await garanteAberto(bid, bi, n)) return pula('não consegui deixar todas as chaves abertas antes de começar.');
    const pr = await CH_TESTE_REQ(bid, 'POST', 'lote', { desligar: [hab[0]] }); if (pr.status === 404) return pula('o Node-RED não tem a rota /lote.');
    return { bi, n, hab };
  }
  const porBanco = chaves => { const g = {}; chaves.forEach(c => { (g[c.bid] = g[c.bid] || []).push(c); }); return g; };
  async function rodaReduzido() {
    const kw100 = +$('tcModelo').value, pcts = pctsRed(), degPct = num('tcDegPct', 30), tol = num('tcTolKw', 3), seg = Math.max(1, num('tcRedSeg', 5)) * 1000, av = avancoRed(), pre = {}; let itens = [];
    for (const bid of marcados('tcb')) { if (parar) return; const r = await preparaBanco(bid); if (r) { pre[bid] = r; r.hab.forEach(k => itens.push({ bid, k, kw: BANCOS[r.bi].chaves[k - 1] })); } }
    if (!itens.length) { abortaMsg = 'nenhum banco pronto'; return; }
    const cap = itens.reduce((a, i) => a + i.kw, 0); if (kw100 * 1.07 > cap + 0.01) { abortaMsg = 'as chaves habilitadas (' + f1(cap) + ' kW) não alcançam 107 % do modelo (' + f1(kw100 * 1.07) + ' kW)'; status(abortaMsg, true); return; }
    const plano = planoReduzido({ kw100, pcts, itens, degPct, tolKw: tol }), modeloRot = (Array.isArray(window.TABPOT) && window.TABPOT.find(r => r[0] === kw100)) ? rotModelo(window.TABPOT.find(r => r[0] === kw100)) : f1(kw100) + ' kW';
    meta.reduzido = { modelo: modeloRot, kw100, pcts, degPct, degKw: kw100 * degPct / 100, tolKw: tol, segPorPatamar: seg / 1000, avanco: av, capacidadeKw: cap, plano: plano.map(p => ({ pct: p.pct, alvoKw: p.alvoKw, kwFinal: p.kwFinal, erroKw: p.erroKw, nChaves: p.nChaves, desliga: p.desliga.map(c => 'BC' + c.bid + '#' + c.k), subDegraus: p.subs.map(s => ({ kwAdd: s.kwAdd, chaves: s.chaves.map(c => 'BC' + c.bid + '#' + c.k) })), excede: p.excede.map(c => 'BC' + c.bid + '#' + c.k) })) };
    meta.patamares = []; meta.total = plano.reduce((a, p) => a + Object.keys(porBanco(p.desliga)).length + p.subs.reduce((b, s) => b + Object.keys(porBanco(s.chaves)).length, 0), 0) + Object.keys(porBanco(plano[plano.length - 1].acumulado)).length;
    for (const p of plano) {
      if (parar) return;
      await esperaAplica('MANUAL · patamar ' + p.pct + ' % (alvo ' + f1(p.alvoKw) + ' kW): vai ligar ' + p.nChaves + ' chaves no total (' + p.subs.length + ' sub-degrau). Clique em "Aplicar patamar".'); if (parar) return;
      let falha = false;
      if (p.desliga.length) {   // 1.10.244: troca de chaves: primeiro DESLIGA (seguranca), depois liga as novas
        const gd = porBanco(p.desliga);
        for (const bid of Object.keys(gd)) { if (parar) return; status('Patamar ' + p.pct + ' % · TROCA: BC' + bid + ' desliga ' + gd[bid].length + ' chave(s) (-' + f1(gd[bid].reduce((a, c) => a + c.kw, 0)) + ' kW) · passo ' + (passos.length + 1) + ' de ~' + meta.total);
          const pd = await passo(bid, 'lote', 'lote P' + p.pct + '% troca', gd[bid].map(c => c.k).sort((a, b) => a - b), 'desligar', 0); pd.patamar = p.pct; pd.sub = 0;
          if (!pd.ok) { falha = true; abortaMsg = 'falha ao desligar para trocar no patamar ' + p.pct + ' %, BC' + bid; break; } }
      }
      for (let si = 0; si < p.subs.length && !falha; si++) {
        const g = porBanco(p.subs[si].chaves);
        for (const bid of Object.keys(g)) {
          if (parar) return;
          status('Patamar ' + p.pct + ' % · sub-degrau ' + (si + 1) + '/' + p.subs.length + ' · BC' + bid + ' liga ' + g[bid].length + ' chave(s) (+' + f1(g[bid].reduce((a, c) => a + c.kw, 0)) + ' kW) · passo ' + (passos.length + 1) + ' de ~' + meta.total);
          const ps = await passo(bid, 'lote', 'lote P' + p.pct + '%', g[bid].map(c => c.k).sort((a, b) => a - b), 'ligar', si + 1); ps.patamar = p.pct; ps.sub = si + 1; ps.kwAdd = g[bid].reduce((a, c) => a + c.kw, 0);
          if (!ps.ok) { falha = true; abortaMsg = 'falha no patamar ' + p.pct + ' %, BC' + bid + ' (veja a tabela)'; break; }
        }
      }
      if (falha) { status('Parando: ' + abortaMsg + '. Abrindo tudo…', true); return; }
      await dorme(seg);
      let kwCb = 0, kwSb = 0; const lig = []; for (const bid of Object.keys(porBanco(p.acumulado))) { const r = await CH_TESTE_REQ(bid, 'GET'); if (r.ok && r.j && Array.isArray(r.j.cbLigar)) p.acumulado.filter(c => c.bid === bid).forEach(c => { if (r.j.cbLigar[c.k - 1] === true) kwCb += c.kw; if (r.j.ligada[c.k - 1] === true) { kwSb += c.kw; lig.push('BC' + bid + '#' + c.k); } }); }
      const res = { pct: p.pct, alvoKw: p.alvoKw, kwPlano: p.kwFinal, kwCb, kwSb, erroKw: kwSb - p.alvoKw, comutou: Math.abs(kwSb - p.kwFinal) < 0.01 && Math.abs(kwCb - p.kwFinal) < 0.01, dentro: Math.abs(kwSb - p.alvoKw) <= tol, subDegraus: p.subs.length, maiorDegrauKw: Math.max(0, ...p.subs.map(s => s.kwAdd)), degrauMaxKw: p.degKw, excede: p.excede.length };
      res.degrauOk = res.maiorDegrauKw <= p.degKw + 1e-9; res.ok = res.comutou && res.dentro && (res.degrauOk || p.excede.length > 0 && p.subs.every(s => s.kwAdd <= p.degKw + 1e-9 || s.chaves.length === 1)); meta.patamares.push(res);
      if (!res.comutou) { abortaMsg = 'o retorno do patamar ' + p.pct + ' % (' + f1(kwSb) + ' kW) não bate com o plano (' + f1(p.kwFinal) + ' kW)'; status('Parando: ' + abortaMsg, true); return; }
    }
    if (parar) return;
    await esperaAplica('MANUAL · fim: desligar todas as chaves de uma vez (pior caso de desligamento). Clique em "Aplicar patamar".'); if (parar) return;
    const ult = plano[plano.length - 1].acumulado, g = porBanco(ult);
    for (const bid of Object.keys(g)) { if (parar) return; status('Desligando tudo: BC' + bid + ' (' + g[bid].length + ' chaves)'); const ps = await passo(bid, 'lote', 'lote P0%', g[bid].map(c => c.k).sort((a, b) => a - b), 'desligar', 1); ps.patamar = 0; if (!ps.ok) { abortaMsg = 'falha ao desligar tudo em BC' + bid; return; } }
  }
  function desenhaReduzido() {
    const c = $('tcResumo'), r = meta.reduzido; if (!r || !meta.patamares || !meta.patamares.length) return;
    c.appendChild(el('h4', '', 'Ensaio reduzido · ' + r.modelo + ' · degrau máx. ' + f1(r.degKw) + ' kW (' + r.degPct + ' %) · tolerância ±' + f1(r.tolKw) + ' kW'));
    const w = el('div', 'tctw'), t = el('table'), h = el('thead'), hr = el('tr'); ['Patamar', 'Alvo kW', 'Plano kW', 'cb kW', 'Retorno kW', 'Erro kW', 'Sub-degraus', 'Maior degrau kW', 'Resultado'].forEach(x => hr.appendChild(el('th', '', x))); h.appendChild(hr); t.appendChild(h); const b = el('tbody');
    meta.patamares.forEach(p => { const tr = el('tr', p.ok ? '' : 'f'); [p.pct + ' %', f1(p.alvoKw), f1(p.kwPlano), f1(p.kwCb), f1(p.kwSb), (p.erroKw >= 0 ? '+' : '') + f1(p.erroKw), p.subDegraus, f1(p.maiorDegrauKw), p.ok ? 'ok' : (!p.comutou ? 'comutação' : !p.dentro ? 'fora da tolerância' : 'degrau acima do máx.')].forEach((v, i) => { const td = el('td', i === 8 ? (p.ok ? 'ok' : 'er') : '', String(v)); tr.appendChild(td); }); b.appendChild(tr); });
    t.appendChild(b); w.appendChild(t); c.appendChild(w);
  }

  /* ---------- tela: tabela e resumo ---------- */
  function linha(p) {
    const tb = $('tcTab').tBodies[0], tr = el('tr', p.ok ? '' : (p.incerto ? 'f' : 'a')), http = Object.keys(p.http).map(k => k + (p.http[k] > 1 ? '×' + p.http[k] : '')).join(' ');
    const obs = []; if (p.falhas.length) obs.push(p.falhas.length + ' falha(s) de comando'); if (p.faltaCb.length) obs.push('cb faltou: ' + p.faltaCb.join(',')); if (p.faltaSb.length) obs.push('retorno faltou: ' + p.faltaSb.join(',')); if (p.getsFalhos) obs.push('leitura falhou ×' + p.getsFalhos);
    [p.n, 'BC' + p.banco, p.modo, p.tamanho, p.acao, p.rep, http, p.msCmd, p.msCb == null ? '—' : p.msCb, p.msSb == null ? '—' : p.msSb, p.reescritas || '', p.ok ? 'ok' : obs.join('; ')].forEach(v => tr.appendChild(el('td', '', String(v))));
    tb.appendChild(tr); const w = tb.closest('.tctw'); if (w) w.scrollTop = w.scrollHeight;
  }
  function calcResumo() {
    const g = {}; passos.forEach(p => { const k = p.banco + '|' + p.modo + '|' + p.tamanho + '|' + p.acao; (g[k] = g[k] || []).push(p); });
    return Object.keys(g).map(k => { const a = g[k], [banco, modo, tamanho, acao] = k.split('|'), mx = v => { const x = v.filter(y => y != null); return x.length ? Math.max(...x) : null; };
      return { banco, modo, tamanho: +tamanho, acao, passos: a.length, ok: a.filter(p => p.ok).length, falhas504: a.filter(p => p.incerto).length, perdidos: a.filter(p => p.perdido).length, msCmdMediana: mediana(a.map(p => p.msCmd)), msCmdMax: mx(a.map(p => p.msCmd)), msCbMediana: mediana(a.map(p => p.msCb)), msCbMax: mx(a.map(p => p.msCb)), msSbMediana: mediana(a.map(p => p.msSb)), msSbMax: mx(a.map(p => p.msSb)) }; });
  }
  function desenhaResumo() {
    const c = $('tcResumo'); c.textContent = ''; if (!resumo.length) return;
    c.appendChild(el('h4', '', 'Resumo (mediana / máximo em ms)')); const w = el('div', 'tctw'), t = el('table'), h = el('thead'), hr = el('tr');
    ['Banco', 'Modo', 'Chaves', 'Ação', 'Passos', 'ok', '504', 'perdidos', 'Comando', 'PLC (cb)', 'ET200 (retorno)'].forEach(x => hr.appendChild(el('th', '', x))); h.appendChild(hr); t.appendChild(h); const b = el('tbody');
    const f = (m, x) => (m == null ? '—' : m + ' / ' + (x == null ? '—' : x));
    resumo.forEach(r => { const tr = el('tr', r.ok === r.passos ? '' : 'f'); ['BC' + r.banco, r.modo, r.tamanho, r.acao, r.passos, r.ok, r.falhas504, r.perdidos, f(r.msCmdMediana, r.msCmdMax), f(r.msCbMediana, r.msCbMax), f(r.msSbMediana, r.msSbMax)].forEach(v => tr.appendChild(el('td', '', String(v)))); b.appendChild(tr); });
    t.appendChild(b); w.appendChild(t); c.appendChild(w);
  }

  /* ---------- exportar (.md, .json, .csv) ---------- */
  const carimbo = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '_' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); };   // hora LOCAL do PC (igual ao Gerenciador de logs); o ISO dos campos continua em UTC
  const baixa = (nome, txt, tipo) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: tipo + ';charset=utf-8' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  const dados = () => ({ meta, resultado: fim, leitura: leitura(), resumo, passos });
  function csv() {
    const cab = ['n', 'hora', 'banco', 'modo', 'tamanho', 'chaves', 'acao', 'rep', 'http', 'msCmd', 'msHttpMediana', 'msHttpMax', 'msCb', 'msSb', 'faltaCb', 'faltaSb', 'getsFalhos', 'ok', 'perdido'];
    return [cab.join(';')].concat(passos.map(p => cab.map(k => { let v = p[k]; if (k === 'http') v = Object.keys(p.http).map(s => s + 'x' + p.http[s]).join(' '); else if (Array.isArray(v)) v = v.join(','); return v == null ? '' : String(v); }).join(';'))).join('\n');
  }
  /* "leitura rápida": o que os números dizem, em frases (a análise fina continua sendo do relatório inteiro) */
  function leitura() {
    const L = [], cmds = passos.filter(p => p.modo !== 'lote' || !(p.http['404'])), sem404 = passos.filter(p => !(p.modo === 'lote' && p.http['404']));
    const porChave = sem404.filter(p => p.ok && !p.incerto && (p.modo === 'rajada' || p.modo === 'individual')).map(p => p.msCmd / p.tamanho), m = mediana(porChave.map(Math.round));
    L.push('Passos: ' + passos.length + ' · ok: ' + passos.filter(p => p.ok).length + ' · com 504: ' + passos.filter(p => p.incerto).length + ' · comandos PERDIDOS (504 e o PLC nunca mostrou o comando em 15 s): ' + passos.filter(p => p.perdido).length + '.');
    if (m != null) L.push('Tempo por comando em rajada/individual: mediana ≈ ' + m + ' ms por chave (se for quase constante, os comandos estão sendo atendidos um a um pelo fluxo).');
    const cb = mediana(passos.filter(p => p.modo === 'individual' && p.ok).map(p => p.msCb)); if (cb != null) L.push('PLC (cb) em comando individual: mediana ≈ ' + cb + ' ms. Se for bem menor que o tempo do comando, o PLC responde rápido e a espera está no Node-RED.');
    const r = passos.filter(p => p.retentativa && p.retentativa.length).flatMap(p => p.retentativa); if (r.length) L.push('Chaves perdidas repetidas sozinhas: ' + r.filter(x => x.aplicou).length + ' de ' + r.length + ' aplicaram na repetição (aplicou = o comando era possível; a perda foi pontual).');
    const re = passos.filter(p => p.reescritas > 0); if (passos.length) L.push('Reescritas do fluxo: ' + re.length + ' de ' + passos.length + ' passo(s) (' + passos.reduce((a, p) => a + (p.reescritas || 0), 0) + ' reescrita(s)). Reescrita = o 1º envio não pegou e o fluxo repetiu sozinho; custa ~1 s no passo.');
    if (meta.preset === 'validacao' && passos.length) { const perd = passos.filter(p => p.perdido).length, e504 = passos.filter(p => p.incerto).length, falhos = passos.filter(p => !p.ok).length; L.push('VALIDAÇÃO: ' + (falhos === 0 ? 'APROVADO' : 'REPROVADO') + ' (passos com falha: ' + falhos + ', 504: ' + e504 + ', perdidos: ' + perd + ').'); }
    if (meta.reduzido) { const r = meta.reduzido, P = meta.patamares || [];
      L.push('ENSAIO REDUZIDO · modelo ' + r.modelo + ' · degrau máx. ' + r.degKw + ' kW (' + r.degPct + ' % de kW100, provisório) · tolerância ±' + r.tolKw + ' kW · avanço ' + (r.avanco === 'M' ? 'manual' : 'automático') + ' · ' + r.segPorPatamar + ' s por patamar.');
      P.forEach(p => L.push('Patamar ' + p.pct + ' %: alvo ' + f1(p.alvoKw) + ' kW, retorno ' + f1(p.kwSb) + ' kW (erro ' + (p.erroKw >= 0 ? '+' : '') + f1(p.erroKw) + '), ' + p.subDegraus + ' sub-degrau(s), maior ' + f1(p.maiorDegrauKw) + ' kW: ' + (p.ok ? 'ok' : (!p.comutou ? 'COMUTAÇÃO NÃO BATE' : !p.dentro ? 'FORA DA TOLERÂNCIA' : 'DEGRAU ACIMA DO MÁXIMO'))));
      const exc = r.plano.filter(p => p.excede.length); if (exc.length) L.push('Atenção ao degrau: no(s) patamar(es) ' + exc.map(p => p.pct + ' % (' + p.excede.join(', ') + ')').join('; ') + ' há chave única maior que o degrau máximo: não dá para dividir (a regra do degrau precisa de decisão da Engenharia, BK-AUD-10).');
      L.push('REDUZIDO: ' + (P.length === r.plano.length && P.every(p => p.ok) && !(meta.resultado || '').startsWith('Interrompido') ? 'APROVADO' : 'NÃO APROVADO') + ' (' + P.filter(p => p.ok).length + ' de ' + r.plano.length + ' patamares ok).'); }
    (meta.avisos || []).forEach(x => L.push('Aviso: ' + x));
    return L;
  }
  function md() {
    const L = [], tab = (cab, linhas) => { L.push('| ' + cab.join(' | ') + ' |'); L.push('|' + cab.map(() => '---').join('|') + '|'); linhas.forEach(l => L.push('| ' + l.join(' | ') + ' |')); L.push(''); };
    L.push('# Teste de acionamento das chaves (Demo + PLC)', '', '- Medidor: ' + meta.versao + ' · modo ' + meta.modo + ' · servidor ' + meta.servidor, '- Início: ' + meta.inicio + ' · fim: ' + (meta.fim || '-') + ' · resultado: ' + (fim || '-'),
      '- Bancos: ' + (meta.bancos || []).join(', ') + ' · tamanhos: ' + (meta.tamanhos || []).join(', ') + ' (0 = todas) · modos: ' + (meta.modosAcionamento || []).join(', ') + ' · repetições: ' + meta.repeticoes + ' · pausa ' + meta.pausaMs + ' ms · segura ' + meta.seguraMs + ' ms');
    if ((meta.pulados || []).length) L.push('- Bancos pulados: ' + meta.pulados.map(x => 'BC' + x.banco + ' (' + x.motivo + ')').join('; '));
    L.push('', '## Leitura rápida', '', ...leitura().map(x => '- ' + x), '', 'Como ler: **Comando** = tempo até todas as respostas HTTP; **PLC (cb)** = tempo até o 1515 mostrar o comando (cbLigar); **ET200** = tempo até o retorno das chaves (ligada). "—" = não chegou em 15 s.', '', '## Resumo (mediana / máximo em ms)', '');
    const f = (m, x) => m == null ? '—' : m + ' / ' + (x == null ? '—' : x);
    tab(['Banco', 'Modo', 'Chaves', 'Ação', 'Passos', 'ok', '504', 'perdidos', 'Comando', 'PLC (cb)', 'ET200'], resumo.map(r => ['BC' + r.banco, r.modo, r.tamanho, r.acao, r.passos, r.ok, r.falhas504, r.perdidos, f(r.msCmdMediana, r.msCmdMax), f(r.msCbMediana, r.msCbMax), f(r.msSbMediana, r.msSbMax)]));
    L.push('## Passos', ''); tab(['#', 'Banco', 'Modo', 'Chaves', 'Ação', 'Rep', 'HTTP', 'Cmd ms', 'cb ms', 'ET200 ms', 'Obs'], passos.map(p => [p.n, 'BC' + p.banco, p.modo, p.tamanho, p.acao, p.rep, Object.keys(p.http).map(s => s + (p.http[s] > 1 ? '×' + p.http[s] : '')).join(' '), p.msCmd, p.msCb == null ? '—' : p.msCb, p.msSb == null ? '—' : p.msSb,
      p.ok ? 'ok' : [p.falhas.length ? p.falhas.length + ' falha(s): ' + p.falhas.map(x => x.status).join(',') : '', p.faltaCb.length ? 'cb faltou ' + p.faltaCb.join(',') : '', p.faltaSb.length ? 'ET200 faltou ' + p.faltaSb.join(',') : '', p.perdido ? 'PERDIDO' : '', (p.retentativa || []).length ? 'repetição: ' + p.retentativa.map(x => x.chave + (x.aplicou ? ' aplicou' : ' não aplicou')).join(', ') : ''].filter(Boolean).join('; ')]));
    return L.join('\n');
  }
  function menuExporta(btn) {
    if (!passos.length) return;
    const itens = [{ rot: 'Relatório (.md)', dica: 'texto para ler e enviar', fn: () => baixa('teste_chaves_' + carimbo() + '.md', md(), 'text/markdown') }, { rot: 'Dados (.json)', dica: 'tudo, para análise', fn: () => baixa('teste_chaves_' + carimbo() + '.json', JSON.stringify(dados(), null, 2), 'application/json') }, { rot: 'Tabela (.csv)', dica: 'abre no Excel', fn: () => baixa('teste_chaves_' + carimbo() + '.csv', csv(), 'text/csv') }];
    if (typeof EXPO !== 'undefined' && EXPO.menu) EXPO.menu(btn, itens); else itens[0].fn();
  }

  /* ---------- ligações ---------- */
  montaOpcoes(); visOcioso();
  $('tcIni').onclick = inicia;
  $('tcPara').onclick = () => { parar = true; if (resolveApl) { const r = resolveApl; resolveApl = null; r(); } status('Parando… (termina o passo atual e abre todas as chaves)', false); };
  $('tcExp').onclick = e => menuExporta(e.currentTarget);
  $('tcAplica').onclick = () => { if (resolveApl) { const r = resolveApl; resolveApl = null; r(); } };
  $('tcPior').onclick = () => { const L = listaModelos(); if (L.pior) { $('tcModelo').value = String(L.pior.k100); previaRed(); atualizaPlano(); atualizaBotoes(); } };
  dlg.addEventListener('change', e => { if (e.target && e.target.name !== 'tcp') { if (e.target.name === 'tcb') { try { localStorage.setItem('bt2.tc.bancos', JSON.stringify(marcados('tcb'))); } catch (x) { /* ignorado */ } if (preset === 'red') montaRed(); } else if (e.target.name === 'tcpt') { montaRed(); } else if (e.target.name === 'tcav' || /^tc(Modelo|DegPct|TolKw|RedSeg)$/.test(e.target.id || '')) { previaRed(); } else if (e.target.name === 'tct' || e.target.name === 'tcm' || /^tc(Rep|Hold|Pausa)$/.test(e.target.id || '')) { preset = 'pers'; const r = dlg.querySelector('input[name=tcp][value=pers]'); if (r) r.checked = true; } } mostraMotivo = true; atualizaPlano(); atualizaBotoes(); });
  /* nasce onde o Reginaldo pediu (esquerda 175 px, topo 38 px, 849 de largura), sempre inteira na tela */
  function abreJanela() {
    if (!dlg.open) {
      const w = Math.min(849, innerWidth - 16); dlg.style.position = 'fixed'; dlg.style.margin = '0'; dlg.style.right = 'auto'; dlg.style.bottom = 'auto';
      dlg.style.left = Math.max(4, Math.min(175, innerWidth - w - 8)) + 'px'; dlg.style.top = Math.max(4, Math.min(38, innerHeight - 300)) + 'px'; dlg.style.maxHeight = 'min(806px, calc(100vh - 16px))'; dlg.dataset.jwPos = '1'; dlg.show();
    }
    atualizaBotoes();
  }
  const b = $('bTesteChv'); if (b) b.onclick = abreJanela;
  dlg.querySelectorAll('input[name=tcp]').forEach(r => r.addEventListener('change', () => aplicaPreset(r.value)));
  setInterval(() => { try { atualizaBotoes(); } catch (e) { /* ignorado: tela fechando */ } }, 1000);
  window.TESTE_CHAVES = { dados, md, csv, leitura, planoReduzido, melhorSubconjunto, rodando: () => rodando, preset: () => preset, plano: () => ($('tcPlano') || {}).textContent };
  atualizaBotoes();
})();
