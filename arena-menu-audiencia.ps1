$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'app.js'
$bytes = [IO.File]::ReadAllBytes($arquivo)
$bom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$utf8 = [Text.UTF8Encoding]::new($bom, $true)
$js = [IO.File]::ReadAllText($arquivo, $utf8)
if ($js.Contains('arena-menu-audiencia-v1')) { Write-Host 'Menu ja instalado.'; return }
function Trocar([string]$antes,[string]$depois) {
    if ([regex]::Matches($script:js,[regex]::Escape($antes)).Count -ne 1) {
        throw "Trecho esperado ausente ou duplicado: $antes. Nenhum arquivo foi alterado."
    }
    $script:js = $script:js.Replace($antes,$depois)
}
$nl = if ($js.Contains("`r`n")) { "`r`n" } else { "`n" }
Trocar '["audience", "Audiência"],' ('["audience", "Acompanhamento"],' + $nl + '    ["audienceAppearance","Aparência do contador"],' + $nl + '    ["audienceFavorites","Favoritas da torcida"],')
Trocar ' {id:"games",title:"Jogos",intro:"Operação, agenda e resultados",sections:["overview","operation","matches","createMatch","standings","audience"]},' (' {id:"audience",title:"Audiência",intro:"Visitas ao painel público, contador e favoritas da torcida",sections:["audience","audienceAppearance","audienceFavorites"]},' + $nl + ' {id:"games",title:"Jogos",intro:"Operação, agenda e resultados",sections:["overview","operation","matches","createMatch","standings"]},')
Trocar 'function allowedWorkspaceSections(group){return group.sections.filter(id=>id==="mural"?' 'function allowedWorkspaceSections(group){return group.sections.filter(id=>id==="audienceAppearance"?canAdjustBars():id==="mural"?'
Trocar '...(canManageMural()?["mural"]:[]),...(canManageExternal()?["externalSports"]:[])].includes(section)' '...(canManageMural()?["mural"]:[]),...(canManageExternal()?["externalSports"]:[]),...(canAdjustBars()?["audienceAppearance"]:[])].includes(section)'
$views = @'
  // arena-menu-audiencia-v1
  if (section === "audienceAppearance") return C.demo || !canAdjustBars()
    ? empty("Aparência indisponível para este perfil.")
    : '<section class="card"><h2>Aparência do contador</h2><p>Ajuste o tamanho do ícone, a animação e o intervalo entre piscadas.</p><div class="toolbar"><button type="button" class="primary" data-game-bar-settings="audience-monitor">Configurar contador</button></div></section>';
  if (section === "audienceFavorites") return role === "admin" && !C.demo
    ? fanFavoritePanel() : empty("Consulta exclusiva da administração.");
'@
$views = ($views -split '\r?\n') -join $nl
Trocar '  if (section === "audience")return' ($views + $nl + '  if (section === "audience")return')
Trocar ' audience:{label:"Audiência",description:' (' audienceAppearance:{label:"Aparência do contador",description:"Personalize o indicador de audiência.",keywords:"olho piscar animação contador"},' + $nl + ' audienceFavorites:{label:"Favoritas da torcida",description:"Veja as equipes escolhidas pelo público.",keywords:"favoritas torcida votos"},' + $nl + ' audience:{label:"Acompanhamento",description:')
$preview = @'
  if (key==="audience-monitor") {
    const figure=document.createElement("figure");
    figure.innerHTML='<figcaption>Prévia do ícone</figcaption><span aria-hidden="true">'+passwordEye(false)+'</span>';
    form.querySelector('[type="submit"]').closest(".toolbar").before(figure);
    const icon=figure.querySelector("svg");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let animation;
    const refreshPreview=()=>{
      animation?.cancel();
      if (!icon) return;
      const size=Math.min(56,Math.max(16,form.elements.eyeSize.valueAsNumber||24));
      const seconds=Math.min(20,Math.max(1,form.elements.eyeSeconds.valueAsNumber||5));
      icon.style.width=size+"px";
      icon.style.height=size+"px";
      if (form.elements.eyeMotion.checked&&!reduced.matches) {
        animation=icon.animate?.([{transform:"scaleY(1)",offset:0},{transform:"scaleY(.12)",offset:.08},{transform:"scaleY(1)",offset:.16},{transform:"scaleY(1)",offset:1}],{duration:seconds*1000,iterations:Infinity});
      }
    };
    form.addEventListener("input",refreshPreview);
    reduced.addEventListener("change",refreshPreview);
    dialog.addEventListener("close",()=>{
      animation?.cancel();
      reduced.removeEventListener("change",refreshPreview);
    },{once:true});
    refreshPreview();
  }
'@
$preview = ($preview -split '\r?\n') -join $nl
Trocar '  async function saveAudienceAppearance(values){' ($preview + $nl + '  async function saveAudienceAppearance(values){')
[IO.File]::WriteAllText($arquivo,$js,$utf8)
Write-Host 'Menu Audiencia instalado no app.js.' -ForegroundColor Green
