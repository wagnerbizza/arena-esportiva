$ErrorActionPreference = 'Stop'
$cssPath = (Resolve-Path -LiteralPath '.\style.css').Path
$panelPath = (Resolve-Path -LiteralPath '.\painel.html').Path
$utf8 = New-Object System.Text.UTF8Encoding($false)
$css = [IO.File]::ReadAllText($cssPath)
$panel = [IO.File]::ReadAllText($panelPath)
$ref = '(?<=href=")style\.css(?:\?[^"]+)?(?=")'
if ([regex]::Matches($panel,$ref).Count -ne 1) {
    throw 'Referencia ao style.css diferente em painel.html. Nenhum arquivo foi alterado.'
}
$rules = @'
/* Arena: barras sem sobreposição no celular */
@media screen and (max-width:767px) {
  body.arena-central-ready > header #arenaMenuToggle:not([hidden]) {
    position:static;
    justify-self:start;
    align-self:flex-start;
  }
  body.arena-central-ready main :is(.arena-weather-card,.arena-live-pinnable,.arena-audience-monitor,#arenaTopMatchMonitor).is-pinned {
    position:relative;
    inset-block-start:auto;
    z-index:auto;
  }
  body.arena-central-ready #arenaPageNavigation {
    position:static;
    flex-direction:row;
    justify-content:flex-end;
    margin:8px 16px 16px;
  }
}
'@
if (-not $css.Contains('/* Arena: barras sem sobreposição no celular */')) {
    [IO.File]::AppendAllText($cssPath,"`r`n" + $rules + "`r`n",$utf8)
}
$updated = [regex]::Replace($panel,$ref,'style.css?v=barras-sem-sobreposicao-1')
if ($updated -cne $panel) { [IO.File]::WriteAllText($panelPath,$updated,$utf8) }
Write-Host 'Barras do painel no celular atualizadas.'
