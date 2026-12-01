$ErrorActionPreference = 'Stop'
$caminho = Join-Path $PSScriptRoot 'arena-weather.js'
$bytes = [IO.File]::ReadAllBytes($caminho)
$temBom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$encoding = [Text.UTF8Encoding]::new($temBom, $true)
$original = [IO.File]::ReadAllText($caminho, $encoding)
$antes = "panel.dataset.weatherIcon=stale?'':weatherIcon(data.current);"
$depois = 'panel.dataset.weatherIcon=weatherIcon(data.current);'

if ($original.Contains($depois) -and -not $original.Contains($antes)) {
    Write-Host 'A previsao salva ja exibe o icone.'
    return
}
if ([regex]::Matches($original, [regex]::Escape($antes)).Count -ne 1) {
    throw 'Trecho diferente da versao esperada. Nenhum arquivo foi alterado.'
}
[IO.File]::WriteAllText($caminho, $original.Replace($antes, $depois), $encoding)
Write-Host 'Icone da previsao salva habilitado.' -ForegroundColor Green
