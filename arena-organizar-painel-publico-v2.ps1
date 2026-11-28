param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','index.html','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "    app.innerHTML = publicPageHTML();", "after": "    const muralScroll = app.querySelector(\".arena-mural-scroll\")?.scrollTop || 0;\n    const searchFocused = document.activeElement?.id === \"publicMatchSearch\";\n    const searchEnd = searchFocused ? document.activeElement.selectionEnd : null;\n    const searchStart = searchFocused ? document.activeElement.selectionStart : null;\n    app.innerHTML = publicPageHTML();\n    if (searchFocused) {\n      const search = $(\"#publicMatchSearch\");\n      search.focus({preventScroll:true});\n      search.setSelectionRange(searchStart, searchEnd);\n    }"}, {"before": "${C.demo ? \"\" : shareEditionControls(publicEdition)}${liveStatusPanel(\"public\")}${muralPublicCard()}", "after": "<div class=\"arena-public-top\"><form id=\"arenaPublicSearch\" role=\"search\"><label>Buscar partida<input id=\"publicMatchSearch\" type=\"text\" inputmode=\"search\" value=\"${esc(publicMatchQuery)}\" placeholder=\"Equipe, sigla, modalidade ou local\"></label><button type=\"submit\">Buscar</button></form>${C.demo ? \"\" : shareEditionControls(publicEdition)}</div>${liveStatusPanel(\"public\")}${muralPublicCard()}"}, {"before": " return `${publicArea===\"active\"?'<p class=\"muted\">Partidas encerradas, homologadas e canceladas ficam em <strong>Resultados</strong>.</p>':\"\"}<label class=\"list-search\">Buscar partida<input id=\"publicMatchSearch\" type=\"search\" value=\"${esc(publicMatchQuery)}\" placeholder=\"Equipe, sigla, modalidade ou local\"></label><div id=\"publicMatches\" class=\"grid\">${publicMatches(publicFilter)}</div>${publicArea===\"active\"?'<section class=\"card public-locations\"><h2>Esporte em diferentes locais</h2><p>Veja o local informado em cada partida. Use a modalidade, a agenda e os jogos ao vivo para acompanhar os eventos publicados pela organização.</p></section>':\"\"}`;", "after": " return `${publicArea===\"active\"?'<p class=\"muted\">Partidas encerradas, homologadas e canceladas ficam em <strong>Resultados</strong>.</p>':\"\"}${publicArea===\"search\"?'<h3>Resultados da busca</h3>':\"\"}<div id=\"publicMatches\" class=\"grid\">${publicMatches(publicFilter)}</div>`;"}, {"before": "publicArea===\"results\"?finalStatuses.includes(m.status):!finalStatuses.includes(m.status)));", "after": "publicArea===\"results\"?finalStatuses.includes(m.status):publicArea===\"search\"||!finalStatuses.includes(m.status)));"}, {"before": "ballSeconds:3};", "after": "ballSeconds:3,viewportHeight:360,maxItems:12};"}, {"before": "   <h3 class=\"arena-mural-school-heading\">", "after": "   <div class=\"arena-mural-scroll\" role=\"region\" aria-label=\"Conteúdo do mural\" tabindex=\"0\">\n   <h3 class=\"arena-mural-school-heading\">"}, {"before": "   ${externalSportsPanel(false)}\n </section>", "after": "   ${externalSportsPanel(false)}\n   <details class=\"arena-mural-locations\"><summary>Esporte em diferentes locais</summary><p>O local aparece nos detalhes de cada partida. Consulte a agenda para acompanhar os próximos jogos.</p><button type=\"button\" data-public-area=\"schedule\">Ver agenda escolar</button></details>\n   </div>\n </section>"}, {"before": " const notices=messages.map", "after": " const maxItems=muralSettings.maxItems;\n const notices=messages.slice(0,maxItems).map"}, {"before": "?muralNews.map(article=>", "after": "?muralNews.slice(0,maxItems).map(article=>"}, {"before": "  for(const match of games){", "after": "  for(const match of (label===\"Ao vivo\"?games:games.slice(0,maxItems))){"}, {"before": " box.style.setProperty(\"--arena-mural-accent\",", "after": " box.style.setProperty(\"--arena-mural-height\", muralSettings.viewportHeight+\"px\");\n box.style.setProperty(\"--arena-mural-accent\","}, {"before": "[\"results\",\"Mostrar todos os resultados\"]", "after": "[\"results\",\"Mostrar resultados escolares\"]"}, {"before": " <label>Cor do visor", "after": " <label>Altura da área rolável (px)<input name=\"viewportHeight\" type=\"number\" min=\"220\" max=\"640\" required value=\"${esc(muralSettings.viewportHeight)}\"></label>\n <label>Máximo de itens por categoria no rodízio<input name=\"maxItems\" type=\"number\" min=\"1\" max=\"50\" required value=\"${esc(muralSettings.maxItems)}\"></label>\n <p class=\"muted\">O limite vale para recados, notícias, agenda e resultados no rodízio. As partidas ao vivo e a área Acompanhe os jogos continuam completas.</p>\n <label>Cor do visor"}, {"before": "document.addEventListener(\"input\",event=>{\n  if(admin || event.target.id!==\"publicMatchSearch\")return;", "after": "document.addEventListener(\"submit\",event=>{\n  if(admin || event.target.id!==\"arenaPublicSearch\")return;\n  event.preventDefault();\n  publicMatchQuery=event.target.elements.namedItem(\"publicMatchSearch\").value;\n  publicArea=publicMatchQuery.trim()?\"search\":\"active\";\n  render();\n  requestAnimationFrame(()=>scrollBelowPinnedCards($(\"#publicHubContent\")));\n});\n\ndocument.addEventListener(\"input\",event=>{\n  if(admin || event.target.id!==\"publicMatchSearch\")return;"}, {"before": "    syncMural();syncExternalSports();\n    $(\"#filter\").value", "after": "    syncMural();syncExternalSports();\n    app.querySelector(\".arena-mural-scroll\")?.scrollTo(0, muralScroll);\n    $(\"#filter\").value"}, {"before": "     : publicArea===\"active\"\n      ? `<section class=\"card public-empty-state\"", "after": "     : publicArea===\"search\"\n      ? empty(\"Nenhuma partida encontrada para esta busca.\")\n      : publicArea===\"active\"\n      ? `<section class=\"card public-empty-state\""}]}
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
/* Arena: organização do painel público e rolagem do mural */
.arena-public-top {
  display:flex;
  flex-wrap:wrap;
  align-items:end;
  gap:12px;
  margin-block:16px;
}
.arena-public-top form {
  flex:1 1 22rem;
  min-inline-size:0;
  display:flex;
  flex-wrap:wrap;
  align-items:end;
  gap:8px;
}
.arena-public-top form label {
  flex:1 1 12rem;
  min-inline-size:0;
  margin:0;
}
.arena-public-top :is(input,button,summary) { min-block-size:44px; }
.arena-mural-scroll {
  max-block-size:min(var(--arena-mural-height,360px),65dvh);
  overflow:auto;
  scrollbar-gutter:stable;
  padding:4px 6px 6px;
}
.arena-mural-scroll:focus-visible { outline:2px solid var(--accent); }
.arena-mural-locations { margin-block-start:14px; }
.arena-mural-locations summary { cursor:pointer; font-weight:700; padding-block:10px; }
@media print {
  .arena-mural-scroll { max-block-size:none; overflow:visible; }
}
'@
if (-not $changes['style.css'].Contains('/* Arena: organização do painel público e rolagem do mural */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('index.html','painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=painel-publico-organizado-1')
}
if (-not (Test-Path -LiteralPath $RulesFile -PathType Leaf)) {
    throw "Arquivo de regras nao encontrado: $RulesFile. Nenhum arquivo foi alterado."
}
$rulesPath = (Resolve-Path -LiteralPath $RulesFile).Path
$rules = [IO.File]::ReadAllText($rulesPath)
$blockPattern = '(?ms)(^[ 	]*match\s+/muralDisplay/main\s*\{)(.*?)(^[ 	]*\})'
$block = [regex]::Match($rules,$blockPattern)
if (-not $block.Success) {
    $container = [regex]::Match($rules,'(?m)^[ 	]*match\s+/databases/\{database\}/documents\s*\{')
    if (-not $container.Success -or
        $rules -notmatch 'service\s+cloud\.firestore\s*\{' -or
        $rules -notmatch 'function\s+owner\s*\(\)' -or
        $rules -notmatch 'function\s+operator\s*\(\)' -or
        $rules -notmatch 'function\s+nonempty\s*\(' -or
        $rules -match '/muralDisplay\b') {
        throw 'O arquivo deve conter as regras completas da Arena. Nenhum arquivo foi alterado.'
    }
    $newBlock = @'
  match /muralDisplay/main {
   allow read: if true;
   allow create, update: if (owner() || (operator() &&
      get(/databases/$(database)/documents/users/$(request.auth.uid)).data.get('permissions',[]).hasAll(['muralPublish','adjustBars'])))
    && request.resource.data.keys().hasOnly(['title','subtitle','seconds','accent','auto','results','agenda','partners','news','sequence','transition','ballMotion','ballSeconds'])
    && nonempty(request.resource.data.title,100) && nonempty(request.resource.data.subtitle,220)
    && request.resource.data.seconds is int && request.resource.data.seconds >= 3 && request.resource.data.seconds <= 60
    && request.resource.data.accent is string && request.resource.data.accent.matches('#[0-9a-fA-F]{6}')
    && request.resource.data.auto is bool && request.resource.data.results is bool
    && request.resource.data.agenda is bool && request.resource.data.partners is bool
    && request.resource.data.get('news',false) is bool
    && request.resource.data.get('sequence','interleave') in ['interleave','notices','games']
    && request.resource.data.get('transition','random') in ['random','fade','rise','slide','none']
    && request.resource.data.get('ballMotion','random') in ['random','horizontal','off']
    && request.resource.data.get('ballSeconds',3) is int
    && request.resource.data.get('ballSeconds',3) >= 1
    && request.resource.data.get('ballSeconds',3) <= 15;
  }
'@
    $rules = $rules.Insert($container.Index + $container.Length,"`r`n" + $newBlock)
    $block = [regex]::Match($rules,$blockPattern)
}
$body = $block.Groups[2].Value
if (-not $body.Contains("'viewportHeight','maxItems'")) {
    $keysPattern = "(?m)(request\.resource\.data\.keys\(\)\.hasOnly\(\[[^\r\n]+)(\]\))"
    $endPattern = ';(?=\s*$)'
    if ([regex]::Matches($body,$keysPattern).Count -ne 1 -or -not [regex]::IsMatch($body,$endPattern)) {
        throw 'A validacao do mural tem uma estrutura diferente. Nenhum arquivo foi alterado.'
    }
    $body = [regex]::Replace($body,$keysPattern,'${1},''viewportHeight'',''maxItems''${2}')
    $validation = @'

    && request.resource.data.get('viewportHeight',360) is int
    && request.resource.data.get('viewportHeight',360) >= 220
    && request.resource.data.get('viewportHeight',360) <= 640
    && request.resource.data.get('maxItems',12) is int
    && request.resource.data.get('maxItems',12) >= 1
    && request.resource.data.get('maxItems',12) <= 50;
'@
    $body = [regex]::Replace($body,$endPattern,$validation)
    $group = $block.Groups[2]
    $rules = $rules.Remove($group.Index,$group.Length).Insert($group.Index,$body)
}
$changes[$rulesPath] = $rules
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host "Painel publico atualizado. Regras ajustadas em $rulesPath."
