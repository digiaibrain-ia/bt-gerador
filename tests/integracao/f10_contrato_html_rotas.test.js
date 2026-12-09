'use strict';
// F10 - Contrato HTML <-> rotas: toda rota que o medidor chama existe em algum fluxo de producao (estatico, sem subir o Node-RED).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..');
const HTML = require('../versoes.js').caminhoFerramenta(process.env.BT2_FASE4_HTML || require('../versoes.js').medidorAtual());   // A3: padrao = medidor mais novo
const FLUXOS = path.join(RAIZ, 'nodered', 'flows', 'bt2');
// 09/12/2026: a lista deixou de ser fixa (estava presa em chaves-56 v3.9, chaves-400 v3.8 e chaves-550/595 v1.9, enquanto os atuais sao v3.19): para cada FAMILIA o
// teste usa a versao MAIS NOVA que existe em nodered/flows/bt2. Familias novas entram aqui (ex.: patamar-plc-api, que o botao "Patamar no PLC" usa).
const FAMILIAS = ['chaves-56-api', 'chaves-400-api', 'chaves-550-api', 'chaves-595-api', 'cliente-156-dse-plc-carga', 'cliente-31-seletor-plc-db2000', 'registro-ensaio-db2100-api', 'simulador-dse-demo', 'dev-logs-api', 'servidor-deepsea-api-gerador', 'gerador-capacidade-api', 'patamar-plc-api'];
const verKey = v => v.split(/[._]/).map(Number);
function maisNovo(familia) {
  const re = new RegExp('^' + familia.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-v([0-9._]+)\\.json$');
  const c = fs.readdirSync(FLUXOS).map(f => ({ f, m: re.exec(f) })).filter(x => x.m).map(x => ({ nome: x.f.replace(/\.json$/, ''), v: verKey(x.m[1]) }));
  assert.ok(c.length, 'nenhum fluxo da familia ' + familia);
  c.sort((x, y) => { for (let i = 0; i < Math.max(x.v.length, y.v.length); i++) if ((x.v[i] || 0) !== (y.v[i] || 0)) return (y.v[i] || 0) - (x.v[i] || 0); return 0; });
  return c[0].nome;
}
const ARQ_FLUXOS = FAMILIAS.map(maisNovo);

function rotasDosFluxos() {
  const rotas = [];
  for (const a of ARQ_FLUXOS) for (const n of JSON.parse(fs.readFileSync(path.join(FLUXOS, a + '.json'), 'utf8'))) {
    if (n.type === 'http in') rotas.push({ metodo: String(n.method).toUpperCase(), url: n.url, arq: a });
  }
  // A3 (18/11/2026): o medidor mais novo tambem usa as rotas do RNC, que ficam no fluxo rnc-api-v1.2 (nodered/flows, fora de bt2)
  for (const n of JSON.parse(fs.readFileSync(path.join(RAIZ, 'nodered', 'flows', 'rnc-api-v1.2.json'), 'utf8'))) {
    if (n.type === 'http in') rotas.push({ metodo: String(n.method).toUpperCase(), url: n.url, arq: 'rnc-api-v1.2' });
  }
  return rotas;
}
const normaliza = u => u.replace(/\/(56|400|550|595)(?=\/|$)/, '/{banco}');

describe('F10 contrato HTML <-> rotas do Node-RED', () => {
  const html = fs.readFileSync(HTML, 'utf8');
  const rotas = rotasDosFluxos();

  test('caminhos de API que o HTML usa existem em algum fluxo', () => {
    // literais que comecam com /api/ (prefixo ate a primeira aspa, crase ou sinal de +)
    const prefixos = new Set([...html.matchAll(/['"`](\/api\/[^'"`+]*)/g)].map(m => m[1]));
    assert.ok(prefixos.size > 5, 'a varredura do HTML achou poucos caminhos (' + prefixos.size + ')');
    const faltando = [];
    for (const p of prefixos) {
      const pp = p.split('?')[0];   // A3: a query string (?limit=10) nao faz parte do caminho da rota
      const ok = rotas.some(r => normaliza(r.url).startsWith(pp.replace(/\/$/, '')) || normaliza(r.url) === pp);
      if (!ok) faltando.push(p);
    }
    assert.deepEqual(faltando, [], 'o HTML chama caminhos que nenhum fluxo atende');
  });

  test('cada acao do banco que o HTML chama (rotaCh) existe no fluxo de chaves', () => {
    const acoes = new Set([...html.matchAll(/rotaCh\([^,]+,\s*'(\w+)'\)/g)].map(m => m[1]));
    assert.ok(acoes.size >= 5, 'poucas acoes achadas: ' + [...acoes]);
    const doBanco = new Set(rotas.filter(r => /^\/api\/chaves\/\d+\/\w+$/.test(r.url) || /^\/api\/chaves\/\d+\/\w+$/.test(r.url.replace(/\{.*\}/, '56'))).map(r => r.url.split('/').pop()));
    // v1.10.233: 'lote' e OPCIONAL no HTML (404 = fluxo antigo => volta ao comando chave a chave). Os fluxos fixados acima sao os da bancada (sem a rota);
    // por isso a exigencia vale para os fluxos NOVOS (teste abaixo), nao para estes.
    const OPCIONAIS = new Set(['lote']);
    const faltando = [...acoes].filter(a => !doBanco.has(a) && !OPCIONAIS.has(a));
    assert.deepEqual(faltando, [], 'acoes chamadas pelo HTML sem rota no fluxo de chaves');
  });

  test('a rota opcional "lote" que o HTML usa existe nos fluxos NOVOS (chaves-56 v3.13 e chaves-400 v3.12) e o HTML tem o plano B para o 404', () => {
    const tem = nome => JSON.parse(fs.readFileSync(path.join(FLUXOS, nome + '.json'), 'utf8')).some(n => n.type === 'http in' && /^\/api\/chaves\/\d+\/lote$/.test(n.url));
    assert.ok(tem('chaves-56-api-v3.13'), 'chaves-56 v3.13 sem /lote'); assert.ok(tem('chaves-400-api-v3.12'), 'chaves-400 v3.12 sem /lote');
    assert.ok(/CH_LOTE_INDISP/.test(html) && /status===404/.test(html), 'o HTML precisa tratar o 404 do lote (plano B chave a chave)');
  });

  test('o HTML so usa os ids de banco que existem na ficha (56, 400, 595, 550)', () => {
    const ids = new Set([...html.matchAll(/rotaDe\(\w+\)|id:'([\d,.]+)'/g)].map(m => m[1]).filter(Boolean));
    const ficha = new Set(['56', '400', '59,5', '550']);
    for (const i of ids) assert.ok(ficha.has(i), 'id de banco fora da ficha: ' + i);
  });
});
