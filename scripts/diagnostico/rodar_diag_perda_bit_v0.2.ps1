# rodar_diag_perda_bit_v0.2.ps1 - diagnostico da perda de ~7 % do 1o envio de um bit. Windows PowerShell 5.1. Roda no PC BT2 (a bancada).
# Banco SEM uso (sem ensaio), carga de potencia DESACOPLADA, sem gerador real (gerador virtual). Nao grava IP/senha em nenhum arquivo.
#
# MODO SEQUENCIA (o que usar as 15h): faz as 6 rodadas, uma atras da outra, e no fim junta tudo num .zip para mandar.
#   cd C:\bt2_pacote\entrega_implantacao_bt2\07_diagnostico\diag_perda_bit
#   .\rodar_diag_perda_bit_v0.2.ps1 -Sequencia
# O script PARA entre os grupos e pede: "importe esta aba no Node-RED e de Deploy", depois "apague a aba e de Deploy". Importe SO a aba pedida
# (cada aba le o PLC o tempo todo; varias abas juntas atrapalham a medida). Tempo total: cerca de 40 min (N=120, intervalo 3 s).
# MODO UMA RODADA:  .\rodar_diag_perda_bit_v0.2.ps1 -Variante scratch-unica -Rotulo scratch_unica -N 120
# Variantes: scratch-unica | scratch-separada | real-unica | real-separada. Se o Windows bloquear: Set-ExecutionPolicy -Scope Process Bypass
param(
  [switch]$Sequencia,
  [ValidateSet('scratch-unica','scratch-separada','real-unica','real-separada')][string]$Variante,
  [string]$Rotulo, [int]$N = 120, [int]$IntervaloMs = 3000, [int]$JitterMs = 250, [int]$JanelaMs = 2000,
  [ValidateSet('um_bit','mesmo_byte','bytes_diferentes')][string]$Padrao = 'um_bit', [int]$Byte = 0, [int]$Bit = 0,
  [string[]]$So,   # no modo sequencia: roda so estes grupos, ex.: -So real-unica,real-separada
  [string]$NodeRed = 'http://localhost:1880', [string]$Pasta = (Get-Location).Path
)
$ErrorActionPreference = 'Stop'
$arquivos = @()

function Rodada($var, $rot, $pad, $byte, $bit, $n) {
  $base = "$NodeRed/api/diag/perda-bit/$var"
  $corpo = @{ n=$n; intervaloMs=$IntervaloMs; jitterMs=$JitterMs; janelaMs=$JanelaMs; padrao=$pad; byte=$byte; bit=$bit; rotulo=$rot } | ConvertTo-Json
  $r = Invoke-RestMethod -Method Post -Uri "$base/iniciar" -ContentType 'application/json' -Body $corpo
  Write-Host ("[{0}] iniciada ({1}, byte {2} bit {3}): cerca de {4} s. Para interromper: POST $base/parar" -f $rot, $pad, $byte, $bit, $r.duracaoEstimadaS)
  do { Start-Sleep -Seconds 10; $s = Invoke-RestMethod -Uri "$base/status"; Write-Host ("   {0}/{1} escritas" -f $s.feitas, $s.previstas) } while ($s.rodando)
  $e = Join-Path $Pasta "${rot}_escritas.csv"; $l = Join-Path $Pasta "${rot}_leituras.csv"
  Invoke-WebRequest -Uri "$base/csv?tipo=escritas" -OutFile $e -UseBasicParsing
  Invoke-WebRequest -Uri "$base/csv?tipo=leituras" -OutFile $l -UseBasicParsing
  $script:arquivos += $e, $l
  Write-Host ("   FIM [{0}]: perda = {1} % ({2} de {3})  ok_tarde={4}  erro_escrita={5}" -f $rot, $s.resumo.taxaPerdidaPct, ($s.resumo.total.perdida + $s.resumo.total.voltou), $s.resumo.total.n, $s.resumo.total.ok_tarde, $s.resumo.total.erro_escrita)
}

function Confirma-Real {
  Write-Host "`nRODADA REAL: escreve nos CbLigar1..16 do DB3000 (BC56). Deixe o banco como no seu teste de chaves normal:"
  Write-Host "  - carga de potencia DESACOPLADA; sem ensaio; gerador VIRTUAL; ninguem comandando as chaves"
  Write-Host "  - seletora em Auto, banco ligado e chaves 1 a 8 HABILITADAS (senao o PLC zera o bit de proposito e parece perda)"
  if ((Read-Host 'Tudo isso confere? (digite SIM)') -ne 'SIM') { throw 'Cancelado pelo operador.' }
}

if (-not $Sequencia) {
  if (-not $Variante) { throw 'Informe -Variante ou -Sequencia (veja o topo do arquivo).' }
  if (-not $Rotulo) { $Rotulo = $Variante }
  if ($Variante -like 'real*') { Confirma-Real }
  Rodada $Variante $Rotulo $Padrao $Byte $Bit $N
  Write-Host "`nArquivos:"; $arquivos; return
}

# ---- sequencia: grupos por fluxo (uma aba por vez) ----
$grupos = @(
  @{ var='scratch-unica';    pre='scratch'; passos=@( @('scratch_unica','um_bit',0,0,$N), @('scratch_unica_mesmobyte','mesmo_byte',2,0,128), @('scratch_unica_bytesdif','bytes_diferentes',0,3,128) ) },
  @{ var='scratch-separada'; pre='scratch'; passos=@( @('scratch_separada','um_bit',0,0,$N) ) },
  @{ var='real-unica';       pre='real';    passos=@( @('real_unica','um_bit',0,0,$N) ) },
  @{ var='real-separada';    pre='real';    passos=@( @('real_separada','um_bit',0,0,$N) ) }
)
Write-Host "Perguntas rapidas (vao para o contexto.txt):"
$ctx = [ordered]@{}
$ctx['data'] = (Get-Date -Format 'yyyy-MM-dd HH:mm')
$ctx['ciclo_OB1_ms'] = Read-Host 'Tempo de ciclo do OB1 no 1515 (TIA, online; "nao sei" vale)'
$ctx['TIA_online_durante'] = Read-Host 'TIA online/observando algum DB durante a rodada? (s/n)'
$ctx['PC_ao_1515'] = Read-Host 'PC BT2 ligado ao 1515 direto ou por switch?'
$ctx['outras_conexoes_S7'] = Read-Host 'Outras conexoes S7 no 1515 agora (IHM, outro PC, TIA)? (descreva ou "nao sei")'
try { $ctx['nodered_versao'] = (Invoke-RestMethod -Uri "$NodeRed/settings").version } catch { $ctx['nodered_versao'] = 'nao consegui ler (adminAuth?)' }
try { $ctx['modulos_s7'] = ((Invoke-RestMethod -Uri "$NodeRed/nodes" -Headers @{Accept='application/json'}) | Where-Object { $_.module -like '*s7*' } | ForEach-Object { "$($_.module) $($_.version)" } | Select-Object -Unique) -join '; ' } catch { $ctx['modulos_s7'] = 'nao consegui ler: veja Menu > Gerenciar paleta' }
foreach ($g in $grupos) {
  if ($So -and ($So -notcontains $g.var)) { continue }
  if ($g.pre -eq 'real') { Confirma-Real }
  Write-Host "`n=== Importe no Node-RED SO a aba: diag-perda-bit-$($g.var)-v0.2.json (Menu > Importar > Selecionar arquivo), de Deploy ==="
  Read-Host 'Feito? (Enter)'
  foreach ($p in $g.passos) { Rodada $g.var $p[0] $p[1] $p[2] $p[3] $p[4] }
  Write-Host "`n=== Agora APAGUE a aba 'Diag perda de bit ($($g.var -replace '-',', '))' e de Deploy ==="
  Read-Host 'Feito? (Enter)'
}
$ctx['observacao'] = Read-Host 'Alguma observacao (erro na tela, chave que estalou, conexao recusada...)?'
$cx = Join-Path $Pasta 'contexto.txt'; ($ctx.GetEnumerator() | ForEach-Object { "$($_.Key): $($_.Value)" }) | Set-Content -Path $cx -Encoding UTF8; $arquivos += $cx
$zip = Join-Path $Pasta ("diag_perda_bit_{0}.zip" -f (Get-Date -Format 'yyyyMMdd_HHmm'))
Compress-Archive -Path $arquivos -DestinationPath $zip
Write-Host "`nPRONTO. Mande este arquivo: $zip"
