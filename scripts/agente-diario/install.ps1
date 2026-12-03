# Instala o actualiza el ejecutor diario en el mini PC. Idempotente. En PowerShell de administrador:
#   powershell -ExecutionPolicy Bypass -File install.ps1            deja las tareas deshabilitadas
#   powershell -ExecutionPolicy Bypass -File install.ps1 -Activar   las habilita
# Las credenciales van a mano en $Base\agente.env. Ver docs/seo/daily-improvement-agent.md.
param([switch]$Activar)
$ErrorActionPreference = 'Stop'

$Base = 'C:\Servidor\Agentes'
$Repo = "$Base\cambio-uruguay"
$Node = (Get-Command node).Source

New-Item -ItemType Directory -Force $Base, "$Base\cli", "$Base\logs" | Out-Null
# Adentro van las credenciales: sólo el usuario que corre las tareas y SYSTEM.
icacls $Base /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null

npm install --prefix "$Base\cli" --no-audit --no-fund '@anthropic-ai/claude-code@latest' 'chrome-devtools-mcp@latest'
if ($LASTEXITCODE) { throw 'npm install falló' }
# npm 12 no corre el postinstall, que es el que copia el ejecutable de Claude Code.
$Claude = "$Base\cli\node_modules\@anthropic-ai\claude-code"
node "$Claude\install.cjs"
& "$Claude\bin\claude.exe" --version
if ($LASTEXITCODE) { throw 'Claude Code no arranca' }

if (-not (Test-Path "$Repo\.git")) {
    git clone -c core.autocrlf=false -c core.longpaths=true https://github.com/eduair94/cambio-uruguay.git $Repo
    if ($LASTEXITCODE) { throw 'git clone falló' }
}
git -C $Repo config user.name 'eduair94'
git -C $Repo config user.email '49965850+eduair94@users.noreply.github.com'

# S4U: corre sin ventana y sin guardar la contraseña; Limited: sin permisos de administrador.
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType S4U -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 12) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
foreach ($tarea in @(@{ Modo = 'pagina'; Hora = '03:00' }, @{ Modo = 'mejora'; Hora = '13:00' })) {
    $nombre = "Agente-Cambio-$($tarea.Modo)"
    $accion = New-ScheduledTaskAction -Execute $Node -Argument "scripts\agente-diario\runner.mjs --modo=$($tarea.Modo)" -WorkingDirectory $Repo
    Register-ScheduledTask -Force -TaskName $nombre -Action $accion -Principal $principal -Settings $settings `
        -Trigger (New-ScheduledTaskTrigger -Daily -At $tarea.Hora) -Description 'Ejecutor diario de mejoras de cambio-uruguay' | Out-Null
    if (-not $Activar) { Disable-ScheduledTask -TaskName $nombre | Out-Null }
    "$nombre $($tarea.Hora): $((Get-ScheduledTask -TaskName $nombre).State)"
}
