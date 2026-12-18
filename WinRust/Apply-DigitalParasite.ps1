# Applies the Digital Parasite look to WinRust. Colours come from palette.local.txt (not published).
param([switch]$Rounded)
$ErrorActionPreference = 'Stop'
$src = Join-Path $PSScriptRoot 'palette.local.txt'
if (-not (Test-Path $src)) { throw 'Create palette.local.txt from palette.example.txt first.' }
$c = @{}
Get-Content $src | ForEach-Object { if ($_ -match '^\s*(bg|line|hover|active|accent|text|dim)\s*=\s*([0-9A-Fa-f]{6})\s*$') { $c[$Matches[1]] = $Matches[2].ToUpper() } }
$names = 'bg','line','hover','active','accent','text','dim'
foreach ($n in $names) { if (-not $c[$n]) { throw "Missing colour: $n" } }
$dir = Join-Path $env:ProgramData 'WinRust'
New-Item -ItemType Directory -Force $dir | Out-Null
$enc = New-Object Text.UTF8Encoding $false
$inline = ($names | ForEach-Object { "$_=$($c[$_]);" }) -join ''
$themes = "Digital Parasite`tterminal`t100`t$inline`nDigital Parasite Rounded`truby`t100`t$inline`n"
[IO.File]::WriteAllText((Join-Path $dir 'themes.txt'), $themes, $enc)
[IO.File]::WriteAllText((Join-Path $dir 'colors.txt'), (($names | ForEach-Object { "$_=$($c[$_])" }) -join "`n") + "`n", $enc)
[IO.File]::WriteAllText((Join-Path $dir 'bar-opacity.txt'), '100', $enc)
[IO.File]::WriteAllText((Join-Path $dir 'style.txt'), $(if ($Rounded) { 'ruby' } else { 'terminal' }), $enc)
Write-Host 'Digital Parasite applied to WinRust.'
