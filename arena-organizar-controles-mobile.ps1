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
/* Arena: controles do cabeçalho em telas estreitas */
@media (max-width:767px) {
  body[data-admin="true"] > header > .header-actions {
    display:grid;
    grid-template-columns:minmax(0,1fr) minmax(0,1fr) 44px;
    align-items:center;
    gap:8px;
  }
  body[data-admin="true"] > header > .header-actions > #sessionIdentity {
    grid-column:1 / -1;
    min-width:0;
  }
  .header-actions > :is(.preferences-entry,a[href="index.html"]) {
    min-width:0;
    min-height:44px;
    white-space:normal;
    text-align:center;
    justify-content:center;
  }
  .header-actions > [data-admin-header-share] {
    grid-column:3;
    position:relative;
    margin:0;
  }
  .header-actions > [data-admin-header-share] > summary {
    display:grid;
    place-items:center;
    width:44px;
    min-height:44px;
    padding:0;
  }
  .header-actions > [data-admin-header-share] > summary > span {
    position:absolute;
    width:1px;
    height:1px;
    overflow:hidden;
    clip-path:inset(50%);
  }
  .header-actions > [data-admin-header-share] > .toolbar {
    position:absolute;
    z-index:40;
    inset-inline-end:0;
    width:min(17rem,calc(100vw - 32px));
    padding:10px;
    border:1px solid var(--line);
    border-radius:10px;
    background:var(--panel);
  }
  body.arena-layout-v2 .admin-heading {
    display:grid;
    grid-template-columns:minmax(0,1fr) auto;
    align-items:start;
    gap:8px;
  }
  .admin-heading > div { grid-area:1 / 1; }
  .admin-heading > .arena-game-bar-settings { grid-area:1 / 2; }
  .admin-heading > [data-organize-panel-bars] {
    grid-column:1 / -1;
    justify-self:end;
    margin-inline-end:52px;
  }
}
'@
if (-not $css.Contains('/* Arena: controles do cabeçalho em telas estreitas */')) {
    [IO.File]::AppendAllText($cssPath,"`r`n" + $rules + "`r`n",$utf8)
}
$updated = [regex]::Replace($panel,$ref,'style.css?v=controles-mobile-1')
if ($updated -cne $panel) { [IO.File]::WriteAllText($panelPath,$updated,$utf8) }
Write-Host 'Controles do painel no celular atualizados.'
