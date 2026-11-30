$ErrorActionPreference = 'Stop'
$caminho = Join-Path $PSScriptRoot 'app.js'
$bytes = [IO.File]::ReadAllBytes($caminho)
$temBom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$encoding = [Text.UTF8Encoding]::new($temBom, $true)
$original = [IO.File]::ReadAllText($caminho, $encoding)

$antes = @'
setInterval(()=>{
 const box=app.querySelector("[data-mural-public]");
 if(!box||document.hidden||box.matches(":hover,:focus-within")||Date.now()<muralNext)return;
 muralNext=Date.now()+muralSettings.seconds*1000;
 showMuralSlide(!muralSettings.auto||muralPaused||muralMotion.matches||document.documentElement.classList.contains("reduce-motion")?0:1);
},1000);
'@

$depois = @'
function advanceMuralIfDue(){
 const box=app.querySelector("[data-mural-public]");
 if(!box||document.hidden||box.matches(":hover")||box.querySelector(":focus-visible")||Date.now()<muralNext)return;
 muralNext=Date.now()+muralSettings.seconds*1000;
 showMuralSlide(!muralSettings.auto||muralPaused||muralMotion.matches||document.documentElement.classList.contains("reduce-motion")?0:1);
}
document.addEventListener("visibilitychange",advanceMuralIfDue);
window.addEventListener("pageshow",advanceMuralIfDue);
setInterval(advanceMuralIfDue,1000);
'@

$quebra = if ($original.Contains("`r`n")) { "`r`n" } else { "`n" }
$antes = ($antes -split '\r?\n') -join $quebra
$depois = ($depois -split '\r?\n') -join $quebra

if ($original.Contains($depois)) {
    Write-Host 'A correcao do mural ja esta aplicada.'
    return
}

if ([regex]::Matches($original, [regex]::Escape($antes)).Count -ne 1) {
    throw 'O trecho do mural difere da versao esperada. O app.js foi preservado.'
}

[IO.File]::WriteAllText($caminho, $original.Replace($antes, $depois), $encoding)
Write-Host 'Correcao do mural aplicada no app.js.' -ForegroundColor Green
