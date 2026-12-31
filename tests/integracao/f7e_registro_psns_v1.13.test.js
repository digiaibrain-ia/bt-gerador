'use strict';
// F7e - Registro do ensaio v1.13: PS/NS, PN e NS (DB2100 v0.5, no FIM do DB) gravados, conferidos, limpos e devolvidos no snap.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { ENV_TESTE, esperaAte, get, post, sobe } = require('./ajudas.js');
const fs = require('fs');
const path = require('path');
const lerFluxo = nome => JSON.parse(fs.readFileSync(require('../versoes.js').caminhoFluxo(nome), 'utf8'));
const REG = 'registro-ensaio-db2100-api-v1.13';
const endVar = nome => { for (const n of lerFluxo(REG)) for (const v of (n.vartable || [])) if (v.name === nome) return v.addr; throw new Error('variavel nao encontrada: ' + nome); };
const EQ = { motor: { fabricante: 'Yanmar', modelo: 'x', serie: '' }, alternador: { fabricante: 'A', modelo: '-', serie: '' }, controlador: { fabricante: 'C', modelo: '-', serie: '' }, retificador: { fabricante: 'R', modelo: '-', serie: '' }, rat: { fabricante: 'T', modelo: '-', serie: '' }, bateria: { fabricante: 'B', modelo: '-', serie: '' } };
const preen = extra => ({ campos: Object.assign({ serie: 'SDSWA00903', versao: 'V1', data: '10.12.2026', fase: 'Trifásico', frequenciaHz: 60, tensaoV: 220, tempAmbienteC: 25, potenciaKw: 290.9, equipamentos: EQ }, extra) });

describe('F7e registro v1.13: psns/pn/ns no DB2100 v0.5', () => {
  let h;
  before(async () => { h = await sobe({ fluxos: [REG], env: ENV_TESTE }); await esperaAte(async () => (await get(h, '/api/ensaio/snap')).status === 200, 8000); });
  after(async () => { if (h) await h.para(); });
  const limpa = async () => assert.equal((await post(h, '/api/ensaio/snap/limpar', { confirmado: true })).status, 200);

  test('String[20] viraram [40] (offsets recalculados) e os 3 campos novos ficam no fim', () => {
    assert.equal(endVar('psns'), 'DB2100,S1192.40'); assert.equal(endVar('pn'), 'DB2100,S1234.40'); assert.equal(endVar('ns'), 'DB2100,S1276.40');
    assert.equal(endVar('serie'), 'DB2100,S2.40'); assert.equal(endVar('equipBatSerie'), 'DB2100,S814.40'); assert.equal(endVar('etapa6Vals'), 'DB2100,REAL1140.13');
  });
  test('grava psns/pn/ns, confere e devolve no snap', async () => {
    const r = await post(h, '/api/ensaio/snap/preenchimento', preen({ psns: 'M9SGD40060019SDSWA00903', pn: 'M9SGD40060019', nsTexto: 'SDSWA00903' })); assert.equal(r.status, 200, r.t);
    assert.equal(h.plc.ler(endVar('psns')), 'M9SGD40060019SDSWA00903'); assert.equal(h.plc.ler(endVar('pn')), 'M9SGD40060019'); assert.equal(h.plc.ler(endVar('ns')), 'SDSWA00903');
    const p = (await get(h, '/api/ensaio/snap')).j.preenchimento;
    assert.equal(p.psns, 'M9SGD40060019SDSWA00903'); assert.equal(p.pn, 'M9SGD40060019'); assert.equal(p.ns, 'SDSWA00903');
  });
  test('saneia: minusculas, espacos, * e Ø; corta no tamanho do campo', async () => {
    const r = await post(h, '/api/ensaio/snap/preenchimento', preen({ psns: ' m9sgd*4006 0019sdswaØ0903 ' + 'x'.repeat(40), pn: 'a'.repeat(50), nsTexto: 'sdswaØ0903' })); assert.equal(r.status, 200, r.t);
    assert.equal(h.plc.ler(endVar('psns')), 'M9SGD40060019SDSWA00903' + 'X'.repeat(17));
    assert.equal(h.plc.ler(endVar('pn')), 'A'.repeat(40)); assert.equal(h.plc.ler(endVar('ns')), 'SDSWA00903');
  });
  test('cliente antigo (sem os campos): grava vazio e o snap devolve vazio', async () => {
    await limpa(); const r = await post(h, '/api/ensaio/snap/preenchimento', preen({})); assert.equal(r.status, 200, r.t);
    const p = (await get(h, '/api/ensaio/snap')).j.preenchimento; assert.equal(p.psns, ''); assert.equal(p.pn, ''); assert.equal(p.ns, '');
  });
  test('metadados ns (objeto, v1.10) continuam funcionando junto com nsTexto', async () => {
    await limpa(); const r = await post(h, '/api/ensaio/snap/preenchimento', preen({ psns: 'M9SGD40060019SDSWA00903', nsTexto: 'SDSWA00903', origemDados: 'ns', ns: { valido: true, tipo: 'gerador', prefixo: 'SDSW', sequencial: 903 } })); assert.equal(r.status, 200, r.t);
    const s = (await get(h, '/api/ensaio/snap')).j; assert.equal(s.origem.origemDados, 'ns'); assert.equal(s.preenchimento.ns, 'SDSWA00903');
  });
  test('limpar zera os tres campos no PLC', async () => {
    await post(h, '/api/ensaio/snap/preenchimento', preen({ psns: 'ABC', pn: 'P', nsTexto: 'N' })); await limpa();
    assert.equal(h.plc.ler(endVar('psns')), ''); assert.equal(h.plc.ler(endVar('pn')), ''); assert.equal(h.plc.ler(endVar('ns')), '');
    assert.equal((await get(h, '/api/ensaio/snap')).j.preenchimento, null);
  });
  test('serie e equipamentos aceitam ate 40 caracteres (antes 20)', async () => {
    await limpa(); const longo = 'N'.repeat(40), eq = JSON.parse(JSON.stringify(EQ)); eq.motor.fabricante = 'F'.repeat(40); eq.bateria.serie = 'B'.repeat(45);
    const r = await post(h, '/api/ensaio/snap/preenchimento', preen({ serie: longo, equipamentos: eq })); assert.equal(r.status, 200, r.t);
    assert.equal(h.plc.ler(endVar('serie')), longo); assert.equal(h.plc.ler(endVar('equipMotorFabricante')), 'F'.repeat(40)); assert.equal(h.plc.ler(endVar('equipBatSerie')), 'B'.repeat(40));
    const p = (await get(h, '/api/ensaio/snap')).j.preenchimento; assert.equal(p.serie, longo); assert.equal(p.equipamentos.motor.fabricante, 'F'.repeat(40));
  });
});
