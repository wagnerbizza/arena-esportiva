param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": " const layout=externalPipWindow.document.querySelector(\"main\");\n const markup=mini?.outerHTML||\"<p>Aguardando placar ao vivo…</p>\";\n if(layout.dataset.markup!==markup){\n  layout.innerHTML=markup;\n  layout.dataset.markup=markup;\n }", "after": " const layout=externalPipWindow.document.querySelector(\"main\");\n const score=mini?.querySelector(\".arena-mini-scoreline\");\n const details=mini?.closest(\".arena-mural-live\");\n const status=details?.querySelector(\"[data-mini-status]\")?.textContent||\"\";\n const events=[...(details?.querySelectorAll(\".arena-mini-events li\")||[])].slice(0,3).map(event=>event.textContent);\n let markup=\"<p>Aguardando placar ao vivo…</p>\";\n if(score){\n  const teams=[...score.querySelectorAll(\".arena-mini-team > span\")].map(team=>team.textContent);\n  const competition=mini.querySelector(\"small\")?.textContent||\"\";\n  const highlights=new URL(\"https://www.google.com/search\");\n  highlights.searchParams.set(\"q\",teams.join(\" x \")+\" \"+(externalScoresData?.day||\"\")+\" melhores momentos\");\n  const official=mini.dataset.officialLink===\"true\";\n  markup=`<header><p>${esc(competition)}</p><h1>${esc(teams.join(\" × \"))}</h1></header>\n   <section class=\"pip-score\" aria-label=\"Placar\">${score.outerHTML}</section>\n   <section class=\"pip-events\"><h2>Últimos lances</h2>${events.length?`<ol>${events.map(event=>`<li>${esc(event)}</li>`).join(\"\")}</ol>`:\"<p>Nenhum lance disponível nesta atualização.</p>\"}</section>\n   <nav aria-label=\"Links da partida\"><a href=\"${esc(mini.href)}\" target=\"_blank\" rel=\"noopener noreferrer\">${official?\"Abrir link oficial\":\"Acompanhar partida\"} ↗</a>\n   <a href=\"${esc(highlights.href)}\" target=\"_blank\" rel=\"noopener noreferrer\">Buscar melhores momentos ↗</a></nav>\n   <footer>${esc(status)}</footer>`;\n }\n if(layout.dataset.markup!==markup){\n  layout.innerHTML=markup;\n  layout.dataset.markup=markup;\n }"}, {"before": "{width:350,height:200}", "after": "{width:420,height:390}"}, {"before": "  style.textContent=`body{margin:0;background:#142634;color:#eef5fa;font:15px system-ui}\n  main{padding:12px}a{display:grid;gap:8px;color:inherit;text-decoration:none}\n  .arena-mini-scoreline{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px}\n  .arena-mini-team{display:grid;justify-items:center;text-align:center;overflow-wrap:anywhere}\n  img{width:30px;height:30px;object-fit:contain}small{color:#b7d5e3}`;", "after": "  style.textContent=`body{margin:0;background:#101a24;color:#eef5fa;font:14px system-ui}\n  main{padding:14px;display:grid;gap:12px}h1,h2,p,ol{margin:0}h1{font-size:1.25rem}\n  header p{color:#71d9ef;font-size:.82rem;margin-bottom:4px}\n  .pip-score{padding:12px;border:1px solid #315265;border-radius:10px;background:#162b39}\n  .arena-mini-scoreline{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px}\n  .arena-mini-scoreline b{font-size:clamp(1.3rem,6vw,2rem);white-space:nowrap}\n  .arena-mini-team{display:grid;justify-items:center;text-align:center;overflow-wrap:anywhere;gap:4px}\n  img{width:42px;height:42px;object-fit:contain}\n  .pip-events h2{font-size:.95rem;margin-bottom:4px}.pip-events ol{padding-inline-start:20px}\n  .pip-events li{margin-block:4px}nav{display:flex;flex-wrap:wrap;gap:6px}\n  a{color:#d9f7ff;border:1px solid #315265;border-radius:8px;padding:7px 9px;text-decoration:none}\n  a:hover,a:focus-visible{background:#21465b}footer{font-size:.76rem;color:#b7cbd8}`;"}, {"before": " mini.href=preferred===externalMiniGameKey(game)&&typeof official===\"string\"&&/^https:\\/\\//i.test(official)?official:link.href;", "after": " mini.href=preferred===externalMiniGameKey(game)&&typeof official===\"string\"&&/^https:\\/\\//i.test(official)?official:link.href;\n mini.dataset.officialLink=String(mini.href!==link.href);"}]}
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
foreach ($path in @('index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 1) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=placar-flutuante-detalhes-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Detalhes do placar flutuante instalados.'
