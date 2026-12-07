# Carga o cambia el token de GitHub del ejecutor diario sin mostrarlo, y lo prueba antes de guardarlo.
# En el mini PC:  powershell -ExecutionPolicy Bypass -File credenciales.ps1
# Enter en blanco deja el que ya está. Permisos del token: docs/seo/daily-improvement-agent.md.
$ErrorActionPreference = 'Stop'
$Base = 'C:\Servidor\Agentes'
$Archivo = "$Base\agente.env"

$valores = [ordered]@{}
if (Test-Path $Archivo) {
    Get-Content $Archivo | Where-Object { $_ -match '^([A-Z_]+)=(.+)$' } | ForEach-Object { $valores[$Matches[1]] = $Matches[2] }
}

function Pedir([string]$nombre, [string]$ayuda) {
    $seguro = Read-Host "$nombre ($ayuda)" -AsSecureString
    $texto = [Net.NetworkCredential]::new('', $seguro).Password.Trim()
    if ($texto) { $valores[$nombre] = $texto }
}

Pedir 'GH_TOKEN' 'token fino de GitHub, sólo cambio-uruguay'

if ($valores['GH_TOKEN']) {
    $env:GH_TOKEN = $valores['GH_TOKEN']
    $permiso = gh api repos/eduair94/cambio-uruguay --jq '.permissions.push'
    Remove-Item Env:\GH_TOKEN
    if ($permiso -ne 'true') { throw 'El token de GitHub no puede escribir en cambio-uruguay: no se guardó nada.' }
    'GitHub: bien.'
}

$lineas = $valores.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }
[IO.File]::WriteAllLines($Archivo, [string[]]$lineas)
"Guardado en $Archivo."
