param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "    const summary=identity.querySelector(\".account-summary\");", "after": "    const actions = identity.closest(\".header-actions\");\n    if (!identity.hidden && !C.demo && actions) {\n      const share = actions.querySelector(\"[data-admin-header-share]\");\n      if (!share || (!share.open && Boolean(share.querySelector(\"[data-qr-logo]\")) !== Boolean(state.settings.logo))) {\n        const markup = shareEditionControls().replace(\"<details \", \"<details data-admin-header-share \");\n        if (share) share.outerHTML = markup;\n        else actions.insertAdjacentHTML(\"beforeend\", markup);\n      }\n    } else actions?.querySelector(\"[data-admin-header-share]\")?.remove();\n    const summary=identity.querySelector(\".account-summary\");"}, {"before": "${gameBarSettingsButton(\"title:\"+section)}${[\"admin\",\"operator\"].includes(role)?'<button type=\"button\" data-organize-panel-bars>Organizar barras</button>':\"\"}", "after": "${[\"admin\",\"operator\"].includes(role)?'<button type=\"button\" data-organize-panel-bars>Organizar barras</button>':\"\"}${gameBarSettingsButton(\"title:\"+section)}"}]}
'@
$edits = (ConvertFrom-Json -InputObject $editsJson).edits
$app = $changes['app.js']
$lineBreak = if ($app.Contains("`r`n")) { "`r`n" } else { "`n" }
foreach ($edit in $edits) {
    $before = $edit.before.Replace("`n",$lineBreak)
    $after = $edit.after.Replace("`n",$lineBreak)
    if ($app.Contains($after)) { continue }
    $at = $app.IndexOf($before,[StringComparison]::Ordinal)
    if ($at -lt 0 -or $app.IndexOf($before,$at+$before.Length,[StringComparison]::Ordinal) -ge 0) {
        throw "Trecho diferente no app.js: $($edit.before.Split([char]10)[0].Substring(0,[Math]::Min(90,$edit.before.Split([char]10)[0].Length))). Nenhum arquivo foi alterado."
    }
    $app = $app.Remove($at,$before.Length).Insert($at,$after)
}
$changes['app.js'] = $app
$css = @'
/* Arena: alinhamento dos controles do painel */
:where(#sessionIdentity,#arenaHeaderBrief) > .account-summary {
  display:flex;
  flex-flow:row wrap;
  align-items:baseline;
  gap:4px 8px;
  max-inline-size:none;
}
.account-summary > :is(.arena-header-role,.arena-header-connection) {
  display:inline-flex;
  align-items:baseline;
  gap:8px;
  margin:0;
}
.account-summary > :is(.arena-header-role,.arena-header-connection):not(:empty)::before {
  content:"–" / "";
}
.account-summary > .arena-header-connection:empty { display:none; }
body[data-admin="true"] .header-actions { flex-wrap:wrap; }
.header-actions > [data-admin-header-share] { margin:0 0 0 auto; }
.header-actions > [data-admin-header-share] > .toolbar {
  display:grid;
  margin-block:6px 0;
}
.admin-heading > [data-organize-panel-bars] { margin-inline-start:auto; }
.admin-heading > [data-organize-panel-bars] + .arena-game-bar-settings { margin-inline-start:0; }
.arena-audience-monitor .arena-game-bar-settings { order:1; margin-inline-start:0; }
#arenaTopMatchMonitor > .arena-game-bar-settings,
.arena-weather-card:has(> .arena-game-bar-settings) > .arena-game-bar-settings {
  inset-inline-end:var(--arena-bar-control-inset);
}
#arenaTopMatchMonitor:has(> .arena-game-bar-settings) > .arena-game-bar-pin,
.arena-weather-card:has(> .arena-game-bar-settings) > .arena-weather-pin {
  inset-inline-end:calc(var(--arena-bar-control-inset) + var(--arena-bar-control-size) + var(--arena-bar-control-gap));
}
.arena-op-strip .arena-op-settings-trigger { order:1; }
@media screen and (min-width:1100px) {
  .arena-central-ready #sessionIdentity > .account-summary { display:none; }
}
'@
if (-not $changes['style.css'].Contains('/* Arena: alinhamento dos controles do painel */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=controles-cabecalho-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Controles do painel atualizados.'
