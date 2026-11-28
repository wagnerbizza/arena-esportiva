$ErrorActionPreference = 'Stop'
$cssPath = (Resolve-Path -LiteralPath '.\style.css').Path
$panelPath = (Resolve-Path -LiteralPath '.\index.html').Path
$utf8 = New-Object System.Text.UTF8Encoding($false)
$css = [IO.File]::ReadAllText($cssPath)
$panel = [IO.File]::ReadAllText($panelPath)
$ref = '(?<=href=")style\.css(?:\?[^"]+)?(?=")'
if ([regex]::Matches($panel,$ref).Count -ne 1) {
    throw 'Referencia ao style.css diferente em index.html. Nenhum arquivo foi alterado.'
}
$rules = @'
/* Arena: recuo dos placares no mural */
.arena-mural-header {
  padding-inline-end:clamp(24px,4vw,36px);
}
'@
if (-not $css.Contains('/* Arena: recuo dos placares no mural */')) {
    [IO.File]::AppendAllText($cssPath,"`r`n" + $rules + "`r`n",$utf8)
}
$updated = [regex]::Replace($panel,$ref,'style.css?v=mural-espaco-rolagem-1')
if ($updated -cne $panel) { [IO.File]::WriteAllText($panelPath,$updated,$utf8) }
Write-Host 'Espacamento do mural atualizado.'
