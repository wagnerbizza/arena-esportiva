param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "  document.body.append(dialog);dialog.showModal();\n}\nfunction floatingGameClock()", "after": "  document.body.append(dialog);\n  dialog.show();\n  dialog.querySelector(\".arena-close-x\").focus({preventScroll:true});\n  const heading=dialog.querySelector(\".arena-dialog-heading\");\n  const listeners=new AbortController();\n  const options={signal:listeners.signal};\n  let drag;\n  function place(left,top){\n    const gap=8;\n    const width=document.documentElement.clientWidth;\n    const height=document.documentElement.clientHeight;\n    dialog.style.left=Math.max(gap,Math.min(left,width-dialog.offsetWidth-gap))+\"px\";\n    dialog.style.top=Math.max(gap,Math.min(top,height-dialog.offsetHeight-gap))+\"px\";\n    dialog.dataset.moved=\"\";\n  }\n  heading.addEventListener(\"pointerdown\",event=>{\n    if(!event.isPrimary||event.button!==0||event.target.closest(\"button\"))return;\n    const rect=dialog.getBoundingClientRect();\n    drag={id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top};\n    heading.setPointerCapture(event.pointerId);\n  },options);\n  heading.addEventListener(\"pointermove\",event=>{\n    if(drag?.id===event.pointerId)place(event.clientX-drag.x,event.clientY-drag.y);\n  },options);\n  heading.addEventListener(\"lostpointercapture\",()=>{drag=null;},options);\n  window.addEventListener(\"resize\",()=>{\n    if(!dialog.hasAttribute(\"data-moved\"))return;\n    const rect=dialog.getBoundingClientRect();\n    place(rect.left,rect.top);\n  },options);\n  dialog.addEventListener(\"keydown\",event=>{\n    if(event.key===\"Escape\"&&!event.defaultPrevented){\n      event.stopPropagation();\n      dialog.close();\n    }\n  },options);\n  dialog.addEventListener(\"close\",()=>listeners.abort(),{once:true});\n}\nfunction floatingGameClock()"}]}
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
/* Arena: janela móvel e molduras dos seletores de cor */
#arenaGameBarSettings {
  position:fixed;
  inset:50% auto auto 50%;
  transform:translate(-50%,-50%);
  z-index:600;
  margin:0;
  max-height:calc(100dvh - 16px);
  overflow:auto;
  box-shadow:0 8px 28px #0006;
}
#arenaGameBarSettings[data-moved] { transform:none; }
#arenaGameBarSettings .arena-dialog-heading {
  cursor:grab;
  touch-action:none;
  user-select:none;
}
#arenaGameBarSettings .arena-dialog-heading:active { cursor:grabbing; }
#arenaGameBarSettings input[type="color"] {
  border:2px solid var(--text);
  outline:1px solid var(--bg);
  outline-offset:1px;
}
#arenaGameBarSettings input[type="color"]:focus-visible {
  outline:2px solid var(--accent);
  outline-offset:3px;
}
'@
if (-not $changes['style.css'].Contains('/* Arena: janela móvel e molduras dos seletores de cor */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=janela-ajustes-movel-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Janela de ajustes e seletores de cor atualizados.'
