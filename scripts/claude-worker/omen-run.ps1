# La corrida de la OMEN 15 que contesta preguntas con el plan de Claude (docs/analytics/CLAUDE_OMEN15.md).
# La tarea `Cambio-Claude-Preguntas` la lanza cada 5 minutos, desde un clon parcial del repo público:
#
#   conhost.exe --headless cmd.exe /d /s /c ""...\as-airau.cmd" powershell.exe ... -File <clon>\scripts\claude-worker\omen-run.ps1"
#
# as-airau.cmd le da la casa donde están las tres cuentas, el CLI y ~\.secrets\cambio-claude-work.token.
# Sin preguntas termina en un par de segundos y no escribe nada en el log. Una corrida por vez.
# Continue y no Stop: en PowerShell 5.1 un aviso de npm por stderr cortaría la corrida; deciden los códigos.
$ErrorActionPreference = 'Continue'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$work = Split-Path $repo -Parent
$log = Join-Path $work 'worker.log'

function Write-Log([string]$line) {
  Add-Content -Path $log -Value "$((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss')) $line" -Encoding utf8
}

$mutex = New-Object System.Threading.Mutex($false, 'Global\cambio-claude-worker')
if (-not $mutex.WaitOne(0)) { exit 0 }
try {
  if ((Test-Path $log) -and ((Get-Item $log).Length -gt 2MB)) {
    Get-Content $log -Tail 3000 | Set-Content "$log.tmp" -Encoding utf8
    Move-Item "$log.tmp" $log -Force
  }

  # El código nuevo entra a lo sumo una hora después. Sin red, sigue con el que tiene.
  $fetched = Join-Path $repo '.git\FETCH_HEAD'
  if (-not (Test-Path $fetched) -or (Get-Item $fetched).LastWriteTime -lt (Get-Date).AddHours(-1)) {
    & git -C $repo fetch --quiet origin main 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { & git -C $repo reset --quiet --hard origin/main 2>&1 | Out-Null } else { Write-Log 'git fetch falló: sigo con la copia que hay' }
  }

  $package = Join-Path $PSScriptRoot 'package.json'
  $stamp = Join-Path $work 'deps.sha'
  $hash = (Get-FileHash $package -Algorithm SHA256).Hash
  $modules = Join-Path $PSScriptRoot 'node_modules'
  if (-not (Test-Path $modules) -or -not (Test-Path $stamp) -or (Get-Content $stamp -TotalCount 1).Trim() -ne $hash) {
    # npm.cmd y no npm: npm.ps1 vuelve a evaluar la línea en su propio ámbito y pierde las variables de acá.
    Push-Location $PSScriptRoot
    try { & npm.cmd install --omit=dev --no-audit --no-fund --no-package-lock 2>&1 | Out-Null } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "npm install exit $LASTEXITCODE" }
    Set-Content $stamp $hash -Encoding ascii
    Write-Log 'dependencias instaladas'
  }

  # classes/ no tiene node_modules en este clon: encuentra las dependencias por acá.
  $env:NODE_PATH = $modules
  Push-Location $PSScriptRoot
  try {
    & node --import tsx run.ts 2>&1 | ForEach-Object { Write-Log "$_" }
    $code = $LASTEXITCODE
  } finally { Pop-Location }
  exit $code
} catch {
  Write-Log "error: $($_.Exception.Message)"
  exit 1
} finally {
  $mutex.ReleaseMutex()
}
