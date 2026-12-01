<#
.SYNOPSIS
  Crea una versión de prueba del kiosco en versiones/<Nombre>/ copiando el juego actual (index.html de la raíz)
  y la agrega a la lista del selector (versiones/versiones.json).

  La copia:
  - usa los sprites y el skin de la raíz (<base href="../../">), así no se duplican;
  - guarda su progreso aparte (cada clave de localStorage lleva el prefijo "v-<Nombre>:"),
    para que probar una versión no toque la partida de la original ni de otras versiones.

.EXAMPLE
  .\nueva-version.ps1 -Nombre vidas -Titulo "Con vidas" -Descripcion "Partidas con vidas." -Recomendada
#>
param(
    [Parameter(Mandatory)] [ValidatePattern('^[a-z0-9-]+$')] [string] $Nombre,
    [Parameter(Mandatory)] [string] $Titulo,
    [string] $Descripcion = '',
    [string] $Desde = '',          # otra versión como base (por defecto, la raíz)
    [switch] $Recomendada
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$destDir = Join-Path $PSScriptRoot $Nombre
if (Test-Path $destDir) { throw "Ya existe la versión '$Nombre'." }

$origen = if ($Desde) { Join-Path $PSScriptRoot "$Desde\index.html" } else { Join-Path $raiz 'index.html' }
$html = [IO.File]::ReadAllText($origen, [Text.Encoding]::UTF8)

# Si la base es otra versión, saco su cabecera de versión antes de poner la nueva
$html = [regex]::Replace($html, '(?s)<!-- VERSION-INICIO -->.*?<!-- VERSION-FIN -->\r?\n?', '')

$cabecera = @"
<!-- VERSION-INICIO -->
<base href="../../">
<script>
// Versión de prueba "$Nombre": progreso separado del resto
(function(){var P='v-${Nombre}:',S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem;
S.getItem=function(k){return g.call(this,P+k)};S.setItem=function(k,v){return s.call(this,P+k,v)};
S.removeItem=function(k){return r.call(this,P+k)};})();
</script>
<!-- VERSION-FIN -->
"@
$html = [regex]::Replace($html, '<meta charset="utf-8">\r?\n', { param($m) $m.Value + $cabecera + "`n" }, 1)
if ($html -notmatch 'VERSION-INICIO') { throw 'No encontré <meta charset="utf-8"> para insertar la cabecera.' }

New-Item -ItemType Directory -Force $destDir | Out-Null
[IO.File]::WriteAllText((Join-Path $destDir 'index.html'), $html, (New-Object Text.UTF8Encoding $false))

# Registro en la lista del selector
$jsonPath = Join-Path $PSScriptRoot 'versiones.json'
$lista = @()
if (Test-Path $jsonPath) { $lista = @([IO.File]::ReadAllText($jsonPath, [Text.Encoding]::UTF8) | ConvertFrom-Json | ForEach-Object { $_ }) }   # ForEach desarma el arreglo (PowerShell 5.1)
if ($Recomendada) { foreach ($v in $lista) { $v.recomendada = $false } }
$lista += [pscustomobject]@{
    id          = $Nombre
    titulo      = $Titulo
    descripcion = $Descripcion
    fecha       = (Get-Date -Format 'yyyy-MM-dd')
    recomendada = [bool]$Recomendada
}
$json = ConvertTo-Json -InputObject @($lista) -Depth 3
[IO.File]::WriteAllText($jsonPath, $json, (New-Object Text.UTF8Encoding $false))

Write-Host "Versión creada: versiones/$Nombre/  ->  https://luttejada.github.io/el-kiosco-de-pagina12/versiones/$Nombre/"
