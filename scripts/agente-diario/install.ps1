# Instala o actualiza el ejecutor diario en el mini PC. Idempotente. En PowerShell de administrador:
#   powershell -ExecutionPolicy Bypass -File install.ps1
# Las dos tareas diarias se crean UNA vez en Claude Desktop. Ver docs/seo/daily-improvement-agent.md.
$ErrorActionPreference = 'Stop'

$Base = 'C:\Servidor\Agentes'
$Repo = "$Base\cambio-uruguay"
$Node = (Get-Command node).Source

New-Item -ItemType Directory -Force $Base, "$Base\bin", "$Base\cli", "$Base\logs" | Out-Null
# Adentro van las credenciales: sólo el usuario que corre las tareas y SYSTEM.
icacls $Base /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null

npm install --prefix "$Base\cli" --no-audit --no-fund '@anthropic-ai/claude-code@latest' 'chrome-devtools-mcp@latest'
if ($LASTEXITCODE) { throw 'npm install falló' }
# npm 12 no corre el postinstall, que es el que copia el ejecutable de Claude Code. Acá sólo se usa
# para registrar el navegador: las corridas son de Claude Desktop.
$Claude = "$Base\cli\node_modules\@anthropic-ai\claude-code"
node "$Claude\install.cjs"

if (-not (Test-Path "$Repo\.git")) {
    git clone -c core.autocrlf=false -c core.longpaths=true https://github.com/eduair94/cambio-uruguay.git $Repo
    if ($LASTEXITCODE) { throw 'git clone falló' }
}
git -C $Repo config user.name 'eduair94'
git -C $Repo config user.email '49965850+eduair94@users.noreply.github.com'
# La copia que corre vive fuera del clon; `preparar` la renueva desde main en cada corrida.
Copy-Item "$PSScriptRoot\*" "$Base\bin" -Force

# Lo que la tarea puede hacer sin preguntar, sólo en esta carpeta (.claude está en .gitignore).
# Publicar es cosa del script: `git push` y `gh` quedan negados para el agente.
# Una sesión de Claude Desktop ve además los conectores de la cuenta y las herramientas que manejan el Chrome
# y el escritorio del dueño: el ejecutor lee páginas ajenas, así que no tiene por qué alcanzarlos.
$ajenos = @(
    'mcp__f2ff80db-32ce-4248-b9bd-1b765ec9b839'   # Gmail
    'mcp__35ce93b7-0b5c-4f90-9b6e-b3a1f883b7e6'   # Composio
    'mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c'   # Claude Docs
    'mcp__claude_ai_Gmail', 'mcp__claude_ai_Composio', 'mcp__claude_ai_Claude_Docs'
    'mcp__claude-in-chrome', 'mcp__chrome-servidor', 'mcp__computer-use', 'mcp__remote-devices', 'mcp__terminal', 'mcp__scheduled-tasks'
)
New-Item -ItemType Directory -Force "$Repo\.claude" | Out-Null
$permisos = @{
    permissions = @{
        allow                 = @('Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'mcp__navegador')
        deny                  = @('Bash(git push:*)', 'Bash(gh:*)', 'Read(//c/Servidor/Agentes/agente.env)', 'Read(//c/Servidor/Agentes/plan_ed25519)') + $ajenos
        additionalDirectories = @("$Base\contexto", "$Base\bin")
    }
}
[IO.File]::WriteAllText("$Repo\.claude\settings.local.json", ($permisos | ConvertTo-Json -Depth 5))

# Un Chrome propio, sin ventana y sin sesiones, registrado sólo para esta carpeta.
# Se identifica: el WAF del sitio desafía a todo lo que diga HeadlessChrome.
$Agente = 'Mozilla/5.0 (compatible; CambioUruguayBot/1.0; ejecutor-diario)'
Push-Location $Repo
$ErrorActionPreference = 'Continue'
& "$Claude\bin\claude.exe" mcp remove -s local navegador 2>&1 | Out-Null
& "$Claude\bin\claude.exe" mcp add -s local navegador -- $Node "$Base\cli\node_modules\chrome-devtools-mcp\out\Default\gen\src\bin\chrome-devtools-mcp.js" --headless --isolated "--chromeArg=--user-agent=$Agente"
$registrado = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
Pop-Location
if ($registrado) { throw 'no se pudo registrar el navegador' }

# Claude Desktop tiene que estar abierto para que sus tareas corran.
$abrir = 'if (-not (Get-Process claude -ErrorAction SilentlyContinue | Where-Object Path -like "*WindowsApps*")) { Start-Process "shell:AppsFolder\Claude_pzs8sxrjxfjjc!Claude" }'
[IO.File]::WriteAllText("$Base\bin\abrir-claude.ps1", $abrir)
$opciones = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$visible = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -Force -TaskName 'Agente-AbrirClaude' -Principal $visible -Settings $opciones `
    -Action (New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"C:\Servidor\oculto.vbs`" `"$Base\bin\abrir-claude.ps1`"") `
    -Trigger (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 10)) | Out-Null

# Si una tarea del día no terminó (app cerrada, sin sesión o sin cupo), avisa por Telegram.
$oculto = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType S4U -RunLevel Limited
Register-ScheduledTask -Force -TaskName 'Agente-Vigilar' -Principal $oculto -Settings $opciones `
    -Action (New-ScheduledTaskAction -Execute $Node -Argument "$Base\bin\runner.mjs vigilar" -WorkingDirectory $Base) `
    -Trigger (New-ScheduledTaskTrigger -Daily -At '20:00') | Out-Null

# Las de la versión anterior, que lanzaban Claude Code con un token propio.
'Agente-Cambio-pagina', 'Agente-Cambio-mejora', 'Agente-Cambio-prueba' | ForEach-Object { Unregister-ScheduledTask -TaskName $_ -Confirm:$false -ErrorAction SilentlyContinue }
Get-ScheduledTask 'Agente-*' | ForEach-Object { "$($_.TaskName): $($_.State)" }
