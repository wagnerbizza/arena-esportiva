param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html','index.html','.github/workflows/placares-externos.yml')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "function externalMiniGameKey(game){", "after": "function externalMiniRefreshSeconds(){\n const seconds=externalMiniSettings.miniRefreshSeconds;\n return [15,30,60].includes(seconds)?seconds:30;\n}\nfunction externalMiniGameKey(game){"}, {"before": " mini.href=preferred===externalMiniGameKey(game)", "after": " const width=externalMiniSettings.miniWidth;\n mini.style.setProperty(\"--arena-mini-width\",(Number.isInteger(width)&&width>=180&&width<=480?width:280)+\"px\");\n mini.href=preferred===externalMiniGameKey(game)"}, {"before": " <button type=\"submit\">Salvar mini placar</button></form>", "after": " <label>Largura do mini placar (px)<input type=\"number\" name=\"miniWidth\" min=\"180\" max=\"480\" required value=\"${esc(externalMiniSettings.miniWidth??280)}\"></label>\n <label>Verificar novos placares<select name=\"miniRefreshSeconds\">${[15,30,60].map(seconds=>`<option value=\"${seconds}\" ${externalMiniRefreshSeconds()===seconds?\"selected\":\"\"}>${seconds} segundos</option>`).join(\"\")}</select></label>\n <p class=\"muted\">O mural procura novos dados nesse intervalo. A coleta na API é feita pelo GitHub Actions.</p>\n <button type=\"submit\">Salvar mini placar</button></form>"}, {"before": "Date.now()-externalScoresRequest>=60000", "after": "Date.now()-externalScoresRequest>=externalMiniRefreshSeconds()*1000"}, {"before": " await cloud.saveExternalMiniScore({miniEnabled:values.has(\"miniEnabled\"),miniRotate:values.has(\"miniRotate\"),miniGame,miniLink},externalSports.scores);", "after": " await cloud.saveExternalMiniScore({miniEnabled:values.has(\"miniEnabled\"),miniRotate:values.has(\"miniRotate\"),\n   miniGame,miniLink,miniWidth:Number(values.get(\"miniWidth\")),miniRefreshSeconds:Number(values.get(\"miniRefreshSeconds\"))},externalSports.scores);"}]}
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
/* Arena: largura configurável do mini placar */
.arena-mural-mini {
  inline-size:min(100%,var(--arena-mini-width,280px));
  margin-block-end:10px;
  padding:10px 14px;
}
.arena-mural-mini strong {
  font-size:1.12em;
  line-height:1.3;
}
@media (max-width:480px) {
  .arena-mural-mini { flex:0 1 100%; }
}
'@
if (-not $changes['style.css'].Contains('/* Arena: largura configurável do mini placar */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html','index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=mini-placar-tamanho-1')
}

$workflow = '.github/workflows/placares-externos.yml'
$previousCron = "'7,27,47 * * * *'"
$currentCron = "'7,22,37,52 * * * *'"
if (!$changes[$workflow].Contains($currentCron)) {
    if ([regex]::Matches($changes[$workflow],[regex]::Escape($previousCron)).Count -ne 1) {
        throw 'Agenda do workflow diferente da esperada. Nenhum arquivo foi alterado.'
    }
    $changes[$workflow] = $changes[$workflow].Replace($previousCron,$currentCron)
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Tamanho e atualizacao do mini placar instalados.'
