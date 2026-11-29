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
/* Arena: menu público de compartilhar dentro da tela */
@media screen and (max-width:980px) {
  body[data-admin="false"] .public-header-actions > .arena-share-action > .toolbar {
    position:absolute;
    inset-inline-start:0;
    inset-inline-end:auto;
    inset-block-start:calc(100% + 6px);
    inline-size:min(18rem,88vw);
    max-inline-size:100vw;
    box-sizing:border-box;
    margin-block-start:0;
  }
}
'@
if (-not $css.Contains('/* Arena: menu público de compartilhar dentro da tela */')) {
    [IO.File]::AppendAllText($cssPath,"`r`n" + $rules + "`r`n",$utf8)
}
$updated = [regex]::Replace($panel,$ref,'style.css?v=menu-compartilhar-alinhado-1')
if ($updated -cne $panel) { [IO.File]::WriteAllText($panelPath,$updated,$utf8) }
Write-Host 'Menu Compartilhar alinhado.'
