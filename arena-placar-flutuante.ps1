param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','spark-store.js','style.css','painel.html','index.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "const canManageExternal=()=>Object.keys(externalSportsConfig).some(canEditExternal);", "after": "const externalAuthorizationOptions=[\n ...Object.values(externalSportsConfig).map(item=>({...item,label:\"Publicar \"+item.label.toLowerCase()})),\n {permission:\"configureExternalMini\",label:\"Configurar mini placar e janela flutuante\"}\n];\nconst canConfigureExternalMini=()=>!C.demo&&(role===\"admin\"||(role===\"operator\"&&operatorPermissions.includes(\"configureExternalMini\")));\nconst canManageExternal=()=>canConfigureExternalMini()||Object.keys(externalSportsConfig).some(canEditExternal);"}, {"before": "function updateMuralMiniScore(data, today, age, live) {", "after": "let externalPipWindow=null;\nfunction externalPipOpen(){return Boolean(externalPipWindow&&!externalPipWindow.closed);}\nfunction updateExternalPip(mini){\n if(!externalPipOpen())return;\n const layout=externalPipWindow.document.querySelector(\"main\");\n const markup=mini?.outerHTML||\"<p>Aguardando placar ao vivo…</p>\";\n if(layout.dataset.markup!==markup){\n  layout.innerHTML=markup;\n  layout.dataset.markup=markup;\n }\n}\ndocument.addEventListener(\"click\",async event=>{\n const button=event.target.closest(\"[data-external-pip]\");\n if(!button||!window.documentPictureInPicture)return;\n if(externalPipOpen()){externalPipWindow.focus();return;}\n try{\n  const popup=await window.documentPictureInPicture.requestWindow({width:350,height:200});\n  externalPipWindow=popup;\n  popup.document.title=\"Placar da Arena\";\n  popup.document.documentElement.lang=\"pt-BR\";\n  const style=popup.document.createElement(\"style\");\n  style.textContent=`body{margin:0;background:#142634;color:#eef5fa;font:15px system-ui}\n  main{padding:12px}a{display:grid;gap:8px;color:inherit;text-decoration:none}\n  .arena-mini-scoreline{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px}\n  .arena-mini-team{display:grid;justify-items:center;text-align:center;overflow-wrap:anywhere}\n  img{width:30px;height:30px;object-fit:contain}small{color:#b7d5e3}`;\n  popup.document.head.append(style);\n  popup.document.body.append(popup.document.createElement(\"main\"));\n  popup.addEventListener(\"pagehide\",()=>{if(externalPipWindow===popup)externalPipWindow=null;},{once:true});\n  updateExternalPip(app.querySelector(\".arena-mural-mini\"));\n }catch{toast(\"Não foi possível abrir a janela flutuante.\",true);}\n});\nfunction updateExternalPipControl(section,mini){\n let button=section.querySelector(\"[data-external-pip]\");\n const enabled=externalMiniSettings.miniPipEnabled!==false;\n if(!enabled&&externalPipOpen())externalPipWindow.close();\n if(!enabled||!window.documentPictureInPicture||!mini){button?.remove();updateExternalPip(null);return;}\n if(!button){\n  button=document.createElement(\"button\");\n  button.type=\"button\";\n  button.dataset.externalPip=\"\";\n  button.textContent=\"Abrir placar flutuante\";\n  mini.after(button);\n }\n updateExternalPip(mini);\n}\n\nfunction updateMuralMiniScore(data, today, age, live) {"}, {"before": "if(!externalSports.scores||externalMiniSettings.miniEnabled===false){section?.remove();return;}", "after": "if(!externalSports.scores||externalMiniSettings.miniEnabled===false){section?.remove();if(externalPipOpen())externalPipWindow.close();return;}"}, {"before": " if(!game){mini?.remove();section.querySelector(\".arena-mini-events\")?.remove();return;}", "after": " if(!game){mini?.remove();section.querySelector(\".arena-mini-events\")?.remove();updateExternalPipControl(section,null);return;}"}, {"before": " if(mini.dataset.content!==content){mini.innerHTML=content;mini.dataset.content=content;}", "after": " if(mini.dataset.content!==content){mini.innerHTML=content;mini.dataset.content=content;}\n updateExternalPipControl(section,mini);"}, {"before": " <button type=\"submit\">Salvar mini placar</button></form>", "after": " <label><input type=\"checkbox\" name=\"miniPipEnabled\" ${externalMiniSettings.miniPipEnabled===false?\"\":\"checked\"}> Permitir placar flutuante em navegadores compatíveis</label>\n <button type=\"submit\">Salvar mini placar</button></form>"}, {"before": " panel.hidden=!kinds.length;", "after": " const showMiniSettings=manage&&canConfigureExternalMini();\n panel.hidden=!kinds.length&&!showMiniSettings;", "legacyBefore": " panel.hidden=!kinds.length;\n if(!kinds.length)return;"}, {"before": " if(!manage)updateMuralMiniScore(data,today,age,live);\n if(!kinds.length)return;", "after": " if(!manage)updateMuralMiniScore(data,today,age,live);\n if(!kinds.length&&!showMiniSettings)return;"}, {"before": "manage&&canEditExternal(\"scores\")?externalMiniForm(data,today)", "after": "showMiniSettings?externalMiniForm(data,today)"}, {"before": "if(kinds.includes(\"scores\")&&(!externalScoresRequest||Date.now()-externalScoresRequest>=externalMiniRefreshSeconds()*1000)&&!document.hidden){", "after": "if((kinds.includes(\"scores\")||showMiniSettings)&&(!externalScoresRequest||Date.now()-externalScoresRequest>=externalMiniRefreshSeconds()*1000)&&(!document.hidden||externalPipOpen())){"}, {"before": "if(!admin&&!document.hidden&&externalSports.scores)updateExternalSports();", "after": "if(!admin&&(!document.hidden||externalPipOpen())&&externalSports.scores)updateExternalSports();"}, {"before": " if(!canEditExternal(\"scores\")||!cloud)return;", "after": " if(!canConfigureExternalMini()||!cloud)return;"}, {"before": "miniGame,miniLink,miniWidth:Number(values.get(\"miniWidth\"))", "after": "miniGame,miniLink,miniPipEnabled:values.has(\"miniPipEnabled\"),miniWidth:Number(values.get(\"miniWidth\"))"}, {"before": "    [\"externalScores\",\"Publicar placares externos\"],", "after": "    [\"externalScores\",\"Publicar placares externos\"],\n    [\"configureExternalMini\",\"Configurar mini placar e janela flutuante\"],"}, {"before": "Object.entries(externalSportsConfig).map(([kind,item])=>", "after": "externalAuthorizationOptions.map(item=>"}, {"before": "Publicar ${item.label.toLowerCase()}</span></label>", "after": "${item.label}</span></label>"}, {"before": "Object.values(externalSportsConfig).filter(item=>permissions.includes(item.permission))", "after": "externalAuthorizationOptions.filter(item=>permissions.includes(item.permission))"}, {"before": "Object.values(externalSportsConfig).filter(item=>f.elements[item.permission]?.checked)", "after": "externalAuthorizationOptions.filter(item=>f.elements[item.permission]?.checked)"}, {"before": "externalScores:\"Publicar placares externos\",externalNews:", "after": "externalScores:\"Publicar placares externos\",configureExternalMini:\"Configurar mini placar e janela flutuante\",externalNews:"}, {"before": "spark-store.js?v=mini-placar-controles-1", "after": "spark-store.js?v=placar-flutuante-1"}, {"before": "miniRefreshSeconds:Number(values.get(\"miniRefreshSeconds\"))},externalSports.scores);", "after": "miniRefreshSeconds:Number(values.get(\"miniRefreshSeconds\"))});"}], "store": [{"before": "\"externalScores\",\"externalNews\",\"adjustBars\"", "after": "\"externalScores\",\"externalNews\",\"adjustBars\",\"configureExternalMini\""}, {"before": "async saveExternalMiniScore(values,enabled) {\n      if(!(isOwner()||(authorized()&&(profile?.permissions||[]).includes(\"externalScores\"))))", "after": "async saveExternalMiniScore(values) {\n      if(!(isOwner()||(authorized()&&(profile?.permissions||[]).includes(\"configureExternalMini\"))))"}, {"before": "current.exists()?values:{enabled:enabled===true,...values}", "after": "current.exists()?values:{enabled:false,...values}"}]}
'@
$settings = ConvertFrom-Json -InputObject $editsJson
foreach ($file in @('app.js','spark-store.js')) {
$editsByFile = if ($file -eq 'app.js') { $settings.edits } else { $settings.store }
$edits = $editsByFile
$app = $changes[$file]
$lineBreak = if ($app.Contains("`r`n")) { "`r`n" } else { "`n" }
foreach ($edit in $edits) {
    $before = $edit.before.Replace("`n",$lineBreak)
    $after = $edit.after.Replace("`n",$lineBreak)
    if ($app.Contains($after)) { continue }
    if ($edit.legacyBefore) {
        $legacy = $edit.legacyBefore.Replace("`n",$lineBreak)
        if ($app.Contains($legacy)) { $before = $legacy }
    }
    $at = $app.IndexOf($before,[StringComparison]::Ordinal)
    if ($at -lt 0 -or $app.IndexOf($before,$at+$before.Length,[StringComparison]::Ordinal) -ge 0) {
        throw "Trecho diferente em ${file}: $($edit.before.Split([char]10)[0].Substring(0,[Math]::Min(90,$edit.before.Split([char]10)[0].Length))). Nenhum arquivo foi alterado."
    }
    $app = $app.Remove($at,$before.Length).Insert($at,$after)
}
$changes[$file] = $app
}
$css = @'
/* Arena: controle do placar flutuante */
.arena-mural-live [data-external-pip] { min-block-size:44px; }
'@
if (-not $changes['style.css'].Contains('/* Arena: controle do placar flutuante */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html','index.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=placar-flutuante-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Placar flutuante instalado.'
