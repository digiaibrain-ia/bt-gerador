'use strict';
// Nos S7 de TESTE com os mesmos nomes dos nos de producao ('s7 endpoint', 's7 in', 's7 out').
// O endpoint NAO abre socket: le/escreve no PLC simulado guardado em global.__BT2_PLC__ (criado pelo harness).
const { ehLoopback } = require('../trava_producao.js');

module.exports = function (RED) {
  function endpoint(config) {
    RED.nodes.createNode(this, config);
    this.vartable = Array.isArray(config.vartable) ? config.vartable : [];
    this.cycletime = Math.max(20, +config.cycletime || 200);
    this.enderecoOriginal = config.address || '';
    // registro de TESTE: o endereco que o runtime entregou ao no (depois da substituicao de variaveis ${...})
    global.__BT2_ENDERECOS__ = global.__BT2_ENDERECOS__ || {}; global.__BT2_ENDERECOS__[config.id] = config.address;
    this.reescrito = !ehLoopback(this.enderecoOriginal);   // endereco de producao foi trocado pelo simulado
    this.plc = () => global.__BT2_PLC__;
    this.nomeVar = Object.fromEntries(this.vartable.map(v => [v.name, v.addr]));
    this.on('close', () => { this.plc = () => null; });
  }
  RED.nodes.registerType('s7 endpoint', endpoint);

  function leitura(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const ep = RED.nodes.getNode(config.endpoint);
    if (!ep) { node.error('endpoint S7 de teste nao encontrado: ' + config.endpoint); return; }
    const tick = () => {
      const plc = ep.plc();
      if (!plc || plc.falhas.leitura) return;   // PLC "fora": nao entrega leitura nova (o cache envelhece)
      const payload = {};
      for (const v of ep.vartable) payload[v.name] = plc.ler(v.addr);
      const ms = plc.atrasoLeitura ? plc.atrasoLeitura() : 0;   // latencia/jitter de leitura (instrumentacao da Fase 3): entrega o INSTANTANEO ja velho
      if (ms > 0) setTimeout(() => node.send({ payload, topic: ep.name || 'PLC simulado' }), ms);
      else node.send({ payload, topic: ep.name || 'PLC simulado' });
    };
    const h = setInterval(tick, ep.cycletime);
    this.on('close', () => clearInterval(h));
  }
  RED.nodes.registerType('s7 in', leitura);

  function escrita(config) {
    RED.nodes.createNode(this, config);
    const node = this;
    const ep = RED.nodes.getNode(config.endpoint);
    if (!ep) { node.error('endpoint S7 de teste nao encontrado: ' + config.endpoint); return; }
    this.on('input', (msg, send, done) => {
      const plc = ep.plc();
      if (!plc) { done(new Error('PLC simulado nao iniciado')); return; }
      if (plc.falhas.escrita) { done(new Error('timeout de escrita no PLC (simulado)')); return; }
      const nome = msg.variable || msg.address;
      if (Array.isArray(nome)) {   // pedido S7 UNICO com varias variaveis (como o 's7 out' real): aplica em ORDEM; conta 1 pedido
        if (!Array.isArray(msg.payload) || msg.payload.length !== nome.length) { done(new Error('valmismatch')); return; }
        const addrs = nome.map(n => ep.nomeVar[n] || (String(n || '').startsWith('DB') ? n : null)); if (addrs.some(x => !x)) { done(new Error('variavel S7 desconhecida em lista')); return; }
        plc.pedidosS7 = (plc.pedidosS7 || []); plc.pedidosS7.push(nome.length);
        try { addrs.reduce((p, ad, i) => p.then(() => plc.escreverDoFluxo(ad, msg.payload[i])), Promise.resolve()).then(() => done(), e => done(e)); } catch (e) { done(e); }
        return;
      }
      const addr = ep.nomeVar[nome] || (String(nome || '').startsWith('DB') ? nome : null);
      if (!addr) { done(new Error('variavel S7 desconhecida: ' + nome)); return; }
      plc.pedidosS7 = (plc.pedidosS7 || []); plc.pedidosS7.push(1);
      try { plc.escreverDoFluxo(addr, msg.payload).then(() => done(), e => done(e)); }   // com latencia/queda/serial da instrumentacao; trace em plc.trace
      catch (e) { done(e); }
    });
  }
  RED.nodes.registerType('s7 out', escrita);
};
