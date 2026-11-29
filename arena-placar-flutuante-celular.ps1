param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "let externalPipWindow=null;", "after": "let externalPipWindow=null;\nlet externalMobileScore=null;\nfunction updateExternalMobileScore(mini){\n if(!externalMobileScore)return;\n const status=externalMobileScore.querySelector(\"[data-mobile-score]\");\n const markup=mini?.outerHTML||\"<p>Aguardando placar ao vivo…</p>\";\n if(status.dataset.markup!==markup){\n  status.innerHTML=markup;\n  status.dataset.markup=markup;\n }\n}\nfunction closeExternalMobileScore(){\n externalMobileScore?.remove();\n externalMobileScore=null;\n}\nfunction openExternalMobileScore(){\n if(!externalMobileScore){\n  externalMobileScore=document.createElement(\"aside\");\n  externalMobileScore.className=\"arena-mobile-score\";\n  externalMobileScore.setAttribute(\"aria-label\",\"Placar flutuante dentro da Arena\");\n  externalMobileScore.innerHTML='<div class=\"arena-mobile-score-heading\"><strong>Placar ao vivo</strong><button type=\"button\" aria-label=\"Fechar placar flutuante\">×</button></div><div data-mobile-score></div>';\n  externalMobileScore.querySelector(\"button\").addEventListener(\"click\",()=>{\n   closeExternalMobileScore();\n   app.querySelector(\"[data-external-pip]\")?.focus({preventScroll:true});\n  });\n  document.body.append(externalMobileScore);\n }\n updateExternalMobileScore(app.querySelector(\".arena-mural-mini\"));\n}"}, {"before": " if(!button||!window.documentPictureInPicture)return;", "after": " if(!button)return;\n if(!window.documentPictureInPicture){openExternalMobileScore();return;}"}, {"before": " if(!enabled&&externalPipOpen())externalPipWindow.close();\n if(!enabled||!window.documentPictureInPicture||!mini){button?.remove();updateExternalPip(null);return;}", "after": " if(!enabled){\n  if(externalPipOpen())externalPipWindow.close();\n  closeExternalMobileScore();\n }\n updateExternalMobileScore(mini);\n if(!enabled||!mini){button?.remove();updateExternalPip(null);return;}"}, {"before": "  button.textContent=\"Abrir placar flutuante\";", "after": "  button.textContent=window.documentPictureInPicture?\"Abrir placar flutuante\":\"Fixar placar nesta página\";"}, {"before": "section?.remove();if(externalPipOpen())externalPipWindow.close();return;", "after": "section?.remove();if(externalPipOpen())externalPipWindow.close();closeExternalMobileScore();return;"}]}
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
/* Arena: placar flutuante dentro da página */
.arena-mobile-score {
  position:fixed;
  z-index:480;
  inset-inline-start:max(8px,env(safe-area-inset-left));
  inset-block-end:calc(8px + env(safe-area-inset-bottom));
  inline-size:min(19rem,calc(100vw - 82px));
  max-block-size:40dvh;
  overflow:auto;
  box-sizing:border-box;
  padding:8px;
  border:1px solid var(--accent);
  border-radius:12px;
  background:var(--panel);
  color:var(--text);
  box-shadow:0 5px 18px #0007;
}
.arena-mobile-score-heading { display:flex; align-items:center; justify-content:space-between; gap:6px; }
.arena-mobile-score-heading button { min-inline-size:44px; min-block-size:44px; padding:0; }
.arena-mobile-score .arena-mural-mini { inline-size:100%; margin:0; padding:6px; box-sizing:border-box; }
@media print { .arena-mobile-score { display:none; } }
'@
if (-not $changes['style.css'].Contains('/* Arena: placar flutuante dentro da página */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=placar-flutuante-celular-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Placar flutuante na pagina instalado.'
