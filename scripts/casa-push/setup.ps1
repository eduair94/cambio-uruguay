# Registra la tarea CasaPush en `servidor` (idempotente). push.mjs ya tiene que estar en $Dir.
#   powershell -NoProfile -ExecutionPolicy Bypass -File setup.ps1
param(
  [string]$Dir = 'C:\Servidor\Proyectos\casa-push',
  [string]$Node = 'C:\nvm4w\nodejs\node.exe'
)
$ErrorActionPreference = 'Stop'
$script = Join-Path $Dir 'push.mjs'
if (-not (Test-Path $script)) { throw "falta $script" }

$action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$Node`" `"$script`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date.AddMinutes(3) `
  -RepetitionInterval (New-TimeSpan -Minutes 10)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
# S4U: corre sin nadie con la sesión abierta y sin guardar una contraseña.
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName 'CasaPush' -Action $action -Trigger $trigger -Settings $settings `
  -Principal $principal -Force | Out-Null
Write-Output "CasaPush registrada: cada 10 minutos, $script"
