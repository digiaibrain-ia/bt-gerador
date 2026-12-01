/* =====================================================================================================================
   41_teste_acionamento_chaves.js — TESTE DE ACIONAMENTO DAS CHAVES (Demo + PLC) · medidor 1.10.236 · 01/12/2026
   Pedido do Reginaldo: um botão no Patamar que, no modo DEMO + PLC, liga e desliga as chaves REAIS de forma individual, em grupos de 2, 3, 4, 5, muitas ou todas, mede quanto o fluxo/PLC/ET200 levam
   para responder e gera um log para ele mandar para análise ("vamos descomplicar este problema das chaves").

   PARA QUE SERVE (leigo): aperta um botão e o medidor liga um grupo de chaves, espera o PLC confirmar, desliga, pausa e repete com outros tamanhos de grupo. No fim mostra uma tabela com o tempo de cada passo
   (quando o comando foi aceito, quando o PLC leu o comando, quando o ET200 devolveu o retorno) e os erros (504 etc.). Dá para baixar o relatório (.md), os dados (.json) e a tabela (.csv).
   SEGURANÇA: só no modo DEMO + PLC (DSE simulado, chaves reais), com ensaio parado e Patamar Guiado desligado, e só depois de marcar "carga de potência DESACOPLADA". Começa e termina com TODAS as chaves do banco abertas
   (abertura urgente, a mesma da parada de emergência); "Parar teste" interrompe e abre tudo. Se o banco não está ligado/em Auto, ou há falha de retorno/contator colado, o banco é pulado.
   COMO (técnico): usa window.CH_TESTE_REQ (31_chaves_e_bancos_painel.js), que passa pelo MESMO caminho de POST/GET das chaves (fila de POST do navegador, quarentena, ocorrências). Modos: LOTE = 1 POST /lote por grupo;
   RAJADA = 1 POST /ligar por chave, todos de uma vez (o comportamento antigo que gerava 504); UM A UM = 1 POST por chave esperando cada resposta. Amostra o GET do banco a cada 200 ms para medir cbLigar (comando lido
   no PLC do 1515) e ligada (retorno do ET200). Tamanho 1 (individual) roda uma vez por banco. Cada passo vai para o log de desenvolvimento (DEV.OBS, card bco.TST) e para a tabela.
   NÃO FAZ: não mexe em "Ligar banco"/seletora, não grava nada no PLC além dos comandos de chave, não corre fora do Demo + PLC, não guarda nada em disco sozinho (só os downloads que você pedir).
   API: window.TESTE_CHAVES = { dados(), md(), csv(), rodando() }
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
  let rodando = false, parar = false, passos = [], meta = {}, resumo = [], fim = '', mostraMotivo = true;   // mostraMotivo: depois do fim do teste a mensagem final fica na tela até você mexer nas opções

  /* ---------- estilo próprio (sem ::after; hover não muda tamanho) ---------- */
  if (!$('tcCss')) {
    const st = document.createElement('style'); st.id = 'tcCss';
    st.textContent = `#dlgTesteChv .tcg{display:flex;flex-wrap:wrap;gap:4px 14px;margin:2px 0 8px}#dlgTesteChv .tcg label{display:inline-flex;align-items:center;gap:5px;font-size:13px;cursor:pointer}
#dlgTesteChv h4{margin:8px 0 2px;font-size:13px}#dlgTesteChv .tcav{border:1px solid #b42318;border-radius:8px;padding:6px 10px;margin:0 0 8px;font-size:13px;background:rgba(180,35,24,.08)}
#dlgTesteChv .tcn{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:6px 0}#dlgTesteChv .tcn input[type=number]{width:84px}
#dlgTesteChv .tcst{min-height:20px;font-size:13px;margin:6px 0}#dlgTesteChv .tcst.er{color:#b42318}#dlgTesteChv .tctw{max-height:260px;overflow:auto;border:1px solid var(--line,#b9c4d0);border-radius:6px}
#dlgTesteChv table{width:100%;border-collapse:collapse;font-size:12px}#dlgTesteChv th,#dlgTesteChv td{border-bottom:1px solid var(--line,#d5dce4);padding:2px 6px;text-align:left;white-space:nowrap}
#dlgTesteChv th{position:sticky;top:0;background:var(--card,#fff)}#dlgTesteChv tr.f td{color:#b42318}#dlgTesteChv tr.a td{color:#9a6700}`;
    document.head.appendChild(st);
  }

  /* ---------- opções na tela ---------- */
  const bancosPlc = () => BANCOS.filter(b => !b.semPlc);
  function montaOpcoes() {
    const mk = (cont, itens, nome, marcados) => { cont.textContent = ''; itens.forEach(([v, rot]) => { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = String(v); c.name = nome; c.checked = marcados(v); l.appendChild(c); l.appendChild(document.createTextNode(' ' + rot)); cont.appendChild(l); }); };
    mk($('tcBancos'), bancosPlc().map(b => [b.id, b.nome || ('BC' + b.id)]), 'tcb', () => true);
    mk($('tcTam'), TAMANHOS, 'tct', () => true);
    mk($('tcModos'), Object.entries(MODOS), 'tcm', v => v !== 'seq');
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
    if (!marcados('tct').length) return 'Escolha ao menos um tamanho de grupo.';
    if (!marcados('tcm').length && !(marcados('tct').length === 1 && marcados('tct')[0] === '1')) return 'Escolha ao menos um modo de acionamento.';
    if (!$('tcDesac').checked) return 'Marque a confirmação: a carga de potência está DESACOPLADA.';
    return '';
  }
  function atualizaBotoes() {
    const mot = motivoBloqueio(), demo = (() => { try { return srvChave() === 'demoPlc'; } catch (e) { return false; } })();
    $('tcIni').disabled = !!mot; $('tcPara').disabled = !rodando; $('tcExp').disabled = !passos.length;
    $('tcIni').title = mot || 'Inicia o teste (liga e desliga chaves reais).';
    const b = $('bTesteChv'); if (b) { b.disabled = !demo && !rodando; b.title = demo ? 'Liga e desliga as chaves reais em grupos de vários tamanhos e mede a resposta (Demo + PLC, carga desacoplada).' : 'Só disponível no modo DEMO + PLC (botão Demo, "Usar o PLC real").'; }
    if (!rodando && mot && dlg.open && mostraMotivo) status(mot, false);
  }
  const status = (t, erro) => { const s = $('tcStatus'); s.textContent = t; s.className = 'tcst' + (erro ? ' er' : ''); };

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
        if (o.msCb != null && o.msSb != null && f.cmd) break;
      } else o.getFalhas++;
      await dorme(AMOSTRA_MS);
    }
    return o;
  }
  async function passo(bid, modo, rotulo, grupo, acao, rep) {
    const alvo = acao === 'ligar', t0 = agora(), f = { cmd: false }, hora = new Date().toISOString();
    const amo = amostra(bid, grupo, alvo, t0, f), res = [];
    const um = async k => { const r = await CH_TESTE_REQ(bid, 'POST', 'ligar', { indice: k, ligar: alvo }); res.push({ k, status: r.status, ms: r.ms, erro: r.erro || null }); };
    if (modo === 'lote') { const r = await CH_TESTE_REQ(bid, 'POST', 'lote', alvo ? { ligar: grupo } : { desligar: grupo }); res.push({ k: 'lote', status: r.status, ms: r.ms, erro: r.erro || null }); }
    else if (modo === 'rajada') await Promise.all(grupo.map(um));
    else for (const k of grupo) await um(k);
    const msCmd = Math.round(agora() - t0); f.cmd = true;
    const a = await amo, falhas = res.filter(x => x.status !== 200), j = a.ultimo;
    const faltaCb = j ? grupo.filter(k => j.cbLigar[k - 1] !== alvo) : grupo.slice(), faltaSb = j ? grupo.filter(k => j.ligada[k - 1] !== alvo) : grupo.slice();
    const st = {}; res.forEach(x => { st[x.status] = (st[x.status] || 0) + 1; });
    const msHttp = mediana(res.map(x => x.ms)), msHttpMax = res.length ? Math.max(...res.map(x => x.ms)) : null;
    const p = { n: passos.length + 1, hora, banco: bid, modo: rotulo, tamanho: grupo.length, chaves: grupo.slice(), acao, rep, http: st, msCmd, msHttpMediana: msHttp, msHttpMax, msCb: a.msCb, msSb: a.msSb, faltaCb, faltaSb,
      falhas: falhas.map(x => ({ chave: x.k, status: x.status, erro: x.erro })), gets: a.gets, getsFalhos: a.getFalhas, ok: !falhas.length && !faltaCb.length && !faltaSb.length, incerto: falhas.some(x => x.status === 504) };
    passos.push(p); linha(p);
    try { if (window.devObs) window.devObs.log('bco.TST', 'sistema', 'Teste chaves BC' + bid + ' ' + rotulo + ' x' + grupo.length + ' ' + acao + ' #' + rep + ': ' + (p.ok ? 'ok' : 'FALHA') + ' cmd ' + msCmd + ' ms, cb ' + (a.msCb == null ? 'nao' : a.msCb + ' ms') + ', sb ' + (a.msSb == null ? 'nao' : a.msSb + ' ms'), p.ok ? 'ok' : 'falha', p); } catch (e) { /* ignorado: log de desenvolvimento é opcional */ }
    return p;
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
    const modos = marcados('tcm'), R = Math.max(1, Math.round(num('tcRep', 2))), hold = num('tcHold', 1500), pausa = num('tcPausa', 3000);
    const combos = []; tams.forEach(t => { if (t === 1) combos.push(['seq', 'individual', 1]); else modos.forEach(m => combos.push([m, m, t])); });
    if (!meta.total) meta.total = 0; meta.total += combos.length * R * 2;
    for (const [modo, rotulo, t] of combos) {
      const grupo = hab.slice(0, t);
      for (let rep = 1; rep <= R; rep++) {
        if (parar) return;
        status('BC' + bid + ' · ' + rotulo + ' · ' + t + ' chave(s) · repetição ' + rep + '/' + R + ' · passo ' + (passos.length + 1) + ' de ~' + meta.total);
        const on = await passo(bid, modo, rotulo, grupo, 'ligar', rep); await dorme(hold);
        const off = await passo(bid, modo, rotulo, grupo, 'desligar', rep);
        if (!on.ok || !off.ok) { status('BC' + bid + ': houve falha; aguardo a quarentena e reabro tudo antes de seguir.', true); await dorme(QUARENTENA_ESPERA_MS); if (!await garanteAberto(bid, bi, n)) { meta.pulados.push({ banco: bid, motivo: 'não reabriu tudo depois de falha' }); return; } }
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
      repeticoes: num('tcRep', 2), pausaMs: num('tcPausa', 3000), seguraMs: num('tcHold', 1500), pulados: [], total: 0, servidor: (() => { try { return location.origin; } catch (e) { return ''; } })() };
    $('tcTab').tBodies[0].textContent = ''; $('tcResumo').textContent = ''; atualizaBotoes();
    try { if (window.devObs) window.devObs.log('bco.TST', 'sistema', 'Teste de acionamento das chaves INICIADO (bancos ' + meta.bancos.join(',') + ')', 'info', meta); } catch (e) { /* ignorado */ }
    try { for (const bid of meta.bancos) { if (parar) break; await rodaBanco(bid); } fim = parar ? 'Interrompido' : 'Concluído'; }
    catch (e) { fim = 'Erro: ' + (e && e.message ? e.message : e); }
    status('Abrindo tudo e conferindo…'); await seguro();
    meta.fim = new Date().toISOString(); meta.resultado = fim; resumo = calcResumo(); rodando = false; desenhaResumo();
    mostraMotivo = false; status(fim + ' · ' + passos.length + ' passo(s), ' + passos.filter(p => !p.ok).length + ' com falha. Baixe o relatório em Exportar ▾ e envie o arquivo.', fim.startsWith('Erro'));
    try { if (window.devObs) window.devObs.log('bco.TST', 'sistema', 'Teste de acionamento das chaves ' + fim.toUpperCase(), 'info', { passos: passos.length, falhas: passos.filter(p => !p.ok).length }); } catch (e) { /* ignorado */ }
    atualizaBotoes();
  }

  /* ---------- tela: tabela e resumo ---------- */
  function linha(p) {
    const tb = $('tcTab').tBodies[0], tr = el('tr', p.ok ? '' : (p.incerto ? 'f' : 'a')), http = Object.keys(p.http).map(k => k + (p.http[k] > 1 ? '×' + p.http[k] : '')).join(' ');
    const obs = []; if (p.falhas.length) obs.push(p.falhas.length + ' falha(s) de comando'); if (p.faltaCb.length) obs.push('cb faltou: ' + p.faltaCb.join(',')); if (p.faltaSb.length) obs.push('retorno faltou: ' + p.faltaSb.join(',')); if (p.getsFalhos) obs.push('leitura falhou ×' + p.getsFalhos);
    [p.n, 'BC' + p.banco, p.modo, p.tamanho, p.acao, p.rep, http, p.msCmd, p.msCb == null ? '—' : p.msCb, p.msSb == null ? '—' : p.msSb, p.ok ? 'ok' : obs.join('; ')].forEach(v => tr.appendChild(el('td', '', String(v))));
    tb.appendChild(tr); const w = tb.closest('.tctw'); if (w) w.scrollTop = w.scrollHeight;
  }
  function calcResumo() {
    const g = {}; passos.forEach(p => { const k = p.banco + '|' + p.modo + '|' + p.tamanho + '|' + p.acao; (g[k] = g[k] || []).push(p); });
    return Object.keys(g).map(k => { const a = g[k], [banco, modo, tamanho, acao] = k.split('|'), mx = v => { const x = v.filter(y => y != null); return x.length ? Math.max(...x) : null; };
      return { banco, modo, tamanho: +tamanho, acao, passos: a.length, ok: a.filter(p => p.ok).length, falhas504: a.filter(p => p.incerto).length, msCmdMediana: mediana(a.map(p => p.msCmd)), msCmdMax: mx(a.map(p => p.msCmd)), msCbMediana: mediana(a.map(p => p.msCb)), msCbMax: mx(a.map(p => p.msCb)), msSbMediana: mediana(a.map(p => p.msSb)), msSbMax: mx(a.map(p => p.msSb)) }; });
  }
  function desenhaResumo() {
    const c = $('tcResumo'); c.textContent = ''; if (!resumo.length) return;
    c.appendChild(el('h4', '', 'Resumo (mediana / máximo em ms)')); const w = el('div', 'tctw'), t = el('table'), h = el('thead'), hr = el('tr');
    ['Banco', 'Modo', 'Chaves', 'Ação', 'Passos', 'ok', '504', 'Comando', 'PLC (cb)', 'ET200 (retorno)'].forEach(x => hr.appendChild(el('th', '', x))); h.appendChild(hr); t.appendChild(h); const b = el('tbody');
    const f = (m, x) => (m == null ? '—' : m + ' / ' + (x == null ? '—' : x));
    resumo.forEach(r => { const tr = el('tr', r.ok === r.passos ? '' : 'f'); ['BC' + r.banco, r.modo, r.tamanho, r.acao, r.passos, r.ok, r.falhas504, f(r.msCmdMediana, r.msCmdMax), f(r.msCbMediana, r.msCbMax), f(r.msSbMediana, r.msSbMax)].forEach(v => tr.appendChild(el('td', '', String(v)))); b.appendChild(tr); });
    t.appendChild(b); w.appendChild(t); c.appendChild(w);
  }

  /* ---------- exportar (.md, .json, .csv) ---------- */
  const carimbo = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
  const baixa = (nome, txt, tipo) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: tipo + ';charset=utf-8' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  const dados = () => ({ meta, resultado: fim, resumo, passos });
  function csv() {
    const cab = ['n', 'hora', 'banco', 'modo', 'tamanho', 'chaves', 'acao', 'rep', 'http', 'msCmd', 'msHttpMediana', 'msHttpMax', 'msCb', 'msSb', 'faltaCb', 'faltaSb', 'getsFalhos', 'ok'];
    return [cab.join(';')].concat(passos.map(p => cab.map(k => { let v = p[k]; if (k === 'http') v = Object.keys(p.http).map(s => s + 'x' + p.http[s]).join(' '); else if (Array.isArray(v)) v = v.join(','); return v == null ? '' : String(v); }).join(';'))).join('\n');
  }
  function md() {
    const L = [], tab = (cab, linhas) => { L.push('| ' + cab.join(' | ') + ' |'); L.push('|' + cab.map(() => '---').join('|') + '|'); linhas.forEach(l => L.push('| ' + l.join(' | ') + ' |')); L.push(''); };
    L.push('# Teste de acionamento das chaves (Demo + PLC)', '', '- Medidor: ' + meta.versao + ' · modo ' + meta.modo + ' · servidor ' + meta.servidor, '- Início: ' + meta.inicio + ' · fim: ' + (meta.fim || '-') + ' · resultado: ' + (fim || '-'),
      '- Bancos: ' + (meta.bancos || []).join(', ') + ' · tamanhos: ' + (meta.tamanhos || []).join(', ') + ' (0 = todas) · modos: ' + (meta.modosAcionamento || []).join(', ') + ' · repetições: ' + meta.repeticoes + ' · pausa ' + meta.pausaMs + ' ms · segura ' + meta.seguraMs + ' ms');
    if ((meta.pulados || []).length) L.push('- Bancos pulados: ' + meta.pulados.map(x => 'BC' + x.banco + ' (' + x.motivo + ')').join('; '));
    L.push('', 'Como ler: **Comando** = tempo até todas as respostas HTTP; **PLC (cb)** = tempo até o 1515 mostrar o comando (cbLigar); **ET200** = tempo até o retorno das chaves (ligada). "—" = não chegou em 15 s.', '', '## Resumo (mediana / máximo em ms)', '');
    const f = (m, x) => m == null ? '—' : m + ' / ' + (x == null ? '—' : x);
    tab(['Banco', 'Modo', 'Chaves', 'Ação', 'Passos', 'ok', '504', 'Comando', 'PLC (cb)', 'ET200'], resumo.map(r => ['BC' + r.banco, r.modo, r.tamanho, r.acao, r.passos, r.ok, r.falhas504, f(r.msCmdMediana, r.msCmdMax), f(r.msCbMediana, r.msCbMax), f(r.msSbMediana, r.msSbMax)]));
    L.push('## Passos', ''); tab(['#', 'Banco', 'Modo', 'Chaves', 'Ação', 'Rep', 'HTTP', 'Cmd ms', 'cb ms', 'ET200 ms', 'Obs'], passos.map(p => [p.n, 'BC' + p.banco, p.modo, p.tamanho, p.acao, p.rep, Object.keys(p.http).map(s => s + (p.http[s] > 1 ? '×' + p.http[s] : '')).join(' '), p.msCmd, p.msCb == null ? '—' : p.msCb, p.msSb == null ? '—' : p.msSb,
      p.ok ? 'ok' : [p.falhas.length ? p.falhas.length + ' falha(s): ' + p.falhas.map(x => x.status).join(',') : '', p.faltaCb.length ? 'cb faltou ' + p.faltaCb.join(',') : '', p.faltaSb.length ? 'ET200 faltou ' + p.faltaSb.join(',') : ''].filter(Boolean).join('; ')]));
    return L.join('\n');
  }
  function menuExporta(btn) {
    if (!passos.length) return;
    const itens = [{ rot: 'Relatório (.md)', dica: 'texto para ler e enviar', fn: () => baixa('teste_chaves_' + carimbo() + '.md', md(), 'text/markdown') }, { rot: 'Dados (.json)', dica: 'tudo, para análise', fn: () => baixa('teste_chaves_' + carimbo() + '.json', JSON.stringify(dados(), null, 2), 'application/json') }, { rot: 'Tabela (.csv)', dica: 'abre no Excel', fn: () => baixa('teste_chaves_' + carimbo() + '.csv', csv(), 'text/csv') }];
    if (typeof EXPO !== 'undefined' && EXPO.menu) EXPO.menu(btn, itens); else itens[0].fn();
  }

  /* ---------- ligações ---------- */
  montaOpcoes();
  $('tcIni').onclick = inicia;
  $('tcPara').onclick = () => { parar = true; status('Parando… (termina o passo atual e abre todas as chaves)', false); };
  $('tcExp').onclick = e => menuExporta(e.currentTarget);
  dlg.addEventListener('change', () => { mostraMotivo = true; atualizaBotoes(); });
  const b = $('bTesteChv'); if (b) b.onclick = () => { if (!dlg.open) dlg.show(); atualizaBotoes(); };
  setInterval(() => { try { atualizaBotoes(); } catch (e) { /* ignorado: tela fechando */ } }, 1000);
  window.TESTE_CHAVES = { dados, md, csv, rodando: () => rodando };
  atualizaBotoes();
})();
