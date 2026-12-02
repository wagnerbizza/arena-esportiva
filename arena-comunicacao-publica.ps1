$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'app.js'
$bytes = [IO.File]::ReadAllBytes($arquivo)
$bom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$utf8 = [Text.UTF8Encoding]::new($bom, $true)
$js = [IO.File]::ReadAllText($arquivo, $utf8)
if ($js.Contains('arena-comunicacao-publica-v1')) { Write-Host 'A tela propria ja foi instalada.'; return }
function Trocar([string]$antes, [string]$depois) {
    if ([regex]::Matches($script:js,[regex]::Escape($antes)).Count -ne 1) {
        throw "Trecho esperado ausente ou duplicado: $antes. Nenhum arquivo foi alterado."
    }
    $script:js = $script:js.Replace($antes,$depois)
}
$nl = if ($js.Contains("`r`n")) { "`r`n" } else { "`n" }
Trocar 'sections:["mural","externalSports"]' 'sections:["publicWeather","publicLive","mural","externalSports","publicTeamsArea","participantGallery"]'
Trocar '    ...(canManageMural()?[["mural","Mural de recados"]]:[]),' ('    ...(canManageMural()?[["mural","Mural de recados"]]:[]),' + $nl + '    ...(role==="admin"?[["publicWeather","Previsão do tempo"],["publicLive","Jogos ao vivo"],["publicTeamsArea","Equipes"],["participantGallery","Galeria de participantes"]]:[]),')
Trocar '  if(section==="mural")return canManageMural()?' ('  if(section==="participantGallery")return role==="admin"?''<div data-gallery-admin-page></div>'':empty("Galeria exclusiva da administra\u00e7\u00e3o.");' + $nl + '  if(section==="mural")return canManageMural()?')
Trocar ' mural:{label:"Mural de recados",' (' participantGallery:{label:"Galeria de participantes",description:"Adicione fotos e configure a galeria p\u00fablica.",keywords:"comunicacao galeria fotos imagens participantes"},' + $nl + ' mural:{label:"Mural de recados",')
Trocar '["fun","Diversão"],["news","Notícias"]];' ('["fun","Diversão"],["news","Notícias"],...(!C.demo?[["gallery","Fotos"]]:[])];')
Trocar ' if(publicArea==="news")return publicNews();' (' if(publicArea==="gallery")return ''<div data-gallery-public-page><section class="card" data-gallery-message><h2>Galeria de participantes</h2><p class="muted">Nenhuma foto dispon&iacute;vel no momento.</p></section></div>'';' + $nl + ' if(publicArea==="news")return publicNews();')
Trocar ' const editing = admin && role === "admin" && Boolean(app.querySelector("[data-mural-manage]"));' (' // arena-comunicacao-publica-v1' + $nl + ' const editing = admin && role === "admin" && section === "participantGallery";')
Trocar ' const anchor = editing ? app.querySelector("[data-mural-manage]") : !admin && app.querySelector("[data-mural-public]");' ' const anchor = editing ? app.querySelector("[data-gallery-admin-page]") : !admin && app.querySelector("[data-gallery-public-page]");'
Trocar '  if (galleryMount.previousElementSibling !== anchor) anchor.after(galleryMount);' ('  if (galleryMount.parentElement !== anchor) anchor.append(galleryMount);' + $nl + '  const message = anchor.querySelector("[data-gallery-message]");' + $nl + '  if (message) message.hidden = !galleryMount.hidden;')
Trocar ' anchor.after(current);' ' anchor.append(current);'
Trocar '  current.hidden = !photos.length;' ('  current.hidden = !photos.length;' + $nl + '  const message = current.parentElement?.querySelector("[data-gallery-message]");' + $nl + '  if (message) message.hidden = Boolean(photos.length);')
Trocar ('  current.hidden = true;' + $nl + '  clearInterval(galleryTimer);' + $nl + '  galleryRetry') ('  current.hidden = true;' + $nl + '  const message = current.parentElement?.querySelector("[data-gallery-message]");' + $nl + '  if (message) message.hidden = false;' + $nl + '  clearInterval(galleryTimer);' + $nl + '  galleryRetry')
Trocar 'title:"Comunicação",intro:"Comunicados e recados gerais"' 'title:"Comunicação pública",intro:"Previsão, jogos, recados, equipes e fotos"'
Trocar '["externalSports","Publicação esportiva"]' '["externalSports","Acompanhe jogos e notícias"]'
Trocar 'externalSports:{label:"Publicação esportiva"' 'externalSports:{label:"Acompanhe jogos e notícias"'
Trocar '  if(section==="externalSports")return externalSportsPanel(true);' ('  if(["publicWeather","publicLive","publicTeamsArea"].includes(section))return role==="admin"?publicCommunicationView(section):empty("Área exclusiva da administração.");' + $nl + '  if(section==="externalSports")return externalSportsPanel(true);')
$views = @'
function publicCommunicationView(id) {
 const publicLink = (area, label) => {
  const url = new URL(publicPanelURL());
  url.searchParams.set("area",area);
  return `<a class="button" href="${esc(url.href)}" target="_blank" rel="noopener">${label} ↗</a>`;
 };
 if(id==="publicWeather")return `<section class="card"><h2>Barra de previsão do tempo</h2>
  <p>A previsão aparece no topo do painel público. Abra os ajustes de aparência e animação da barra.</p>
  <div class="toolbar"><button type="button" data-game-bar-settings="weather">Configurar previsão</button>${publicLink("active","Abrir painel público")}</div></section>`;
 if(id==="publicLive")return `<section class="card"><h2>Jogos ao vivo</h2><p>Confira a situação das partidas e abra a cabine para atualizar os jogos.</p>
  <div class="toolbar"><button type="button" data-section="operation">Abrir cabine de operação</button>${publicLink("live","Ver jogos ao vivo no painel público")}</div></section>${liveStatusPanel("admin")}`;
 return `<section class="card"><h2>Equipes no painel público</h2><p>Abra o cadastro para gerenciar as equipes ou confira como elas aparecem para o público.</p>
  <div class="toolbar"><button type="button" data-section="teams">Gerenciar equipes</button>${publicLink("teams","Ver equipes no painel público")}</div></section>`;
}
'@
$views = ($views -split '\r?\n') -join $nl
Trocar 'function publicPanelURL(edition="") {' ($views + $nl + 'function publicPanelURL(edition="") {')
Trocar 'let publicArea="active",sportChallengeIndex' ('const requestedPublicArea = new URLSearchParams(location.search).get("area");' + $nl + 'let publicArea=!admin&&["active","live","teams","gallery"].includes(requestedPublicArea)?requestedPublicArea:"active",sportChallengeIndex')
Trocar ' participantGallery:{label:"Galeria de participantes"' (' publicWeather:{label:"Previsão do tempo",description:"Configure a barra de previsão.",keywords:"clima tempo"},' + $nl + ' publicLive:{label:"Jogos ao vivo",description:"Confira a situação pública dos jogos.",keywords:"partidas ao vivo placar"},' + $nl + ' publicTeamsArea:{label:"Equipes",description:"Consulte a exibição pública das equipes.",keywords:"equipes times público"},' + $nl + ' participantGallery:{label:"Galeria de participantes"')

[IO.File]::WriteAllText($arquivo, $js, $utf8)
Write-Host 'Menu Comunicacao publica e tela de fotos instalados.' -ForegroundColor Green
