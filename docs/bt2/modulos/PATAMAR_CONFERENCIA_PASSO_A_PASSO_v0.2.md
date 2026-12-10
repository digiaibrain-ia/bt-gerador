# Conferência passo a passo do Patamar (medidor 1.10.254)

Confere o cálculo das chaves **com o operador, sem gerador**, no mesmo ciclo do ensaio (mesmos `sugere()` e `planoDe()`).
Abre num **diálogo próprio** pelo chip **🔍 Conferir** (ao lado de *Detalhes ⋯*, no card Patamar). O card só avisa "Conferência em andamento".

## Como usar
1. Em **Dados do ensaio**, escolha o modelo (ou digite a Potência kW) e marque os bancos.
2. **🔍 Conferir › Conferir passo a passo**. Nada é comandado: o estado das chaves é virtual.
3. Em cada passo: o que liga/desliga, carga depois do passo, alvo, limite e as chaves de cada banco. Marque **✓ Confere** ou **✗ Não confere** (observação opcional).
4. **Fechar** (ou ✕) a qualquer momento. Fechar no meio guarda o que já foi conferido como **INTERROMPIDA**; sem passos feitos, descarta.

## Mudou em relação à v0.1 (1.10.250)
- Retirado o modo "comandando as chaves" (o Patamar do card já comanda de verdade).
- Só roda com **Demo ou SIDSE** e com o ensaio parado. Com **DSE real** não abre.
- Um único botão **Exportar ▾** (JSON ou CSV). Nome: `conferencia_patamar_AAAAMMDD_HHMMSS` (hora local).
- Textos longos viraram ícone **i**. Revalidar catálogo guarda até 500 problemas e rola na tela.
- Durante a conferência o Aplicar some e o tracejado das chaves não é desenhado.

## Teste sem "Ligar banco" (DEV)
**Detalhes › Ajustes › "DEV: liberar chaves sem Ligar banco"**. Só vale com Demo/SIDSE (com DSE real o bloqueio volta). Libera só o bloqueio do HTML; o intertravamento do PLC (SeletoraAuto, ComOk, banco ligado) pode continuar recusando comandos: isso só se prova na bancada.

## Regras de reprovação
- Diferença de até **0,05 kW** é arredondamento e não reprova.
- **Erro** = carga acima do limite (110 %). **Aviso** = fim do trecho fora da faixa do alvo (ex.: 107 % sem combinação dentro do excesso; ou bancos sem kW suficiente).

## Provado × não provado
- Provado (navegador, PLC simulado): `tests/e2e/patamar_conferencia.js` (ciclo completo em 3 potências, "Não confere", memória, exportação e nome, catálogo, fechar no meio, bloqueio com DSE real, DEV). Catálogo: 1663 modelos, 0 erros, 150 avisos de faixa (BK-PAT-07).
- Não provado: gerador real; PLC real aceitando comandos com o DEV ligado.
