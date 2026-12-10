#!/usr/bin/env python3
"""Gera dashboard/ferramentas/registro_tempos_chaves_v0.12.html a partir da v0.11 (a v0.11 NAO e alterada).
v0.12 = ROTEIROS de teste: varia o TAMANHO DO GRUPO (1,2,3,5,8 chaves por comando), a SEQUENCIA das chaves (crescente, decrescente,
alternada, embaralhada com semente fixa, maior kW primeiro) e a PAUSA entre comandos (ms), em cada banco. Rodar: python3 scripts/pacote/gerar_registro_tempos_v0.12.py"""
import re, sys, pathlib
raiz = pathlib.Path(__file__).resolve().parents[2]
s = (raiz / 'dashboard/ferramentas/registro_tempos_chaves_v0.11.html').read_text(encoding='utf-8')

def troca(a, b, n=1):
    global s
    if s.count(a) < 1:
        sys.exit('NAO ACHEI: ' + a[:80])
    s = s.replace(a, b, n)

# 1. versao
s = s.replace('registro_tempos_chaves_v0.11', 'registro_tempos_chaves_v0.12').replace('· v0.11</title>', '· v0.12</title>')
s = re.sub(r'(id="bVer"[^>]*>)v0\.11(</button>)', r'\1v0.12\2', s)
troca("   v0.11 (10/12/2026): pedido do Reginaldo",
"""   v0.12 (10/12/2026): ROTEIROS DE TESTE (pedido do Reginaldo): nova opcao "Roteiros" que varia, em cada banco, o TAMANHO DO GRUPO (1, 2, 3, 5 e 8 chaves por comando),
     a SEQUENCIA das chaves (crescente, decrescente, alternada, embaralhada com semente fixa e maior kW primeiro) e a PAUSA entre comandos (200 e 1000 ms). Cada roteiro sobe
     ligando em grupos e desce desligando em ordem inversa; cada passo registra roteiro, grupo, sequencia, pausa, fase e a ordem usada. O resumo e o relatorio separam por roteiro.
     A semente do embaralhado e fixa (mesma ordem em toda rodada) para poder comparar. Continua exigindo carga DESACOPLADA. Nada novo e escrito no PLC alem dos comandos de chave.
   v0.11 (10/12/2026): pedido do Reginaldo""")

# 2. tela
troca('<label><input type="checkbox" id="mDeg" checked> Degraus de Patamar</label></div>',
      '<label><input type="checkbox" id="mDeg" checked> Degraus de Patamar</label><label title="Varia tamanho do grupo, sequência das chaves e pausa entre comandos"><input type="checkbox" id="mRot" checked> Roteiros</label></div>')
troca('    <div class="lin"><label><input type="checkbox" id="ligBanco" checked>',
'''    <div class="lin"><span>Roteiros · grupos:</span><input type="text" id="gruposR" value="1,2,3,5,8" size="10" style="width:90px" aria-label="Tamanhos de grupo dos roteiros">
     <label>pausas (ms) <input type="text" id="pausasR" value="200,1000" size="10" style="width:90px" aria-label="Pausas dos roteiros em milissegundos"></label>
     <label>repetições <input type="number" id="repR" value="1" min="1" max="10" aria-label="Repetições dos roteiros"></label>
     <label>semente <input type="number" id="semR" value="7" min="1" max="9999" aria-label="Semente da sequência embaralhada"></label></div>
    <div class="lin"><span>Sequências:</span><label><input type="checkbox" id="sqCre" checked> crescente</label><label><input type="checkbox" id="sqDec" checked> decrescente</label>
     <label><input type="checkbox" id="sqAlt" checked> alternada</label><label><input type="checkbox" id="sqEmb" checked> embaralhada</label><label><input type="checkbox" id="sqKw" checked> maior kW primeiro</label></div>
    <div class="lin"><label><input type="checkbox" id="ligBanco" checked>''')

# 3. funcoes de roteiro (antes de rodar)
troca('  async function rodar() {', r'''  /* ---------- roteiros: ordem das chaves, grupos e plano ---------- */
  const SEQ = { cre: 'crescente', dec: 'decrescente', alt: 'alternada', emb: 'embaralhada', kw: 'maior kW primeiro' };
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /* ordem das chaves de um banco para uma sequencia. ks = chaves habilitadas (crescentes); kw = {chave: kW}; semente fixa => mesma ordem em toda rodada */
  function ordemChaves(ks, seq, kw, semente, bancoId) {
    const asc = ks.slice().sort((x, y) => x - y);
    if (seq === 'cre') return asc;
    if (seq === 'dec') return asc.slice().reverse();
    if (seq === 'alt') { const o = []; for (let i = 0, j = asc.length - 1; i <= j; i++, j--) { o.push(asc[i]); if (i !== j) o.push(asc[j]); } return o; }   // 1, ultima, 2, penultima...
    if (seq === 'kw') return asc.slice().sort((x, y) => (kw[y] || 0) - (kw[x] || 0) || x - y);
    const r = mulberry((+semente || 1) * 1000 + (+bancoId || 0)), o = asc.slice();   // embaralhada (Fisher-Yates com semente)
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = o[i]; o[i] = o[j]; o[j] = t; }
    return o;
  }
  const emGrupos = (ordem, n) => { const g = []; for (let i = 0; i < ordem.length; i += n) g.push(ordem.slice(i, i + n)); return g; };
  const lista = (txt, min, max) => Array.from(new Set(String(txt).split(/[;, ]+/).map(x => Math.round(+String(x).replace(',', '.'))).filter(x => x >= min && x <= max)));
  /* quantos passos um roteiro gera (sobe + desce) */
  const passosDoRoteiro = (nChaves, grupo) => 2 * Math.ceil(nChaves / Math.max(1, Math.min(grupo, nChaves)));

  async function rodar() {''')

troca("ind = $('mInd').checked, deg = $('mDeg').checked,", "ind = $('mInd').checked, deg = $('mDeg').checked, rot = $('mRot').checked,")
troca("testes: { chaveAChave: ind, degraus: deg },", "testes: { chaveAChave: ind, degraus: deg, roteiros: rot },")
troca("      if (!bs.length || (!ind && !deg)) throw new Error('Marque pelo menos um banco e um tipo de teste.');",
"""      const grupos = lista($('gruposR').value, 1, 8), pausasR = lista($('pausasR').value, 200, 10000).sort((x, y) => x - y), repR = Math.max(1, Math.round(num('repR')) || 1), semente = Math.max(1, Math.round(num('semR')) || 7),
        seqs = Object.keys(SEQ).filter(k => $({ cre: 'sqCre', dec: 'sqDec', alt: 'sqAlt', emb: 'sqEmb', kw: 'sqKw' }[k]).checked);
      if (!bs.length || (!ind && !deg && !rot)) throw new Error('Marque pelo menos um banco e um tipo de teste.');
      if (rot && !(grupos.length && pausasR.length && seqs.length)) throw new Error('Roteiros: informe tamanhos de grupo (1 a 8), pausas em ms (200 ou mais) e marque pelo menos uma sequência.');
      if (rot) meta.roteiros = { grupos, pausasMs: pausasR, sequencias: seqs.map(k => SEQ[k]), repeticoes: repR, semente };""")
troca("      const degsPor = {};\n",
"""      if (rot) bs.forEach(b => { for (let r = 1; r <= repR; r++) for (const pz of pausasR) for (const sq of seqs) for (const gr of grupos) plano.push({ tipo: 'rot', b, grupo: gr, seq: sq, pausa: pz, rep: r }); });
      const degsPor = {};
""")
troca("      const nInd = plano.filter(x => x.tipo === 'ind').length, nDeg = deg ? modelos.length * repDeg * 2 * pcts.length : 0;\n      meta.totalPassos = nInd * 2 + nDeg * bs.length;",
"""      const nInd = plano.filter(x => x.tipo === 'ind').length, nDeg = deg ? modelos.length * repDeg * 2 * pcts.length : 0, nRot = plano.filter(x => x.tipo === 'rot').reduce((t, x) => t + passosDoRoteiro(info[x.b.id].ks.length, x.grupo), 0);
      meta.totalPassos = nInd * 2 + nDeg * bs.length + nRot;""")
# execucao do roteiro: entra antes do ramo "else" dos degraus
troca("        } else {   // sobe 0 -> p1 -> p2",
r"""        } else if (s.tipo === 'rot') {   // roteiro: sobe ligando em grupos na ordem da sequencia e desce desligando em ordem inversa
          const ks = info[s.b.id].ks, ordem = ordemChaves(ks, s.seq, info[s.b.id].kw, semente, s.b.id), id = 'g' + s.grupo + '·' + SEQ[s.seq] + '·p' + s.pausa;
          for (const fase of ['sobe', 'desce']) {
            const gr = emGrupos(fase === 'sobe' ? ordem : ordem.slice().reverse(), s.grupo);
            for (let i = 0; i < gr.length; i++) {
              if (parar) throw new Error('INTERROMPIDO');
              const txt = 'BC' + s.b.id + ' · roteiro ' + id + ' · ' + (fase === 'sobe' ? 'ligando' : 'desligando') + ' grupo ' + (i + 1) + '/' + gr.length + ' (' + gr[i].join(',') + ') · passo ' + (passos.length + 1);
              st(txt); await esperaProx(txt);
              $('prog').style.width = Math.min(99, Math.round(100 * passos.length / Math.max(1, meta.totalPassos))) + '%';
              await passo(s.b, fase === 'sobe' ? gr[i] : [], fase === 'sobe' ? [] : gr[i], 'grupo', s.rep, { roteiro: id, grupo: s.grupo, seq: SEQ[s.seq], pausaCfg: s.pausa, fase, ordem: ordem.join(',') });
              await dorme(s.pausa);
            }
          }
        } else {   // sobe 0 -> p1 -> p2""")

# 4. tabelas
troca("passos.filter(p => p.modo !== 'degrau').forEach(p => { const k = [p.banco, p.acao, p.modo === 'individual' ? 'individual' : 'grupo ' + p.chaves.split(',').length, p.fonte].join('|');",
      "passos.filter(p => p.modo !== 'degrau').forEach(p => { const k = [p.banco, p.acao, p.roteiro ? 'roteiro ' + p.roteiro : (p.modo === 'individual' ? 'individual' : 'grupo ' + p.chaves.split(',').length), p.fonte].join('|');")
troca("c(p.modo === 'individual' ? p.chaves : p.chaves + ' (' + p.modo + (p.degrau ? ' ' + p.degrau : '') + ')', 'l');",
      "c(p.modo === 'individual' ? p.chaves : p.chaves + ' (' + p.modo + (p.degrau ? ' ' + p.degrau : '') + (p.roteiro ? ' ' + p.roteiro + ' ' + p.fase : '') + ')', 'l');")
troca("'degrau', 'modelo', 'kw100', 'kwAlvo', 'kwPlano', 'pior', 'lenta', 'erro']", "'degrau', 'modelo', 'kw100', 'kwAlvo', 'kwPlano', 'pior', 'roteiro', 'grupo', 'seq', 'pausaCfg', 'fase', 'ordem', 'lenta', 'erro']")

# 5. relatorio: secao de roteiros (antes da secao 3)
troca("    h += '<h2>3 · Teste de Patamar (degraus de gerador, ms)</h2>';",
r"""    { const rt = ok.filter(p => p.roteiro);
      h += '<h2>2b · Roteiros (grupo × sequência × pausa, ms)</h2>';
      if (!rt.length) h += '<p>Roteiros não executados.</p>';
      else { const por = {}; rt.forEach(p => { const k = [p.banco, p.roteiro, p.acao].join('|'); (por[k] = por[k] || []).push(p); });
        h += '<table>' + th(['Banco', 'Roteiro (grupo·sequência·pausa)', 'Ação', 'n', 'Comando aceito (mediana)', '1515 viu (mediana)', 'Retorno (mediana)', 'Retorno (p95)', 'Retorno (máx.)', 'Sem conf.', 'Reescritas']);
        Object.keys(por).sort().forEach(k => { const a = por[k], [bn, rid, ac] = k.split('|'); h += td(['BC' + bn, rid, ac, a.length, F(med(a.map(p => p.cmdMs))), F(med(a.map(p => p.cbMs))), F(med(a.map(p => p.sbMs))), F(p95(a.map(p => p.sbMs))), F(mx(a.map(p => p.sbMs))), a.filter(p => p.sbMs == null).length, a.reduce((t, p) => t + (p.reesc || 0), 0)]); });
        h += '</table><small>Cada roteiro sobe ligando em grupos na ordem da sequência e desce desligando em ordem inversa. A ordem usada fica em cada passo do .json (campo "ordem"); a sequência embaralhada usa semente fixa (' + E(meta.roteiros ? meta.roteiros.semente : '') + ').</small>'; } }
    h += '<h2>3 · Teste de Patamar (degraus de gerador, ms)</h2>';""")

# 6. historico
troca("  const HIST = [\n", "  const HIST = [\n    ['v0.12', '10/12/2026', ['Novo teste \"Roteiros\": varia o tamanho do grupo (1, 2, 3, 5, 8), a sequência das chaves (crescente, decrescente, alternada, embaralhada, maior kW primeiro) e a pausa entre comandos (200 e 1000 ms), em cada banco.', 'Resumo, relatório, CSV e JSON separam por roteiro; cada passo guarda a ordem usada.']],\n")
(raiz / 'dashboard/ferramentas/registro_tempos_chaves_v0.12.html').write_text(s, encoding='utf-8')
print('gerado registro_tempos_chaves_v0.12.html', len(s))
