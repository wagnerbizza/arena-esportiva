param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','.github/scripts/atualizar-placares.py','style.css','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": " const time=game.status===\"HT\"?\"Intervalo\":game.status===\"P\"?\"Pênaltis\":Number.isInteger(game.minute)?game.minute+\"′\":\"Em andamento\";\n const content=`<small>${esc(game.league)} · ${esc(time)}</small><strong>${esc(game.home)} ${esc(score)} ${esc(game.away)}</strong><small>Acompanhar partida ↗</small>`;", "after": " const phase={HT:\"Intervalo\",BT:\"Pausa na prorrogação\",P:\"Disputa de pênaltis\",INT:\"Jogo interrompido\",SUSP:\"Jogo suspenso\",ET:\"Prorrogação\"}[game.status];\n const minute=externalMiniMinute(game.minute,game.extra);\n const time=[phase,minute].filter(Boolean).join(\" · \")||\"Em andamento\";\n const team=(name,logo)=>`<span class=\"arena-mini-team\">${typeof logo===\"string\"&&/^https:\\/\\/media\\.api-sports\\.io\\/football\\/teams\\/\\d+\\.png$/.test(logo)?`<img src=\"${esc(logo)}\" alt=\"\" loading=\"lazy\" referrerpolicy=\"no-referrer\">`:\"\"}<span>${esc(name)}</span></span>`;\n const content=`<small>${esc(game.league)} · ${esc(time)}</small><strong class=\"arena-mini-scoreline\">${team(game.home,game.homeLogo)}<b>${esc(score)}</b>${team(game.away,game.awayLogo)}</strong><small>Acompanhar partida ↗</small>`;\n updateExternalMiniEvents(section,game.events);"}, {"before": " if(!game){mini?.remove();return;}", "after": " if(!game){mini?.remove();section.querySelector(\".arena-mini-events\")?.remove();return;}"}, {"before": "const live=[\"1H\",\"HT\",\"2H\",\"ET\",\"BT\",\"P\",\"LIVE\"];", "after": "const live=[\"1H\",\"HT\",\"2H\",\"ET\",\"BT\",\"P\",\"LIVE\",\"INT\",\"SUSP\"];"}, {"before": "function updateMuralMiniScore(data, today, age, live) {", "after": "function externalMiniMinute(minute,extra){\n if(!Number.isInteger(minute))return \"\";\n return minute+(Number.isInteger(extra)&&extra>0?\"+\"+extra:\"\")+\"′\";\n}\nfunction updateExternalMiniEvents(section,events){\n let box=section.querySelector(\".arena-mini-events\");\n if(!box){\n  box=document.createElement(\"details\");\n  box.className=\"arena-mini-events\";\n  box.innerHTML=\"<summary>Lances da partida</summary><div></div>\";\n  section.append(box);\n }\n const labels={Goal:\"Gol\",Card:\"Cartão\",subst:\"Substituição\",Var:\"VAR\",\n  \"Yellow Card\":\"Cartão amarelo\",\"Red Card\":\"Cartão vermelho\",\n  \"Second Yellow card\":\"Segundo cartão amarelo\",\"Missed Penalty\":\"Pênalti perdido\",\n  Penalty:\"Pênalti\",\"Normal Goal\":\"Gol\",\"Own Goal\":\"Gol contra\"};\n const markup=events?.length?`<ol>${events.slice().reverse().map(event=>{\n  const description=labels[event.detail]||labels[event.type]||event.detail||event.type||\"Lance\";\n  return `<li>${[externalMiniMinute(event.minute,event.extra),description,event.player,event.team].filter(Boolean).map(esc).join(\" · \")}</li>`;\n }).join(\"\")}</ol>`:`<p class=\"muted\">${Array.isArray(events)?\"Nenhum lance informado nesta atualização.\":\"A fonte ainda não disponibilizou os lances nesta atualização.\"}</p>`;\n const content=box.querySelector(\"div\");\n if(content.dataset.markup!==markup){content.innerHTML=markup;content.dataset.markup=markup;}\n}\nfunction updateMuralMiniScore(data, today, age, live) {"}], "collector": [{"before": "params = urlencode({\"date\": day, \"timezone\": \"America/Sao_Paulo\"})\nrequest = Request(\"https://v3.football.api-sports.io/fixtures?\" + params,\n                  headers={\"x-apisports-key\": key})\nwith urlopen(request, timeout=25) as response:\n    data = json.load(response)\nif data.get(\"errors\") or not isinstance(data.get(\"response\"), list):\n    raise SystemExit(\"A fonte de placares recusou a consulta. Confira o plano e a cota.\")", "after": "def fetch_fixtures(params):\n    request = Request(\"https://v3.football.api-sports.io/fixtures?\" + urlencode(params),\n                      headers={\"x-apisports-key\": key})\n    with urlopen(request, timeout=25) as response:\n        payload = json.load(response)\n        remaining = response.headers.get(\"x-ratelimit-requests-remaining\", \"\")\n    if payload.get(\"errors\") or not isinstance(payload.get(\"response\"), list):\n        raise ValueError(\"A fonte de placares recusou a consulta. Confira o plano e a cota.\")\n    return payload[\"response\"], int(remaining) if remaining.isdecimal() else 0\n\n\ntry:\n    fixtures, remaining = fetch_fixtures({\"date\": day, \"timezone\": \"America/Sao_Paulo\"})\nexcept ValueError as error:\n    raise SystemExit(str(error)) from None"}, {"before": "from urllib.request import Request, urlopen", "after": "from urllib.error import URLError\nfrom urllib.request import Request, urlopen"}, {"before": "rows = []\nfor item in data[\"response\"]:", "after": "rows = []\nlive_statuses = {\"1H\", \"HT\", \"2H\", \"ET\", \"BT\", \"P\", \"LIVE\"}\nnow = datetime.now(timezone.utc)\n# Reserve enough calls for the remaining scheduled 15-minute updates.\nscheduled_left = sum(60 * hour + minute > 60 * now.hour + now.minute\n                     for hour in range(24) for minute in (7, 22, 37, 52))\nhas_live = any(item[\"fixture\"][\"status\"][\"short\"] in live_statuses\n               and (item[\"league\"][\"id\"] in competitions\n                    or (item[\"league\"].get(\"country\") == \"Brazil\"\n                        and item[\"league\"][\"name\"] in {\"Paulista - A1\", \"Paulista A1\"}))\n               and \"events\" not in item for item in fixtures)\nlive_fixtures = {}\nif has_live and remaining > scheduled_left:\n    try:\n        live_rows, _ = fetch_fixtures({\"live\": \"all\", \"timezone\": \"America/Sao_Paulo\"})\n        live_fixtures = {item[\"fixture\"][\"id\"]: item for item in live_rows}\n    except (ValueError, URLError, TimeoutError):\n        print(\"Lances indisponíveis nesta consulta. Publicando os placares do dia.\")\n\nfor item in fixtures:\n    item = live_fixtures.get(item[\"fixture\"][\"id\"], item)"}, {"before": "                 \"minute\": fixture[\"status\"].get(\"elapsed\"),", "after": "                 \"minute\": fixture[\"status\"].get(\"elapsed\"),\n                 \"extra\": fixture[\"status\"].get(\"extra\"),\n                 \"events\": [\n                     {\"minute\": event.get(\"time\", {}).get(\"elapsed\"),\n                      \"extra\": event.get(\"time\", {}).get(\"extra\"),\n                      \"team\": (event.get(\"team\") or {}).get(\"name\"),\n                      \"player\": (event.get(\"player\") or {}).get(\"name\"),\n                      \"type\": event.get(\"type\"), \"detail\": event.get(\"detail\")}\n                     for event in item.get(\"events\", [])\n                 ] if isinstance(item.get(\"events\"), list) else None,"}], "separate": [{"before": " const field=header.querySelector(\".arena-mural-field\");\n let mini=header.querySelector(\".arena-mural-mini\");", "after": " let section=header.parentElement.querySelector(\".arena-mural-live\");\n if(!externalSports.scores||externalMiniSettings.miniEnabled===false){section?.remove();return;}\n if(!section){\n  section=document.createElement(\"section\");\n  section.className=\"arena-mural-live\";\n  section.setAttribute(\"aria-labelledby\",\"arenaMuralLiveTitle\");\n  section.innerHTML='<h3 id=\"arenaMuralLiveTitle\">Jogos externos ao vivo</h3><p class=\"muted\" data-mini-status></p>';\n  header.after(section);\n }\n let mini=section.querySelector(\".arena-mural-mini\");"}, {"before": " field.hidden=Boolean(game);\n if(!game){mini?.remove();return;}", "after": " const status=section.querySelector(\"[data-mini-status]\");\n const detail=!data?\"Aguardando os dados da fonte de placares.\":\n  data.day!==today||!Number.isFinite(age)||age<0||age>35*60000?\"Aguardando dados recentes para exibir um placar ao vivo.\":\n  game?\"Última atualização da fonte: \"+format(data.updatedAt)+\". Os gols podem aparecer com atraso.\":\n  \"Nenhum jogo com placar ao vivo nesta atualização. Última consulta: \"+format(data.updatedAt)+\".\";\n if(status.textContent!==detail)status.textContent=detail;\n if(!game){mini?.remove();return;}"}, {"before": "  header.append(mini);", "after": "  status.before(mini);"}, {"before": " · ${esc(time)} · ${esc(format(data.updatedAt))}</small>", "after": " · ${esc(time)}</small>"}]}
'@
$settings = ConvertFrom-Json -InputObject $editsJson
foreach ($file in @('app.js','.github/scripts/atualizar-placares.py')) {
$edits = if ($file -eq 'app.js') { $settings.edits } else { $settings.collector }
$app = $changes[$file]
if ($file -eq 'app.js' -and !$app.Contains('section.className="arena-mural-live"')) {
    $edits = @($settings.separate) + @($edits)
}
$lineBreak = if ($app.Contains("`r`n")) { "`r`n" } else { "`n" }
foreach ($edit in $edits) {
    $before = $edit.before.Replace("`n",$lineBreak)
    $after = $edit.after.Replace("`n",$lineBreak)
    if ($app.Contains($after)) { continue }
    $at = $app.IndexOf($before,[StringComparison]::Ordinal)
    if ($at -lt 0 -or $app.IndexOf($before,$at+$before.Length,[StringComparison]::Ordinal) -ge 0) {
        throw "Trecho diferente em ${file}: $($edit.before.Split([char]10)[0].Substring(0,[Math]::Min(90,$edit.before.Split([char]10)[0].Length))). Nenhum arquivo foi alterado."
    }
    $app = $app.Remove($at,$before.Length).Insert($at,$after)
}
$changes[$file] = $app
}
$css = @'
/* Arena: escudos e lances do mini placar */
.arena-mini-scoreline { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); align-items:center; gap:8px; }
.arena-mini-team { display:grid; justify-items:center; gap:4px; text-align:center; overflow-wrap:anywhere; }
.arena-mini-team img { width:32px; height:32px; object-fit:contain; }
.arena-mini-scoreline > b { white-space:nowrap; }
.arena-mini-events ol { max-block-size:15rem; overflow:auto; padding-inline-start:24px; }
.arena-mini-events li { margin-block:4px; }
.arena-mini-events summary { cursor:pointer; }
'@
$separateCss = @'
/* Arena: área independente de placares ao vivo no mural */
.arena-mural-live {
  display:grid;
  justify-items:start;
  gap:8px;
  margin-block:12px 16px;
  padding:12px;
  border:1px solid var(--line);
  border-radius:12px;
}
.arena-mural-live :is(h3,p,.arena-mural-mini) { margin:0; }
.arena-mural-live .arena-mural-mini { max-inline-size:100%; }
'@
if (!$changes['style.css'].Contains('/* Arena: área independente de placares ao vivo no mural */')) {
    $changes['style.css'] += "`r`n" + $separateCss + "`r`n"
}
if (-not $changes['style.css'].Contains('/* Arena: escudos e lances do mini placar */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=mini-placar-lances-2')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Escudos e lances do mini placar instalados.'
