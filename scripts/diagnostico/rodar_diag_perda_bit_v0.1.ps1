# rodar_diag_perda_bit_v0.1.ps1 - roda UMA rodada do diagnostico de perda de bit e salva os CSV (Windows PowerShell 5.1).
# SO BANCADA, carga de potencia DESACOPLADA. NAO usar no PC de producao. Nao grava IP/senha: o endereco do Node-RED vem do parametro.
# Exemplo (na pasta C:\bt2_diag):
#   .\rodar_diag_perda_bit_v0.1.ps1 -Variante scratch-unica -Rotulo scratch_unica -N 150
# Variantes: scratch-unica | scratch-separada | real-unica | real-separada (o fluxo correspondente precisa estar importado e implantado).
param(
  [Parameter(Mandatory=$true)][ValidateSet('scratch-unica','scratch-separada','real-unica','real-separada')][string]$Variante,
  [string]$Rotulo = $Variante, [int]$N = 150, [int]$IntervaloMs = 3000, [int]$JitterMs = 250, [int]$JanelaMs = 2000,
  [ValidateSet('um_bit','mesmo_byte','bytes_diferentes')][string]$Padrao = 'um_bit', [int]$Byte = 0, [int]$Bit = 0,
  [string]$NodeRed = 'http://localhost:1880', [string]$Pasta = (Get-Location).Path
)
$ErrorActionPreference = 'Stop'
$base = "$NodeRed/api/diag/perda-bit/$Variante"
if ($Variante -like 'real*') {
  $ok = Read-Host 'Variante REAL escreve nos CbLigar1..16 do DB3000. Carga DESACOPLADA e OK do Reginaldo? (digite SIM)'
  if ($ok -ne 'SIM') { Write-Host 'Cancelado.'; exit 1 }
}
$corpo = @{ n=$N; intervaloMs=$IntervaloMs; jitterMs=$JitterMs; janelaMs=$JanelaMs; padrao=$Padrao; byte=$Byte; bit=$Bit; rotulo=$Rotulo } | ConvertTo-Json
$r = Invoke-RestMethod -Method Post -Uri "$base/iniciar" -ContentType 'application/json' -Body $corpo
Write-Host ("Iniciada. Duracao estimada: {0} s. Ctrl+C aqui NAO para a rodada; use POST $base/parar" -f $r.duracaoEstimadaS)
do { Start-Sleep -Seconds 5; $s = Invoke-RestMethod -Uri "$base/status"; Write-Host ("  {0}/{1} escritas  perda={2}" -f $s.feitas, $s.previstas, $(if ($s.resumo) { $s.resumo.taxaPerdidaPct } else { '...' })) } while ($s.rodando)
$e = Join-Path $Pasta "${Rotulo}_escritas.csv"; $l = Join-Path $Pasta "${Rotulo}_leituras.csv"
Invoke-WebRequest -Uri "$base/csv?tipo=escritas" -OutFile $e -UseBasicParsing
Invoke-WebRequest -Uri "$base/csv?tipo=leituras" -OutFile $l -UseBasicParsing
Write-Host "Salvos: $e  e  $l"
$s.resumo.total | Format-List
