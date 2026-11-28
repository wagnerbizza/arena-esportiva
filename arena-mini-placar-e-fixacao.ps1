param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "function updateExternalSports(){", "after": "function updateMuralMiniScore(data, today, age, live) {\n const header=app.querySelector(\"[data-mural-public] .arena-mural-header\");\n if(!header)return;\n const field=header.querySelector(\".arena-mural-field\");\n let mini=header.querySelector(\".arena-mural-mini\");\n const game=externalSports.scores&&data?.day===today&&age>=0&&age<=35*60000\n  ?data.games.find(item=>live.includes(item.status)&&Array.isArray(item.score)&&item.score.length===2&&item.score.every(Number.isInteger))\n  :null;\n field.hidden=Boolean(game);\n if(!game){mini?.remove();return;}\n const link=new URL(\"https://www.google.com/search\");\n link.searchParams.set(\"q\",[game.home,game.away,game.league,today,\"placar ao vivo\"].join(\" \"));\n const score=game.score.join(\" × \");\n const time=game.status===\"HT\"?\"Intervalo\":game.status===\"P\"?\"Pênaltis\":Number.isInteger(game.minute)?game.minute+\"′\":\"Em andamento\";\n const content=`<small>${esc(game.league)} · ${esc(time)} · ${esc(format(data.updatedAt))}</small><strong>${esc(game.home)} ${esc(score)} ${esc(game.away)}</strong><small>Acompanhar partida ↗</small>`;\n if(!mini){\n  mini=document.createElement(\"a\");\n  mini.className=\"arena-mural-mini\";\n  mini.target=\"_blank\";\n  mini.rel=\"noopener noreferrer\";\n  header.append(mini);\n }\n mini.href=link.href;\n if(mini.dataset.content!==content){mini.innerHTML=content;mini.dataset.content=content;}\n}\n\nfunction updateExternalSports(){"}, {"before": " panel.hidden=!kinds.length;\n if(!kinds.length)return;", "after": " panel.hidden=!kinds.length;"}, {"before": " const live=[\"1H\",\"HT\",\"2H\",\"ET\",\"BT\",\"P\",\"LIVE\"];", "after": " const live=[\"1H\",\"HT\",\"2H\",\"ET\",\"BT\",\"P\",\"LIVE\"];\n if(!manage)updateMuralMiniScore(data,today,age,live);\n if(!kinds.length)return;"}, {"before": "if(kinds.includes(\"scores\")&&!externalScoresRequest){", "after": "if(kinds.includes(\"scores\")&&(!externalScoresRequest||Date.now()-externalScoresRequest>=60000)&&!document.hidden){\n  externalScoresRequest=Date.now();"}, {"before": "  externalScoresRequest=fetch(\"https://raw.githubusercontent.com/wagnerbizza/arena-esportiva/arena-dados-placares/placares.json\"", "after": "  fetch(\"https://raw.githubusercontent.com/wagnerbizza/arena-esportiva/arena-dados-placares/placares.json\""}, {"before": "function syncExternalSports(){", "after": "setInterval(()=>{if(!admin&&!document.hidden&&externalSports.scores)updateExternalSports();},60000);\nfunction syncExternalSports(){"}]}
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
/* Arena: fixação no celular e mini placar externo */
@media screen and (max-width:767px) {
  body.arena-layout-v2.arena-central-ready > header { padding-top:12px; }
  body.arena-central-ready main :is(.arena-weather-card,.arena-live-pinnable,.arena-audience-monitor,#arenaTopMatchMonitor).is-pinned {
    position:relative !important;
    inset-block-start:auto !important;
  }
  body.arena-central-ready:not(.arena-operation-page) main #arenaTopMatchMonitor.is-pinned,
  body.arena-central-ready:not(.arena-operation-page):not(:has(#arenaTopMatchMonitor.is-pinned)) main .arena-weather-card.is-pinned,
  body.arena-central-ready:not(.arena-operation-page):not(:has(#arenaTopMatchMonitor.is-pinned,.arena-weather-card.is-pinned)) main .arena-audience-monitor.is-pinned,
  body.arena-central-ready:not(.arena-operation-page):not(:has(#arenaTopMatchMonitor.is-pinned,.arena-weather-card.is-pinned,.arena-audience-monitor.is-pinned)) main .arena-live-pinnable.is-pinned {
    position:sticky !important;
    inset-block-start:0 !important;
    z-index:16;
    max-block-size:33dvh;
    overflow:auto;
  }
}
.arena-mural-header { flex-wrap:wrap; gap:8px; }
.arena-mural-mini {
  display:grid;
  min-inline-size:0;
  max-inline-size:100%;
  gap:4px;
  padding:8px 12px;
  border:1px solid var(--arena-mural-accent,var(--accent));
  border-radius:10px;
  color:var(--text);
  text-decoration:none;
  overflow-wrap:anywhere;
}
.arena-mural-mini:is(:hover,:focus-visible) { background:var(--control); }
.arena-mural-mini small { color:var(--muted); }
'@
if (-not $changes['style.css'].Contains('/* Arena: fixação no celular e mini placar externo */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html','index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=mini-placar-fixacao-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Mini placar e fixacao no celular atualizados.'
