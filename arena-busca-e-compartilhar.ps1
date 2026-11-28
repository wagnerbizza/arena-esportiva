param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "    syncMural();syncExternalSports();\n    app.querySelector(\".arena-mural-scroll\")", "after": "    const organization = document.querySelector('header a[href*=\"painel.html\"]');\n    if (!C.demo && organization) {\n      const markup = shareEditionControls(publicEdition);\n      const share = organization.parentElement.querySelector(\".arena-share-action\");\n      if (!share) organization.insertAdjacentHTML(\"beforebegin\", markup);\n      else if (Boolean(share.querySelector(\"[data-qr-logo]\")) !== Boolean(state.settings.logo) && !share.open) share.outerHTML = markup;\n    }\n    syncMural();syncExternalSports();\n    app.querySelector(\".arena-mural-scroll\")"}, {"before": "<label>Buscar partida<input id=\"publicMatchSearch\"", "after": "<label>Buscar partida<span class=\"arena-table-search-field\"><span class=\"arena-table-search-icon\" aria-hidden=\"true\">${arenaIcon(\"search\")}</span><input id=\"publicMatchSearch\""}, {"before": "placeholder=\"Equipe, sigla, modalidade ou local\"></label><button type=\"submit\">Buscar</button></form>${C.demo ? \"\" : shareEditionControls(publicEdition)}</div>", "after": "placeholder=\"Equipe, sigla, modalidade ou local\"></span></label><button type=\"submit\">Buscar</button></form></div>"}]}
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
/* Arena: busca e compartilhamento do painel publico */
#arenaPublicSearch #publicMatchSearch { padding-inline-start:2.45rem; }
.public-header-actions > .arena-share-action { position:relative; margin:0; }
.public-header-actions > .arena-share-action > .toolbar {
  position:absolute;
  z-index:40;
  inset-inline-end:0;
  inset-block-start:calc(100% + 6px);
  width:min(18rem,calc(100vw - 32px));
  margin:0;
  padding:10px;
  display:grid;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:12px;
}
@media(max-width:767px) {
  .public-header-actions > .arena-share-action > .toolbar {
    position:static;
    margin-block-start:6px;
  }
}
'@
if (-not $changes['style.css'].Contains('/* Arena: busca e compartilhamento do painel publico */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=painel-publico-busca-compartilhar-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Busca e compartilhamento do painel publico atualizados.'
