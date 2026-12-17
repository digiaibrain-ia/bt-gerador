#!/usr/bin/env python3
"""Gera totem/dist/pacote_totem_offline_v1.1.zip: tudo para instalar o totem SEM internet (pen drive).
Conteudo: app do totem + Node.js portatil (zip oficial, SHA-256 conferido) + PM2 ja instalado (pure JS) + scripts de instalacao (.cmd/.ps1).
Precisa de internet SO aqui, na hora de gerar (nunca no PC touch). Uso: python3 scripts/pacote/gerar_pacote_totem_offline_v1.1.py [--arch x64|x86]"""
import zipfile, pathlib, re, sys, subprocess, urllib.request, hashlib, shutil, os
R = pathlib.Path(__file__).resolve().parents[2]; T = R/'totem'
NODE = '22.23.5'; ARCH = sys.argv[sys.argv.index('--arch')+1] if '--arch' in sys.argv else 'x64'
CACHE = T/'dist'/'cache'; CACHE.mkdir(parents=True, exist_ok=True)
nome = f'node-v{NODE}-win-{ARCH}.zip'; base = f'https://nodejs.org/dist/v{NODE}/'
def baixa(u, d):
    if not d.exists(): urllib.request.urlretrieve(u, d)
baixa(base+nome, CACHE/nome); baixa(base+'SHASUMS256.txt', CACHE/'SHASUMS256.txt')
esperado = [l.split()[0] for l in (CACHE/'SHASUMS256.txt').read_text().splitlines() if l.endswith(' '+nome)][0]
real = hashlib.sha256((CACHE/nome).read_bytes()).hexdigest()
if esperado != real: sys.exit('SHA-256 do Node nao confere')
pm2dir = CACHE/'pm2lib'
if not (pm2dir/'node_modules'/'pm2').exists():
    pm2dir.mkdir(parents=True, exist_ok=True); (pm2dir/'package.json').write_text('{"name":"pm2lib","version":"1.0.0","private":true}')
    subprocess.check_call(['npm','install','pm2','--omit=dev','--omit=optional','--no-audit','--no-fund','--loglevel=error'], cwd=pm2dir)
pm2ver = subprocess.check_output(['node','-p',"require('pm2/package.json').version"], cwd=pm2dir).decode().strip()

subprocess.check_call([sys.executable, str(R/'scripts/totem/gera_config_embutida.py')])   # copia embutida do JSON (pre-visualizacao)
crlf = lambda s: s.replace('\r\n','\n').replace('\n','\r\n')
INSTALAR_CMD = '@echo off\nrem Clique com o botao direito > Executar como administrador\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar_totem.ps1"\npause\n'
INSTALAR_PS1 = r'''$ErrorActionPreference = 'Stop'
$origem = Split-Path -Parent $MyInvocation.MyCommand.Path
$dest = 'C:\BT2\totem'
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Write-Host 'ERRO: feche e abra o INSTALAR.cmd com botao direito > Executar como administrador.' -ForegroundColor Red; exit 1 }
Write-Host "Instalando o totem em $dest (sem internet)"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$node = Join-Path $dest 'node\node.exe'
$pm2js = Join-Path $dest 'pm2lib\node_modules\pm2\bin\pm2'
if ((Test-Path $node) -and (Test-Path $pm2js)) { $env:PM2_HOME = Join-Path $dest 'pm2home'; & $node $pm2js stop totem-bt2 2>$null | Out-Null }
foreach ($p in 'servidor','public','pm2','config') { Copy-Item -Recurse -Force (Join-Path $origem "app\$p") $dest }
Copy-Item -Force (Join-Path $origem 'app\LEIA-ME.md') $dest
if (-not (Test-Path $node)) {
  Write-Host 'Descompactando o Node.js portatil...'
  Expand-Archive -Path (Join-Path $origem 'runtime\@@NODEZIP@@') -DestinationPath $dest -Force
  Rename-Item (Join-Path $dest '@@NODEDIR@@') 'node'
}
Write-Host 'Copiando o PM2...'
Copy-Item -Recurse -Force (Join-Path $origem 'runtime\pm2lib') $dest
$envf = Join-Path $dest 'totem.env'
if (-not (Test-Path $envf)) {
  Copy-Item (Join-Path $dest 'config\totem.env.example') $envf
  Write-Host 'Abrindo o totem.env: troque <preencher> pelo endereco do PC BT2 (http://IP:1880), salve e feche.'
  Start-Process notepad.exe $envf -Wait
}
if ((Get-Content $envf -Raw) -match '<preencher>') { Write-Host 'AVISO: o BT2_ALVO ainda esta com <preencher>. A tela abre, mas sem comunicacao com o PC BT2.' -ForegroundColor Yellow }
$cmds = @{
 'iniciar-totem.cmd' = "@echo off`r`nset PM2_HOME=$dest\pm2home`r`nset PATH=$dest\node;%PATH%`r`ncd /d $dest`r`nnode pm2lib\node_modules\pm2\bin\pm2 startOrRestart pm2\ecosystem.totem.config.js`r`n";
 'parar-totem.cmd'   = "@echo off`r`nset PM2_HOME=$dest\pm2home`r`nset PATH=$dest\node;%PATH%`r`ncd /d $dest`r`nnode pm2lib\node_modules\pm2\bin\pm2 stop totem-bt2`r`npause`r`n";
 'status-totem.cmd'  = "@echo off`r`nset PM2_HOME=$dest\pm2home`r`nset PATH=$dest\node;%PATH%`r`ncd /d $dest`r`nnode pm2lib\node_modules\pm2\bin\pm2 status`r`nnode pm2lib\node_modules\pm2\bin\pm2 logs totem-bt2 --lines 20 --nostream`r`npause`r`n";
 'quiosque-totem.cmd'= "@echo off`r`nstart `"`" msedge --kiosk http://127.0.0.1:8088 --edge-kiosk-type=fullscreen --no-first-run --user-data-dir=$dest\edge-perfil`r`n"
}
foreach ($k in $cmds.Keys) { Set-Content -Path (Join-Path $dest $k) -Value $cmds[$k] -Encoding ASCII }
schtasks /Create /TN 'TotemBT2' /TR "$dest\iniciar-totem.cmd" /SC ONLOGON /RL HIGHEST /F | Out-Null
Write-Host 'Iniciando o totem...'
& cmd.exe /c "$dest\iniciar-totem.cmd"
Write-Host ''
Write-Host 'PRONTO. Teste: abra o Edge em http://127.0.0.1:8088' -ForegroundColor Green
Write-Host "Quiosque (tela cheia): $dest\quiosque-totem.cmd"
'''.replace('@@NODEZIP@@', nome).replace('@@NODEDIR@@', nome[:-4])
LEIA = f'''# Totem BT2 — instalação OFFLINE (pen drive) — pacote v1.1

Não precisa de internet no PC touch. Tudo vem neste pacote: Node.js {NODE} (portátil, {ARCH}), PM2 {pm2ver} e o totem.
**Não altera o PC BT2, o PLC nem o Node-RED.** Carga de potência sempre DESACOPLADA em teste.

## Só ver a tela (sem instalar nada)
Abra `app\\public\\index.html` no navegador: aparece em modo **pré-visualização** (cronômetros, tensão e dados do ensaio funcionam; sem comunicação com o PC BT2).

## Instalar (PC touch)
1. Copie a pasta/zip deste pacote para o pen drive, e do pen drive para o PC touch (ex.: `C:\\Users\\<usuario>\\Downloads`). Se for .zip: botão direito > **Extrair tudo**.
2. Dentro da pasta extraída, botão direito em **INSTALAR.cmd** > **Executar como administrador**.
3. Abre o Bloco de Notas com o `totem.env`: troque `<preencher>` por `http://IP-DO-PC-BT2:1880` (o IP vem da TI). Salve e feche.
4. Ao terminar aparece "PRONTO". Abra o Edge em `http://127.0.0.1:8088`: as linhas BC 56 e BC 400 devem mostrar "lendo o PLC".

## Depois de instalado (pasta `C:\\BT2\\totem`)
- `status-totem.cmd` — mostra se está rodando e as últimas linhas do log.
- `parar-totem.cmd` — para o servidor.
- `iniciar-totem.cmd` — inicia (também roda sozinho ao entrar no Windows; tarefa "TotemBT2").
- `quiosque-totem.cmd` — abre o Edge em tela cheia no totem. Sair do quiosque: **Alt+F4** (com teclado).
- Quiosque automático ao ligar o PC (só quando a tela estiver validada): copie `quiosque-totem.cmd` para a pasta `shell:startup` (Win+R, digite `shell:startup`).

## Chaves no PLC de ensaio (1 bit por chave)
Um DB por banco, um bit por chave: **DB3950** (BC56) e **DB3960** (BC400), arquivos na pasta `plc\\` deste pacote. Tocar na chave liga/desliga o bit; a chave só fica verde quando o PLC devolve o bit.
1. **PLC (TIA):** importar `plc\\db3950_TotemBC56_v0.2.db` e `plc\\db3960_TotemBC400_v0.2.db` (fontes externas > gerar blocos), acesso otimizado **desligado**, PUT/GET ligado na CPU, compilar e carregar. Não precisa de FB nem de OB.
2. **Tanca:** `INSTALAR_NODERED.cmd` (botão direito > administrador; baixa o Node-RED e o nó S7, precisa de internet só nesta hora) e informar o IP do PLC de ensaio em `PLC_TOTEM_IP` (`C:\\BT2\\totem\\totem.env`).
3. **No totem:** ⚙ Chaves > Rota dos sinais > **PLC de ensaio**. O selo mostra "PLC DE ENSAIO · DB 3950 / 3960".
Para voltar a só animação: Rota dos sinais > Simulação.

## Atualizar para uma versão nova
Rode o INSTALAR.cmd do pacote novo (como administrador). Ele mantém o seu `totem.env`.

## Se algo falhar
- "sem resposta" / erro 502: PC BT2 desligado, IP errado no `totem.env` ou sem rede. Corrija o arquivo e rode `iniciar-totem.cmd`.
- Windows não achou o Edge: use `quiosque-totem.cmd` somente se `msedge` abrir pelo menu Iniciar.
- Nada abre: rode `status-totem.cmd` e me envie a tela.
- Rede: o PC touch precisa alcançar só a porta 1880 do PC BT2 (a TI libera). O PC BT2 deve ter IP fixo.
- Evitar que o Windows durma (PowerShell admin): `powercfg /change standby-timeout-ac 0` · `powercfg /change monitor-timeout-ac 0` · `powercfg /change hibernate-timeout-ac 0`
'''
NR_CMD = '@echo off\nrem Clique com o botao direito > Executar como administrador. Precisa de internet SO nesta etapa.\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar_nodered_totem.ps1"\npause\n'
NR_PS1 = r"""$ErrorActionPreference = 'Stop'
$origem = Split-Path -Parent $MyInvocation.MyCommand.Path
$dest = 'C:\BT2\totem'
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Write-Host 'ERRO: clique com o botao direito em INSTALAR_NODERED.cmd > Executar como administrador.' -ForegroundColor Red; exit 1 }
$node = Join-Path $dest 'node\node.exe'
if (-not (Test-Path $node)) { Write-Host 'ERRO: rode antes o INSTALAR.cmd (instala o totem e o Node.js portatil).' -ForegroundColor Red; exit 1 }
$env:PATH = "$dest\node;$env:PATH"
New-Item -ItemType Directory -Force -Path "$dest\nodered\userdir" | Out-Null
Write-Host 'Instalando o Node-RED do totem (precisa de internet; leva alguns minutos)...'
& "$dest\node\npm.cmd" install --prefix "$dest\nodered" node-red@5.0.9 node-red-contrib-s7@3.1.3 --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Write-Host 'ERRO: o npm nao conseguiu baixar. Confira a internet do Tanca e rode de novo.' -ForegroundColor Red; exit 1 }
Copy-Item -Force (Join-Path $origem 'nodered\flows.json') "$dest\nodered\userdir\flows.json"
Copy-Item -Force (Join-Path $origem 'nodered\settings.js') "$dest\nodered\userdir\settings.js"
Copy-Item -Recurse -Force (Join-Path $origem 'app\pm2') $dest
$envf = Join-Path $dest 'totem.env'
if (-not (Test-Path $envf)) { Copy-Item (Join-Path $origem 'app\config\totem.env.example') $envf }
$c = Get-Content $envf -Raw
if ($c -notmatch 'TOTEM_NR_ALVO') { Add-Content $envf "`r`nTOTEM_NR_ALVO=http://127.0.0.1:1880" }
if ($c -notmatch 'PLC_TOTEM_IP') { Add-Content $envf "`r`nPLC_TOTEM_IP=<preencher>" }
if ((Get-Content $envf -Raw) -match 'PLC_TOTEM_IP=<preencher>') {
  Write-Host 'Abrindo o totem.env: troque <preencher> de PLC_TOTEM_IP pelo IP do PLC de ensaio. Salve e feche.'
  Start-Process notepad.exe $envf -Wait
}
Write-Host 'Reiniciando o totem...'
& cmd.exe /c "$dest\iniciar-totem.cmd"
Write-Host ''
Write-Host 'PRONTO. No totem: Chaves > Rota dos sinais > PLC de ensaio. Confira com status-totem.cmd (totem-bt2 e totem-nodered online).' -ForegroundColor Green
"""

out = T/'dist'/'pacote_totem_offline_v1.1.zip'
ip = re.compile(r'\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b')
app = sorted(p for p in (T/'public').rglob('*') if p.is_file())
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for f in app:
        if ip.search(f.read_text(encoding='utf-8').replace('127.0.0.1','')): sys.exit('IP em '+str(f))
        z.write(f, 'app/'+str(f.relative_to(T)))
    for f, d in [(T/'servidor/totem-server.js','app/servidor/totem-server.js'), (T/'pm2/ecosystem.totem.config.js','app/pm2/ecosystem.totem.config.js'),
                 (R/'config/totem.env.example','app/config/totem.env.example'), (T/'LEIA-ME.md','app/LEIA-ME.md')]:
        z.write(f, d)
    z.write(R/'nodered/flows/bt2/totem-bits-api-v0.2.json', 'nodered/flows.json'); z.write(T/'nodered/settings.js', 'nodered/settings.js')
    for f in sorted((R/'plc/bt2/totem_chaves_bit_v0.2').glob('*.db')): z.write(f, 'plc/' + f.name)
    z.writestr('INSTALAR_NODERED.cmd', crlf(NR_CMD)); z.writestr('instalar_nodered_totem.ps1', crlf(NR_PS1))
    z.writestr('INSTALAR.cmd', crlf(INSTALAR_CMD)); z.writestr('instalar_totem.ps1', crlf(INSTALAR_PS1)); z.writestr('LEIA-ME_INSTALACAO_OFFLINE.md', LEIA)
    z.write(CACHE/nome, 'runtime/'+nome)
    for f in sorted(pm2dir.rglob('*')):
        if f.is_file() and 'package-lock' not in f.name: z.write(f, 'runtime/pm2lib/'+str(f.relative_to(pm2dir)))
print('Gerado:', out.relative_to(R), round(out.stat().st_size/1e6,1), 'MB | Node', NODE, ARCH, '| PM2', pm2ver)
