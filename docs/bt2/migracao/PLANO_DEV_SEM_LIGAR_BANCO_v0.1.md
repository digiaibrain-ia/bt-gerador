# Plano: testar o Patamar em Demo + PLC SEM "Ligar banco" (só SIDSE) — v0.1, aguarda OK

**Estado: SÓ PLANO. Nada foi alterado em PLC nem em fluxo.** Pedido do Reginaldo (11/12/2026): autorizou mexer no JSON e no PLC; vale só com SIDSE; se o bit do DSE real aparecer, derruba na hora (abre todas as chaves, zera ligar) com a mesma lógica da queda de rede.

## Hoje, sem mudar nada
Em **DEMO LOCAL** (Demo sem PLC) o Sugerir + Aplicar já funciona sem "Ligar banco" (testado: 4 chaves ligadas no 30 %). O 409 do log vem do Demo **+ PLC**: o pedido chega ao Node-RED e ele recusa.

## Causa (3 camadas recusam chave com o banco desligado)
1. **Node-RED** (`chaves-56/400-api-v3.19`, rotas ligar e lote): `LigarBanco !== true` → HTTP 409 *"banco desligado - acione Ligar banco antes"*.
2. **1515, FB101 `fb101_ComEt200`**: só deixa `CbLigar[]` passar com ComOk E SeletoraAuto E LigarBanco; senão zera.
3. **ET200, `fb_bancoEt200_16`**: a saída da contatora só liga com ComOk E LigarBanco E seletora Auto E habilitada (defesa extra).
Mudar só o HTML (feito: caixa DEV) não basta com PLC.

## Proposta (novo bit, tudo em versão nova, nada sobrescrito)
- Bit novo `devSemBanco` no DB do banco (3000/3100), escrito **só** pelo Node-RED, rota `POST /api/dev/sem-banco {ativo}`.
- Node-RED só aceita `ativo:true` se **DSE real ausente** e o medidor estiver em Demo/SIDSE; renova a cada poucos segundos (heartbeat) e expira sozinho.
- 1515 (FB101): `liberado = ComOk E SeletoraAuto E (LigarBanco OU devSemBanco)`. O PLC **zera `devSemBanco`** quando: bit do DSE real = TRUE, ComOk cai, heartbeat para, ou seletora sai de Auto. Ao zerar: abre todas as chaves (mesmo caminho da queda de comunicação).
- ET200 (FB16): idem na saída física (só com carga DESACOPLADA).
- Node-RED: ao ver DSE real, desliga o modo e manda "abrir todas".

## Preciso do seu OK / respostas
1. **Qual é o bit do "DSE real presente"?** (candidato: um bit do `db2000_BancoTeste2_DSE`, ex.: comunicação OK / motor rodando). Sem confirmar o tag, não escrevo.
2. **Seletora em Manual (local)** (como no print): **não** liberar. Manual = quem está no painel manda; recomendo manter o bloqueio. O teste exige a seletora em Auto, só dispensa o "Ligar banco" (ventilador).
3. **Incluir o ET200** (saída física)? Sem ele, no Demo+PLC o comando chega ao 1515 mas a contatora não fecha. Recomendo incluir, só com carga desacoplada.

## Ordem (CLAUDE.md)
Backup (TIA + Node-RED) → mudar PLC e Node-RED juntos → teste de bancada com carga desacoplada → só então liberar a caixa DEV no HTML. Não provável aqui: SCL compilado e PLC real.
