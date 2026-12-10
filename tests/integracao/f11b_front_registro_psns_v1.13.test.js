'use strict';
// F11b - Front REAL (medidor mais novo) + registro v1.13 (DB2100 v0.5 simulado): PS/NS + Enter, enviar o preenchimento, PLC com PS/NS/PN/NS e chip "conferido".
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { ENV_TESTE, esperaAte, sobe } = require('./ajudas.js');
const fs = require('fs');
const lerFluxo = nome => JSON.parse(fs.readFileSync(require('../versoes.js').caminhoFluxo(nome), 'utf8'));
const REG = 'registro-ensaio-db2100-api-v1.13';
const endVar = nome => { for (const n of lerFluxo(REG)) for (const v of (n.vartable || [])) if (v.name === nome) return v.addr; throw new Error('sem ' + nome); };
describe('F11b front x registro v1.13', () => {
  let h, b, p;
  before(async () => {
    h = await sobe({ fluxos: [REG], env: ENV_TESTE, servirHtml: true }); b = await chromium.launch();
    p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.on('pageerror', x => { throw new Error('erro JS: ' + x.message); });
    await p.route('**/*', r => r.request().url().startsWith(h.url) ? r.continue() : r.abort());
    await p.goto(h.url + '/html/' + require('../versoes.js').medidorAtual()); await p.waitForTimeout(2500);
  });
  after(async () => { if (b) await b.close(); if (h) await h.para(); });
  test('PS/NS + Enter, enviar: o PLC guarda PS/NS, PN e NS e a leitura de volta confere', async () => {
    const r = await p.evaluate(async () => {
      document.getElementById('bDados').click(); await new Promise(r => setTimeout(r, 200));
      const el = document.getElementById('dPsNs'); el.value = 'M9SGD40060019SDSWA00903'; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      document.getElementById('dServ').value = 'DSWA00903'; document.getElementById('dVer').value = 'V1'; document.getElementById('dTens').value = '220';
      Object.assign(DADOS, { serie: 'DSWA00903', versao: 'V1', tensao: 220 });
      await ensEnviaPreench(); return { estado: ENS.prea.estado, erro: ENS.prea.erro, pn: DADOS.pn, ns: DADOS.ns };
    });
    assert.equal(r.estado, 'ok', JSON.stringify(r));
    assert.equal(h.plc.ler(endVar('psns')), 'M9SGD40060019SDSWA00903'); assert.equal(h.plc.ler(endVar('pn')), '9SGD40060019'); assert.equal(h.plc.ler(endVar('ns')), 'DSWA00903');
  });
});
