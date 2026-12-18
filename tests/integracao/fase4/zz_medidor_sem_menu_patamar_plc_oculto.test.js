'use strict';
/* =====================================================================================================================
   MEDIDOR 1.10.247 — SEM O MENU ☰ E COM O "PATAMAR NO PLC" ESCONDIDO · 09/12/2026.
   PARA QUE SERVE (leigo): o medidor do PC BT2 nao carrega mais arquivo externo (menu e catalogo) e nao mostra o botao "Patamar no PLC" enquanto o fluxo patamar-plc-api e
   o FB108 nao estiverem em producao.
   O QUE PROVA: M1 o HTML nao tem <script src>, nem o menu (mdv-b, menu_dev); M2 o botao Patamar no PLC existe no codigo mas fica ESCONDIDO na tela (navegador real);
   M3 o Patamar Guiado continua visivel; M4 nenhum pedido a /api/patamar/ sai so por abrir a tela.
   NAO PROVA: o uso do medidor com o PLC real (bancada).
   ===================================================================================================================== */
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const nome = require('../../versoes.js').medidorAtual();
const arq = path.join(__dirname, '..', '..', '..', 'dashboard', 'ferramentas', nome);
const html = fs.readFileSync(arq, 'utf8');

test('M1: sem <script src> e sem o menu ☰', () => {
  assert.ok(+/v1\.10\.(\d+)/.exec(nome)[1] >= 247, 'versao menor que 247');
  assert.ok(!/<script[^>]+\bsrc=/i.test(html), 'ainda ha <script src>');
  for (const t of ['mdv-b', 'mdv-p', 'catalogo_ferramentas.js"']) assert.ok(!html.includes(t), 'ainda existe "' + t + '"');
});
let b = null; after(async () => { if (b) await b.close(); });
test('M2 a M4: botao Patamar no PLC escondido, Patamar Guiado visivel, nenhum /api/patamar/', async () => {
  b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } }), pedidos = [];
  p.on('request', r => { if (/\/api\/patamar\//.test(r.url())) pedidos.push(r.url()); });
  await p.route('**/api/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await p.goto('file://' + arq); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => { const v = id => { const e = document.getElementById(id); return e ? { existe: true, escondido: e.hidden || e.offsetParent === null } : { existe: false }; }; return { plc: v('bPatPlc'), guiado: v('bGuiado') }; });
  assert.ok(r.plc.existe && r.plc.escondido, 'botao Patamar no PLC deveria existir e estar escondido: ' + JSON.stringify(r.plc));
  assert.ok(r.guiado.existe && !r.guiado.escondido, 'Patamar Guiado deveria estar visivel: ' + JSON.stringify(r.guiado));
  assert.deepEqual(pedidos, [], 'saiu pedido a /api/patamar/');
});
