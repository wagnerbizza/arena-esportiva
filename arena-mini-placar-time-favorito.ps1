param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "function updateMuralMiniScore(data, today, age, live) {", "after": "const externalFanStorageKey=\"arena-time-externo-favorito-v1\";\nlet externalFanTeam=\"\";\ntry{externalFanTeam=localStorage.getItem(externalFanStorageKey)||\"\";}catch{}\nfunction externalFanName(name){\n return String(name||\"\").normalize(\"NFD\").replace(/[\\u0300-\\u036f]/g,\"\").toLowerCase().replace(/[^a-z0-9]+/g,\" \").trim().replace(/ (fc|f c|futebol clube)$/,\"\");\n}\nfunction externalFanMatch(games, team){\n const key=externalFanName(team);\n return key?games.find(game=>[game.home,game.away].some(name=>externalFanName(name)===key)):undefined;\n}\ndocument.addEventListener(\"submit\",event=>{\n const form=event.target;\n if(form.id!==\"arenaExternalFanForm\")return;\n event.preventDefault();\n externalFanTeam=form.elements.team.value.trim().slice(0,80);\n form.elements.team.value=externalFanTeam;\n try{\n  if(externalFanTeam)localStorage.setItem(externalFanStorageKey,externalFanTeam);\n  else localStorage.removeItem(externalFanStorageKey);\n }catch{}\n updateExternalSports();\n});\ndocument.addEventListener(\"click\",event=>{\n const button=event.target.closest(\"[data-external-fan-default]\");\n if(!button)return;\n button.form.elements.team.value=\"\";\n button.form.requestSubmit();\n});\n\nfunction updateMuralMiniScore(data, today, age, live) {"}, {"before": "  header.after(section);", "after": "  section.insertAdjacentHTML(\"beforeend\",`<details class=\"arena-external-fan\"><summary>Meu time</summary><form id=\"arenaExternalFanForm\">\n   <label>Time favorito <input name=\"team\" list=\"arenaExternalFanTeams\" maxlength=\"80\" placeholder=\"Ex.: São Paulo\" value=\"${esc(externalFanTeam)}\"></label>\n   <datalist id=\"arenaExternalFanTeams\"></datalist>\n   <div class=\"toolbar\"><button type=\"submit\">Salvar time</button><button type=\"button\" data-external-fan-default>Usar seleção padrão</button></div>\n  </form><p class=\"muted\" data-external-fan-status role=\"status\"></p></details>`);\n  header.after(section);"}, {"before": " const game=games.find(item=>externalMiniGameKey(item)===preferred) ||", "after": " const favoriteGame=externalFanMatch(games,externalFanTeam);\n const game=favoriteGame||games.find(item=>externalMiniGameKey(item)===preferred) ||"}, {"before": " const status=section.querySelector(\"[data-mini-status]\");", "after": " const suggestions=section.querySelector(\"#arenaExternalFanTeams\");\n const names=[\"São Paulo\",...(data?.games||[]).flatMap(item=>[item.home,item.away])];\n const options=[...new Set(names.filter(Boolean))].map(name=>`<option value=\"${esc(name)}\"></option>`).join(\"\");\n if(suggestions.dataset.options!==options){suggestions.innerHTML=options;suggestions.dataset.options=options;}\n const fanStatus=section.querySelector(\"[data-external-fan-status]\");\n const fanText=externalFanTeam?`Time favorito: ${externalFanTeam}. ${favoriteGame?\"Jogo em destaque.\":\"Mostrando a seleção padrão enquanto o time não tem placar ao vivo.\"}`:\"Usando a seleção padrão.\";\n if(fanStatus.textContent!==fanText)fanStatus.textContent=fanText;\n const status=section.querySelector(\"[data-mini-status]\");"}, {"before": "<small>${esc(game.league)} · ${esc(time)}</small><strong class=\"arena-mini-scoreline\">", "after": "<small>${favoriteGame?\"Seu time · \":\"\"}${esc(game.league)} · ${esc(time)}</small><strong class=\"arena-mini-scoreline\">"}]}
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
/* Arena: preferência de torcida do visitante */
.arena-external-fan { max-inline-size:100%; }
.arena-external-fan summary { cursor:pointer; }
.arena-external-fan form { margin-block-start:8px; }
.arena-external-fan .toolbar { flex-wrap:wrap; }
'@
if (-not $changes['style.css'].Contains('/* Arena: preferência de torcida do visitante */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=mini-placar-time-favorito-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Time favorito do mini placar instalado.'
