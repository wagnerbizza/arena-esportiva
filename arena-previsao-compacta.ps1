param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('arena-weather.js','painel.html','index.html','apresentacao.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "  @media print { .arena-weather-card { display:none !important; } }", "after": "  /* Previsão compacta em todas as telas da Arena. */\n  .arena-weather-card > #arenaWeather:not([open]) > summary,\n  body:not([data-admin=\"true\"]) .arena-weather-card > #arenaWeather:not([open]) > summary,\n  .demo-main .arena-weather-card #arenaWeather:not([open]) > summary {\n    min-height:52px;\n    padding-block:7px;\n    gap:4px 12px;\n  }\n  body[data-admin=\"false\"] .arena-weather-card > .arena-weather-pin { display:none; }\n  body[data-admin=\"false\"] .arena-weather-card > #arenaWeather > summary { padding-inline-end:12px; }\n  @media print { .arena-weather-card { display:none !important; } }"}, {"before": "  const pinned = saved === true || (isPublic && saved == null);", "after": "  const pinned = isPublic || saved === true;"}]}
'@
$settings = ConvertFrom-Json -InputObject $editsJson
foreach ($file in @('arena-weather.js')) {
$editsByFile = $settings.edits
$edits = $editsByFile
$app = $changes[$file]
$lineBreak = if ($app.Contains("`r`n")) { "`r`n" } else { "`n" }
foreach ($edit in $edits) {
    $before = $edit.before.Replace("`n",$lineBreak)
    $after = $edit.after.Replace("`n",$lineBreak)
    if ($app.Contains($after)) { continue }
    if (!$app.Contains($before) -and $before.Contains('const pinned = saved === true')) {
        $before = '  const pinned = storage.read(pinKey) === true;'
        $after = '  const pinned = isPublic || storage.read(pinKey) === true;'
        if ($app.Contains($after)) { continue }
    }
    $at = $app.IndexOf($before,[StringComparison]::Ordinal)
    if ($at -lt 0 -or $app.IndexOf($before,$at+$before.Length,[StringComparison]::Ordinal) -ge 0) {
        throw "Trecho diferente em ${file}: $($edit.before.Split([char]10)[0].Substring(0,[Math]::Min(90,$edit.before.Split([char]10)[0].Length))). Nenhum arquivo foi alterado."
    }
    $app = $app.Remove($at,$before.Length).Insert($at,$after)
}
$changes[$file] = $app
}
foreach ($path in @('painel.html','index.html','apresentacao.html')) {
    $reference = '(?i)(src=["''](?:\./)?arena-weather\.js)(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 1) {
        throw "Referencia ao clima diferente em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=previsao-compacta-2')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Previsao compacta instalada.'
