param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "<span class=\"status\">${C.demo ? \"Demonstração\" : role === \"admin\" ? \"Administrador principal\" : \"Operador\"}</span>", "after": "${C.demo ? '<span class=\"status\">Demonstração</span>' : \"\"}"}, {"before": "<strong>${esc(label)}</strong><small>${esc(accountRole())} · <span data-connection-label></span></small>", "after": "<strong>${esc(label)}</strong><small class=\"arena-header-role\">${esc(accountRole())}</small><small class=\"arena-header-connection\" data-connection-label></small>"}]}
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
/* Arena: identidade no cabeçalho */
.account-summary > .arena-header-role { display:block; margin-block-start:3px; }
.account-summary > .arena-header-connection { display:block; margin-block-start:3px; }
.account-summary > .arena-header-connection:empty { display:none; }
'@
if (-not $changes['style.css'].Contains('/* Arena: identidade no cabeçalho */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=identidade-cabecalho-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Cabecalho do painel atualizado.'
