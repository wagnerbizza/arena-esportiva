param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "${audienceMonitorBar()}${section===\"overview\"?muralQuickBar():\"\"}", "after": "${audienceMonitorBar()}${externalGamesBar()}${section===\"overview\"?muralQuickBar():\"\"}"}, {"before": "const names={\"mural-quick\":\"Edição rápida\",", "after": "const names={\"external-games\":\"Jogos externos\",\"mural-quick\":\"Edição rápida\","}, {"before": "function updateExternalSports(){", "after": "function externalGamesBar(){\n if(C.demo||![\"admin\",\"operator\"].includes(role))return \"\";\n return `<section class=\"card noprint arena-external-games-bar\" data-custom-area=\"external-games\" aria-label=\"Jogos externos\">\n  <div class=\"arena-list-heading\"><h2>Jogos externos</h2>${canManageExternal()?'<button type=\"button\" data-section=\"externalSports\">Publicação esportiva</button>':\"\"}</div>\n  <div data-external-games-body><p class=\"muted\">Carregando placares…</p></div>\n </section>`;\n}\n\nfunction updateExternalSports(){"}, {"before": " const panel=app.querySelector(\"[data-external-sports]\");if(!panel)return;\n const manage=panel.dataset.externalSports===\"manage\";", "after": " const panel=app.querySelector(\"[data-external-sports]\");\n const bar=app.querySelector(\"[data-external-games-body]\");\n if(!panel&&!bar)return;\n const manage=panel?.dataset.externalSports===\"manage\";"}, {"before": " panel.hidden=!kinds.length&&!showMiniSettings;", "after": " if(panel)panel.hidden=!kinds.length&&!showMiniSettings;"}, {"before": " if(!kinds.length&&!showMiniSettings)return;", "after": " if(!kinds.length&&!showMiniSettings&&!bar)return;"}, {"before": "fresh&&data.games.length?data.games.map(game=>{", "after": "fresh&&data.games.length?data.games.map((game,index)=>{"}, {"before": "<article class=\"arena-external-score\"><small>${esc(game.league)}", "after": "<article class=\"arena-external-score\" data-external-score-index=\"${index}\"><small>${esc(game.league)}"}, {"before": " if(panel.dataset.content!==markup){", "after": " if(bar){\n  const source=data?.updatedAt?`Última consulta: ${esc(format(data.updatedAt))}`:\"Aguardando a consulta da API-Football.\";\n  const cards=`<p class=\"muted\">${source}</p><div class=\"arena-external-scores\" tabindex=\"0\" role=\"region\" aria-label=\"Placares externos\">${scores}</div>`;\n  if(bar.dataset.content!==cards){\n   const offset=bar.querySelector(\".arena-external-scores\")?.scrollLeft||0;\n   bar.innerHTML=cards;\n   bar.dataset.content=cards;\n   bar.querySelector(\".arena-external-scores\").scrollLeft=offset;\n  }\n  for(const card of bar.querySelectorAll(\"[data-external-score-index]\")){\n   const game=data.games[Number(card.dataset.externalScoreIndex)];\n   if(Array.isArray(game.events)&&game.events.length)updateExternalMiniEvents(card,game.events);\n   else card.querySelector(\".arena-mini-events\")?.remove();\n  }\n }\n if(panel&&panel.dataset.content!==markup){"}, {"before": "if((kinds.includes(\"scores\")||showMiniSettings)&&", "after": "if((kinds.includes(\"scores\")||showMiniSettings||bar)&&"}, {"before": "!app.querySelector(\"[data-external-sports]:not([hidden])\")", "after": "!app.querySelector(\"[data-external-sports]:not([hidden]),[data-external-games-body]\")"}]}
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
/* Arena: barra de jogos externos da central */
.arena-external-games-bar .arena-list-heading { flex-wrap:wrap; }
.arena-external-games-bar .arena-list-heading h2 { margin:0; }
.arena-external-games-bar [data-external-games-body] { min-inline-size:0; }
.arena-external-games-bar .arena-external-scores { margin-block-end:4px; }
.arena-external-games-bar .arena-external-score { max-inline-size:100%; }
.arena-external-games-bar .arena-mini-events { margin-block-start:8px; }
'@
if (-not $changes['style.css'].Contains('/* Arena: barra de jogos externos da central */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=barra-jogos-externos-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Barra de jogos externos instalada.'
