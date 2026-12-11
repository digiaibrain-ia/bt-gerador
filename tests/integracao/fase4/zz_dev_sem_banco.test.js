'use strict';
/* =====================================================================================================================
   MODO DEV "sem Ligar banco" (chaves-56 / chaves-400 v3.20) · 11/12/2026 · PLC SIMULADO (nao emula o FB101: o teste escreve
   DevAtivo/DseRealVisto como o PLC faria).
   PROVA no fluxo: D1 sem o modo, lote com banco desligado = 409 (como antes); D2 /dev ativo:true grava DevSemBanco e inverte DevHb;
   D3 com DevAtivo (resposta do PLC) o lote passa a 200; D4 seletora Manual: /dev recusa 409; D5 DSE real visto: recusa 409;
   D6 fonte diferente de SIDSE: 409; D7 ativo:false grava FALSE e sempre responde 200; D8 sem origem da tela: 403.
   NAO PROVA: o FB101/ET200 (watchdog, derrubar com DSE real) - isso so se prova no TIA/bancada com carga desacoplada.
   ===================================================================================================================== */
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const { ENV_TESTE, enderecos, esperaAte, get, post, sobe } = require('../ajudas.js');
for (const b of ['56', '400']) {
  describe('DEV sem Ligar banco BC' + b, () => {
    let h, e, A;
    const bit = (ofs, n) => 'DB' + e.cbBanco.slice(2, 6) + ',X' + ofs + '.' + n;
    after(async () => { if (h) await h.para(); });
    test('D1..D8', async () => {
      h = await sobe({ fluxos: ['chaves-' + b + '-api-v3.20'], env: ENV_TESTE }); e = enderecos(b);
      A = { sb: bit(460, 1), hb: bit(460, 2), ativo: bit(462, 2), dse: bit(462, 3) };
      h.plc.escrever(e.seletora, true); h.plc.escrever(e.comOk, true); h.plc.escrever('DB' + e.cbBanco.slice(2, 6) + ',X470.0', true); for (let i = 1; i <= 13; i++) { h.plc.escrever(e.hab(i), true); h.plc.escrever('DB' + e.cbBanco.slice(2, 6) + ',X' + (464 + Math.floor((i - 1) / 8)) + '.' + ((i - 1) % 8), true); }
      assert.ok(await esperaAte(async () => (await get(h, '/api/chaves/' + b)).status === 200, 10000), 'sem leitura'); await new Promise(r => setTimeout(r, 1500));
      const lote = () => post(h, '/api/chaves/' + b + '/lote', { ligar: [1], desligar: [] });
      const dev = (o) => post(h, '/api/chaves/' + b + '/dev', o);
      assert.equal((await lote()).status, 409, 'D1');
      const r2 = await dev({ ativo: true, fonte: 'SIDSE' }); assert.equal(r2.status, 200, 'D2 ' + r2.t);
      await new Promise(r => setTimeout(r, 400));
      assert.equal(h.plc.ler(A.sb), true); const hb1 = h.plc.ler(A.hb);
      await dev({ ativo: true, fonte: 'SIDSE' }); await new Promise(r => setTimeout(r, 400)); assert.notEqual(h.plc.ler(A.hb), hb1, 'D2 batimento');
      h.plc.escrever(A.ativo, true); await new Promise(r => setTimeout(r, 1500));
      const r3 = await lote(); assert.equal(r3.status, 200, 'D3 ' + r3.status + ' ' + r3.t);
      h.plc.escrever(A.ativo, false); h.plc.escrever(e.seletora, false); await new Promise(r => setTimeout(r, 1500));
      assert.equal((await dev({ ativo: true, fonte: 'SIDSE' })).status, 409, 'D4');
      h.plc.escrever(e.seletora, true); h.plc.escrever(A.dse, true); await new Promise(r => setTimeout(r, 1500));
      assert.equal((await dev({ ativo: true, fonte: 'SIDSE' })).status, 409, 'D5');
      h.plc.escrever(A.dse, false); await new Promise(r => setTimeout(r, 1500));
      assert.equal((await dev({ ativo: true, fonte: 'REAL' })).status, 409, 'D6');
      assert.equal((await dev({ ativo: false })).status, 200, 'D7'); await new Promise(r => setTimeout(r, 400)); assert.equal(h.plc.ler(A.sb), false);
      assert.equal((await post(h, '/api/chaves/' + b + '/dev', { ativo: false }, { Origin: undefined, Referer: undefined })).status, 403, 'D8');
    });
  });
}

// Regra: so o DSE real escreve leituraOk (DB2000.X0.0); o simulador nunca (senao o modo DEV nunca ativa / nao derruba certo).
test('D9: simulador-dse-demo-v7 nao escreve DB2000 bitsStatus (X0.x)', () => {
  const f = JSON.parse(require('fs').readFileSync(require('../../versoes.js').caminhoFluxo('simulador-dse-demo-v7'), 'utf8'));
  const vt = f.filter(n => n.type === 's7 endpoint').flatMap(n => n.vartable || []);
  const escritos = new Set(f.flatMap(n => [...(n.func || '').matchAll(/variable:\s*'([A-Za-z_0-9]+)'/g)].map(m => m[1])));
  for (const v of vt) if (/^DB2000,X0\./.test(v.addr)) assert.ok(!escritos.has(v.name), 'o simulador escreve ' + v.name);
});
