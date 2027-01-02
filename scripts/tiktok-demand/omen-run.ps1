# The OMEN 15's collector run. Two scheduled tasks run this file from one sparse clone of the public repo:
# `TikTok-Demand-Collect` (daily, collect.ts, docs/app/TIKTOK_DEMAND.md) and `TikTok-Video-Texts` (hourly,
# `-Entry texts.ts`, docs/app/VIDEO_PAGINAS.md):
#
#   conhost.exe --headless powershell -NoProfile -ExecutionPolicy Bypass -File <clone>\scripts\tiktok-demand\omen-run.ps1 [-Entry texts.ts]
#
# It updates the clone (PowerShell reads the whole script before running it, so pulling a new
# version of this file only takes effect next time), reinstalls tiktok-mcp's dependencies when its
# package.json changed, and posts what it reads. One run at a time (named mutex). The ingest token
# lives in ~\.secrets\tiktok-ingest.token on the box, never in the repo.
# Continue, not Stop: in Windows PowerShell 5.1 a native program's stderr line (an npm deprecation
# warning) becomes a terminating error under Stop. Exit codes decide instead.
param([ValidateSet('collect.ts', 'texts.ts')][string]$Entry = 'collect.ts')
$ErrorActionPreference = 'Continue'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$work = Split-Path $repo -Parent
$log = Join-Path $work 'collect.log'

function Write-Log([string]$line) {
  $stamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss')
  Add-Content -Path $log -Value "$stamp $line" -Encoding utf8
}

$mutex = New-Object System.Threading.Mutex($false, 'Global\cambio-tiktok-demand-collect')
# The hourly run gives way; the daily one waits for it, or it would lose its day.
$patience = if ($Entry -eq 'collect.ts') { [TimeSpan]::FromMinutes(15) } else { [TimeSpan]::Zero }
if (-not $mutex.WaitOne($patience)) { Write-Log "${Entry}: otra corrida en curso, salgo"; exit 0 }
try {
  # Keep the log bounded: the last 3000 lines are weeks of runs.
  if ((Test-Path $log) -and ((Get-Item $log).Length -gt 2MB)) {
    Get-Content $log -Tail 3000 | Set-Content "$log.tmp" -Encoding utf8
    Move-Item "$log.tmp" $log -Force
  }

  # srv's node for this box (default node here is too old for some tools); PATH otherwise.
  $nodeDirFile = 'C:\Servidor\Proyectos\.srv\node-dir.txt'
  if (Test-Path $nodeDirFile) {
    $nodeDir = (Get-Content $nodeDirFile -TotalCount 1).Trim()
    if ($nodeDir -and (Test-Path (Join-Path $nodeDir 'node.exe'))) { $env:PATH = "$nodeDir;$env:PATH" }
  }

  # ffmpeg for the Whisper fallback (the audio of a video without TikTok's transcript), when the
  # box has the static build there; without it the collector posts those videos without text.
  $ffmpegBin = 'C:\Servidor\tools\ffmpeg\bin'
  if (Test-Path (Join-Path $ffmpegBin 'ffmpeg.exe')) { $env:PATH = "$ffmpegBin;$env:PATH" }

  Push-Location $repo
  try {
    & git fetch --quiet origin main 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "git fetch exit $LASTEXITCODE" }
    & git reset --quiet --hard origin/main 2>&1 | Out-Null
    $head = (& git rev-parse --short HEAD).Trim()
  } finally { Pop-Location }

  $mcp = Join-Path $repo 'tiktok-mcp'
  $stampFile = Join-Path $work 'deps.sha'
  $depsHash = (Get-FileHash (Join-Path $mcp 'package.json') -Algorithm SHA256).Hash
  $installed = if (Test-Path $stampFile) { (Get-Content $stampFile -TotalCount 1).Trim() } else { '' }
  if ($installed -ne $depsHash -or -not (Test-Path (Join-Path $mcp 'node_modules'))) {
    Push-Location $mcp
    try {
      & npm install --omit=dev --no-audit --no-fund 2>&1 | Out-Null
      if ($LASTEXITCODE -ne 0) { throw "npm install exit $LASTEXITCODE" }
    } finally { Pop-Location }
    Set-Content $stampFile $depsHash -Encoding ascii
    Write-Log "dependencias reinstaladas ($head)"
  }

  # The shared readers in classes/ import cheerio: without a root node_modules here, they find
  # it through NODE_PATH in tiktok-mcp's own.
  $env:NODE_PATH = Join-Path $mcp 'node_modules'
  Push-Location $mcp
  try {
    $output = & node --import tsx "src/$Entry" 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
  } finally { Pop-Location }
  foreach ($line in $output) { Write-Log $line }
  Write-Log "fin $Entry ($head) exit=$code"
  exit $code
} catch {
  Write-Log "error: $($_.Exception.Message)"
  exit 1
} finally {
  $mutex.ReleaseMutex()
}
