param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "    app.querySelector(\".admin-heading\").after(weatherBar);", "after": "    app.querySelector(\".admin-heading\").before(weatherBar);"}, {"before": "node.matches(\".admin-heading,[hidden]\")", "after": "node.matches(\".admin-heading,.arena-weather-card,[hidden]\")"}, {"before": "    if(!restore && form.elements.pinBar.checked) prefs.barPins[section]=key;\n    else if(prefs.barPins[section]===key || area.hasAttribute(\"data-arena-pinned-bar\")) prefs.barPins[section]=null;", "after": "    if(key===\"weather\") {\n      prefs.barPins.weatherGlobal=!restore&&form.elements.pinBar.checked;\n    } else if(!restore&&form.elements.pinBar.checked) {\n      prefs.barPins[section]=key;\n    } else if(prefs.barPins[section]===key) {\n      prefs.barPins[section]=null;\n    }"}, {"before": "  const saved=Object.hasOwn(prefs.barPins,section);\n  const key=saved?prefs.barPins[section]:\n    bars.find(bar=>bar.classList.contains(\"arena-weather-card\")&&bar.classList.contains(\"is-pinned\"))?.dataset.customArea;", "after": "  const weather=bars.find(bar=>bar.classList.contains(\"arena-weather-card\"));\n  const weatherPinned=prefs.barPins.weatherGlobal ??\n    (Object.values(prefs.barPins).includes(\"weather\")||weather?.classList.contains(\"is-pinned\"));\n  const screenPin=prefs.barPins[section];\n  const key=weather&&weatherPinned?\"weather\":screenPin===\"weather\"?null:screenPin;"}, {"before": "Uma barra fixada por tela. Ao fixar outra, ela passa a ocupar o topo.", "after": "${key===\"weather\"?\"Vale em todas as telas do painel e tem prioridade sobre as outras barras fixadas.\":\"Vale nesta tela. Se a previsão estiver fixada, ela tem prioridade.\"}"}, {"before": "aria-controls=\"accountPopover\">Minha conta <span data-connection-dot", "after": "aria-controls=\"accountPopover\" aria-label=\"Minha conta\"><span class=\"arena-compact-action-icon\">${arenaIcon(\"account\")}</span><span class=\"arena-compact-action-label\">Minha conta</span> <span data-connection-dot"}, {"before": "    const actions = identity.closest(\".header-actions\");", "after": "    const actions = identity.closest(\".header-actions\");\n    const publicLink=actions?.querySelector('a[href=\"index.html\"]');\n    if(publicLink&&!publicLink.classList.contains(\"arena-admin-public-link\")){\n      publicLink.classList.add(\"arena-admin-public-link\");\n      publicLink.title=\"Abrir painel público\";\n      publicLink.innerHTML=`<span class=\"arena-compact-action-icon\">${arenaIcon(\"games\")}</span><span class=\"arena-compact-action-label\">Abrir painel público ↗</span>`;\n    }"}]}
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
/* Arena: ações compactas do cabeçalho */
.arena-compact-action-icon { display:none; }
@media screen and (max-width:1050px) {
  body[data-admin="true"] > header > .header-actions {
    display:flex;
    flex-wrap:wrap;
    align-items:center;
    justify-content:flex-end;
    gap:8px;
  }
  body[data-admin="true"] .header-actions > #sessionIdentity {
    flex:1 0 100%;
    max-width:100%;
    justify-content:space-between;
  }
  body[data-admin="true"] .header-actions > [data-admin-header-share] { margin:0; position:relative; }
  body[data-admin="true"] .header-actions :is(.preferences-entry,.arena-admin-public-link,#accountMenuToggle,[data-admin-header-share] > summary) {
    display:inline-flex;
    align-items:center;
    justify-content:center;
    gap:4px;
    min-width:44px;
    min-height:44px;
    padding:8px;
  }
  body[data-admin="true"] .header-actions .arena-compact-action-icon { display:inline-flex; }
  body[data-admin="true"] .header-actions :is(.arena-compact-action-label,.preferences-entry > span,[data-admin-header-share] > summary > span) {
    position:absolute;
    width:1px;
    height:1px;
    overflow:hidden;
    clip-path:inset(50%);
    white-space:nowrap;
  }
  body[data-admin="true"] .header-actions > [data-admin-header-share] > .toolbar {
    position:absolute;
    inset-inline-end:0;
    z-index:40;
    width:min(17rem,calc(100vw - 32px));
    padding:10px;
    border:1px solid var(--line);
    border-radius:10px;
    background:var(--panel);
  }
}
'@
if (-not $changes['style.css'].Contains('/* Arena: ações compactas do cabeçalho */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=previsao-global-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Previsao global e cabecalho atualizados.'
