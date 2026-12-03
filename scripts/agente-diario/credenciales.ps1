# Carga o cambia una credencial del ejecutor diario sin mostrarla, y la prueba antes de guardarla.
# En el mini PC:  powershell -ExecutionPolicy Bypass -File credenciales.ps1
# Enter en blanco deja la que ya está. Qué es cada una: docs/seo/daily-improvement-agent.md.
$ErrorActionPreference = 'Stop'
$Base = 'C:\Servidor\Agentes'
$Archivo = "$Base\agente.env"
$Claude = "$Base\cli\node_modules\@anthropic-ai\claude-code\bin\claude.exe"

$valores = [ordered]@{}
if (Test-Path $Archivo) {
    Get-Content $Archivo | Where-Object { $_ -match '^([A-Z_]+)=(.+)$' } | ForEach-Object { $valores[$Matches[1]] = $Matches[2] }
}

function Pedir([string]$nombre, [string]$ayuda) {
    $seguro = Read-Host "$nombre ($ayuda)" -AsSecureString
    $texto = [Net.NetworkCredential]::new('', $seguro).Password.Trim()
    if ($texto) { $valores[$nombre] = $texto }
}

Pedir 'CLAUDE_CODE_OAUTH_TOKEN' 'lo que imprime: claude setup-token'
Pedir 'GH_TOKEN' 'token fino de GitHub, sólo cambio-uruguay'

if ($valores['GH_TOKEN']) {
    $env:GH_TOKEN = $valores['GH_TOKEN']
    $permiso = gh api repos/eduair94/cambio-uruguay --jq '.permissions.push'
    Remove-Item Env:\GH_TOKEN
    if ($permiso -ne 'true') { throw 'El token de GitHub no puede escribir en cambio-uruguay: no se guardó nada.' }
    'GitHub: bien.'
}
if ($valores['CLAUDE_CODE_OAUTH_TOKEN']) {
    $env:CLAUDE_CODE_OAUTH_TOKEN = $valores['CLAUDE_CODE_OAUTH_TOKEN']
    $respuesta = 'Contestá sólo: listo' | & $Claude -p --model claude-haiku-5-5 --permission-mode dontAsk
    $codigo = $LASTEXITCODE
    Remove-Item Env:\CLAUDE_CODE_OAUTH_TOKEN
    if ($codigo) { throw "Claude no aceptó el token: no se guardó nada. $respuesta" }
    'Claude: bien.'
}

$lineas = $valores.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }
[IO.File]::WriteAllLines($Archivo, [string[]]$lineas)
"Guardado en $Archivo."
