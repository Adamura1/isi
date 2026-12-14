# Regenereaza toate diagramele din diagrame\*.puml in diagrame\img\ (PNG + SVG).
#
# Necesita:
#   winget install --id EclipseAdoptium.Temurin.21.JRE
#   winget install --id Graphviz.Graphviz
#   plantuml.jar de pe https://plantuml.com/download (sau se descarca automat mai jos)
#
# Utilizare:  powershell -ExecutionPolicy Bypass -File diagrame\render.ps1

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$img  = Join-Path $here 'img'
$jar  = Join-Path $here 'plantuml.jar'

# --- java ---
$java = (Get-Command java -ErrorAction SilentlyContinue).Source
if (-not $java) {
    $jre = Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Directory -ErrorAction SilentlyContinue |
           Sort-Object Name -Descending | Select-Object -First 1
    if ($jre) { $java = Join-Path $jre.FullName 'bin\java.exe' }
}
if (-not $java -or -not (Test-Path $java)) {
    throw "Java nu a fost gasit. Ruleaza: winget install --id EclipseAdoptium.Temurin.21.JRE"
}

# --- graphviz (optional, dar recomandat: layout mult mai bun) ---
$dot = (Get-Command dot -ErrorAction SilentlyContinue).Source
if (-not $dot -and (Test-Path 'C:\Program Files\Graphviz\bin\dot.exe')) {
    $dot = 'C:\Program Files\Graphviz\bin\dot.exe'
}
if ($dot) {
    $env:GRAPHVIZ_DOT = $dot
    $layout = @()
    Write-Host "Graphviz: $dot"
} else {
    $layout = @('-Playout=smetana')
    Write-Host "Graphviz lipseste - folosesc layout-ul Smetana inclus (diagramele ies mai late)."
    Write-Host "Recomandat: winget install --id Graphviz.Graphviz"
}

# --- plantuml.jar ---
if (-not (Test-Path $jar)) {
    Write-Host "Descarc plantuml.jar..."
    Invoke-WebRequest -Uri 'https://github.com/plantuml/plantuml/releases/latest/download/plantuml.jar' -OutFile $jar
}

New-Item -ItemType Directory -Force $img | Out-Null
$src = Join-Path $here '*.puml'

Write-Host "`nVerific sintaxa..."
& $java -jar $jar @layout -checkonly -failfast2 -charset UTF-8 $src
if ($LASTEXITCODE -ne 0) { throw "Erori de sintaxa in fisierele .puml (cod $LASTEXITCODE)" }

Write-Host "Generez PNG..."
& $java -jar $jar @layout -tpng -o 'img' -charset UTF-8 $src
Write-Host "Generez SVG..."
& $java -jar $jar @layout -tsvg -o 'img' -charset UTF-8 $src

Write-Host "`nGata:"
Get-ChildItem $img | Sort-Object Name | Format-Table Name, @{N='KB';E={[math]::Round($_.Length/1KB,1)}}
