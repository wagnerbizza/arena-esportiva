$ErrorActionPreference = 'Stop'
$caminho = Join-Path $PSScriptRoot 'app.js'
$bytes = [IO.File]::ReadAllBytes($caminho)
$bom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$encoding = [Text.UTF8Encoding]::new($bom, $true)
$original = [IO.File]::ReadAllText($caminho, $encoding)
if (-not $original.Contains('window.gerarCertificadoPorId')) {
    throw 'Coloque o script ao lado do app.js do Quiz Interativo.'
}
$regras = @(
    '@page{size:A4;margin:15mm}'
    '@page{size:${tipo === "certificado" ? "A4 landscape" : "A4"};margin:14mm}'
)
if ($original -notmatch '@page\s*\{') {
    Write-Host 'A impressao ja usa as configuracoes do navegador.'
    return
}
$ajustado = $original
foreach ($regra in $regras) {
    if ([regex]::Matches($original, [regex]::Escape($regra)).Count -ne 1) {
        throw 'Versao diferente da esperada. O app.js foi preservado.'
    }
    $ajustado = $ajustado.Replace($regra, '')
}
if ($ajustado -match '@page\s*\{') {
    throw 'Outra regra de pagina encontrada. O app.js foi preservado.'
}
[IO.File]::WriteAllText($caminho, $ajustado, $encoding)
Write-Host 'Configuracoes de impressao liberadas.' -ForegroundColor Green
