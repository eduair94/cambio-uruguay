# One-time setup of the TikTok collector on the OMEN 15 (docs/app/TIKTOK_DEMAND.md). Idempotent:
# run it again to repair. Leaves the ingest token alone: copy it to ~\.secrets\tiktok-ingest.token
# separately (owner-only ACL), never through the repo.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File omen-setup.ps1 [-Work C:\Servidor\tiktok-demand]
param([string]$Work = 'C:\Servidor\tiktok-demand')
$ErrorActionPreference = 'Stop'
$repo = Join-Path $Work 'repo'
New-Item -ItemType Directory -Force -Path $Work | Out-Null

if (-not (Test-Path (Join-Path $repo '.git'))) {
  # Sparse and blobless: the collector needs classes/, tiktok-mcp/ and this folder, not the app.
  & git clone --quiet --filter=blob:none --no-checkout https://github.com/eduair94/cambio-uruguay.git $repo
  if ($LASTEXITCODE -ne 0) { throw "git clone exit $LASTEXITCODE" }
}
Push-Location $repo
try {
  & git sparse-checkout set classes tiktok-mcp scripts/tiktok-demand
  & git checkout --quiet main
  & git pull --quiet --ff-only origin main
} finally { Pop-Location }

$runner = Join-Path $repo 'scripts\tiktok-demand\omen-run.ps1'
$action = New-ScheduledTaskAction -Execute 'conhost.exe' `
  -Argument "--headless powershell -NoProfile -ExecutionPolicy Bypass -File `"$runner`""
# Daily, and as soon as the box is on again when it was off at that hour: the queue only needs a
# reading per week, the daily run keeps reach fresh and a missed week from mattering.
$trigger = New-ScheduledTaskTrigger -Daily -At '06:30'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
  -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
# The real account name: over ssh USERDOMAIN reads WORKGROUP, which the scheduler cannot map.
# S4U runs the task with nobody logged on (it needs no password and reaches the internet).
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName 'TikTok-Demand-Collect' -Action $action -Trigger $trigger `
  -Settings $settings -Principal $principal -Force | Out-Null
Write-Output "TikTok-Demand-Collect registrada; clon en $repo"
