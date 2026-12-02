$ErrorActionPreference='Stop'
$p=Join-Path $PSScriptRoot 'app.js'
$b=[IO.File]::ReadAllBytes($p)
$bom=$b.Length -ge 3 -and $b[0] -eq 239 -and $b[1] -eq 187 -and $b[2] -eq 191
$utf8=[Text.UTF8Encoding]::new($bom,$true)
$codigo=[IO.File]::ReadAllText($p,$utf8)
if ($codigo.Contains('function schoolLogoForDocumentBranding()')) { Write-Host 'Ajuste ja aplicado.'; return }
$nl=if ($codigo.Contains("`r`n")) { "`r`n" } else { "`n" }
function Trocar([string]$a,[string]$b) {
    $a=($a -split '\r?\n') -join $nl
    $b=($b -split '\r?\n') -join $nl
    if ([regex]::Matches($script:codigo,[regex]::Escape($a)).Count -ne 1) {
        throw 'Versao inesperada do app.js. Nenhum arquivo foi alterado.'
    }
    $script:codigo=$script:codigo.Replace($a,$b)
}
$a=@'
const partnerSurfaces = {imageAuthorization:
'@
$b=@'
function schoolLogoForDocumentBranding() {
  const form=$("#registration-style");
  if (!form) return registrationStyleWithCurrentLogos().schoolLogo || "";
  return form.elements.schoolLogoURL.value.trim() || form.elements.schoolLogo.value;
}
const partnerSurfaces = {imageAuthorization:
'@
Trocar $a $b
$a=@'
    const surfaces=new FormData(event.target).getAll("surface").filter(id=>Object.hasOwn(partnerSurfaces,id));
'@
$b=@'
    const schoolLogo=schoolLogoForDocumentBranding();
    if(schoolLogo&&!safePartnerLogo(schoolLogo))throw Error("Confira o arquivo ou a URL HTTPS do logo da escola.");
    const surfaces=new FormData(event.target).getAll("surface").filter(id=>Object.hasOwn(partnerSurfaces,id));
'@
Trocar $a $b
$a=@'
{schoolLogo:registrationStyleWithCurrentLogos().schoolLogo??state.partners?.schoolLogo??"",layouts:window.ArenaDocuments.fromForm(event.target)}
'@
$b=@'
{schoolLogo,layouts:window.ArenaDocuments.fromForm(event.target)}
'@
Trocar $a $b
$a=@'
schoolLogo:registrationStyleWithCurrentLogos().schoolLogo??state.partners?.schoolLogo??"",layouts:window.ArenaDocuments.fromForm(form)
'@
$b=@'
schoolLogo:surface==="imageAuthorization"?schoolLogoForDocumentBranding():registrationStyleWithCurrentLogos().schoolLogo??state.partners?.schoolLogo??"",layouts:window.ArenaDocuments.fromForm(form)
'@
Trocar $a $b
$a=@'
      preview.srcdoc=imageAuthorizationHTML(branding,true);
'@
$b=@'
      preview.srcdoc=imageAuthorizationHTML({...branding,surfaces:[...new Set([...branding.surfaces,surface])]},true);
      const notes=[];
      if(!branding.surfaces.includes(surface))notes.push("Marque Aplicar identidade personalizada neste material para usar este layout no termo emitido.");
      if(!safePartnerLogo(branding.schoolLogo))notes.push("Adicione o logo da escola em Identidade da ficha para vê-lo no termo.");
      if(notes.length)message.textContent+=" "+notes.join(" ");
'@
Trocar $a $b
$a=@'
<h1>Termo de autorização de uso de imagem</h1>${brand("beside")}
'@
$b=@'
<h1>Termo de autorização de uso de imagem</h1>
'@
Trocar $a $b
[IO.File]::WriteAllText($p,$codigo,$utf8)
Write-Host 'Previa e salvamento do logo da escola ajustados.' -ForegroundColor Green
