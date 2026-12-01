# Capsula de reproducao: BUG-20261201-RH3K

- Commit base: bf729b8 (branch ccr-68cbfbdf-kpqokp), medidor 1.10.234, fluxos chaves-56 v3.14 e chaves-56 v3.9 (fluxo antigo).
- Ambiente: Linux 6.x, Node.js 22, Node-RED 5.0.9 local (tests/integracao/runtime), Chromium (Playwright), PLC simulado em memoria com 700 ms por escrita.
- Comando: `cd tests/integracao && BT2_AMBIENTE_TESTE=local BT2_FASE4_HTML=medidor_gerador_v1.10.234.html node --test fase4/zz_abrir_urgente.test.js`
- Resultado no codigo atual: R1, R2 e R3 FALHAM (chaves ficam LIGADAS); R4 passa. Saida completa: `evidence/gate1-vermelho.txt`.
- Taxa: 3 de 3 cenarios de falha, deterministicos (a primeira reproducao, antes de escrever o teste final, tambem deu 3 de 3 chaves ligadas).
- Classificacao: deterministic.
- Cobertura dos tres caminhos de falha: R1 lote em voo; R2 estado incerto depois de 504 (a tela devolve a chave para aberta, o PLC ainda aplica); R3 fluxo antigo sem /lote com o ultimo "ligar" ainda na fila de envio do navegador.
