$ErrorActionPreference='Stop'
$p=Join-Path $PSScriptRoot 'app.js'
$bytes=[IO.File]::ReadAllBytes($p)
$bom=$bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$utf8=[Text.UTF8Encoding]::new($bom,$true)
$js=[IO.File]::ReadAllText($p,$utf8)
if ($js.Contains('const publicFollowKey = "arena-acompanhar-v1";')) { Write-Host 'Ajuste ja aplicado.'; return }
$nl=if ($js.Contains("`r`n")) { "`r`n" } else { "`n" }
function Trocar([string]$antes,[string]$depois) {
    $antes=($antes -split '\r?\n') -join $nl
    $depois=($depois -split '\r?\n') -join $nl
    if ([regex]::Matches($script:js,[regex]::Escape($antes)).Count -ne 1) {
        throw 'Versao inesperada do app.js. Nenhum arquivo foi alterado.'
    }
    $script:js=$script:js.Replace($antes,$depois)
}
$antes=@'
const requestedPublicArea = new URLSearchParams(location.search).get("area");
'@
$depois=@'
const publicMatchId = !admin ? new URLSearchParams(location.search).get("partida") : "";
const publicFollowKey = "arena-acompanhar-v1";
let followedPublic = new Set();
try {
 const saved = JSON.parse(localStorage.getItem(publicFollowKey));
 if (Array.isArray(saved)) followedPublic = new Set(saved.filter(entry=>typeof entry==="string"));
} catch {}
function arenaPublicLink(area,edition=publicEdition,matchId="") {
 const url = new URL(publicPanelURL(edition));
 if(area)url.searchParams.set("area",area);
 if(matchId)url.searchParams.set("partida",matchId);
 return url.href;
}
function publicFollowButton(kind,id) {
 const token=kind+":"+id, saved=followedPublic.has(token);
 return `<button type="button" data-public-follow="${esc(token)}" aria-pressed="${saved}">${saved?"Acompanhando":kind==="team"?"Acompanhar equipe":"Acompanhar partida"}</button>`;
}
function visibleArenaPublicMatch(m){return !m.testData&&!m.publicHidden;}
function publicMatchCards(rows,notice) {
 return rows.length?`<div class="grid">${rows.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(m=>matchCard(m)).join("")}</div>`:empty(notice);
}
function publicMatchSheet() {
 const match=state.matches.find(m=>m.id===publicMatchId&&visibleArenaPublicMatch(m));
 return `<section class="card"><h2>Ficha da partida</h2><div class="toolbar"><a class="button" href="${esc(arenaPublicLink("active"))}">Voltar aos jogos</a>${match?'<button type="button" data-copy-match-sheet>Copiar link da partida</button>':""}</div></section>`+
  (match?matchCard(match):empty("Partida indisponível ou ainda não publicada."));
}
function publicFollowingView() {
 const matches=state.matches.filter(m=>visibleArenaPublicMatch(m)&&(followedPublic.has("match:"+m.id)||[m.home,m.away].some(id=>followedPublic.has("team:"+id))));
 const teams=state.teams.filter(t=>!t.archived&&!t.testData&&followedPublic.has("team:"+t.id));
 return `<section class="card"><h2>Meu acompanhamento</h2><p>As escolhas ficam salvas neste navegador.</p><ul>${teams.map(t=>`<li>${esc(t.name)} ${publicFollowButton("team",t.id)}</li>`).join("")}</ul></section>`+publicMatchCards(matches,"Escolha uma partida ou equipe para acompanhar.");
}
function publicEditionView() {
 const matches=state.matches.filter(m=>visibleArenaPublicMatch(m)&&m.championshipId&&m.competition);
 if(!publicEdition){
  const editions=[...new Set(matches.map(m=>m.competition))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  return `<section class="card"><h2>Campeonatos</h2><div class="toolbar">${editions.map(edition=>`<a class="button" href="${esc(arenaPublicLink("edition",edition))}">${esc(edition)}</a>`).join("")||"<p>Nenhuma edição com partidas publicadas.</p>"}</div></section>`;
 }
 const rows=matches.filter(m=>!publicFilter||publicFilter===m.sport);
 return `<section class="card"><h2>${esc(publicEdition)}</h2><a class="button" href="${esc(arenaPublicLink("edition",""))}">Ver outras edições</a></section>`+
 '<h3>Agenda e jogos em andamento</h3>'+publicMatchCards(rows.filter(m=>!finalStatuses.includes(m.status)),"Nenhuma partida atual nesta seleção.")+
 '<h3>Resultados</h3>'+publicMatchCards(rows.filter(m=>finalStatuses.includes(m.status)),"Nenhum resultado nesta seleção.")+standingsPanel();
}
document.addEventListener("click",async event=>{
 if(admin)return;
 if(event.target.closest("[data-copy-match-sheet]")){
  const match=state.matches.find(m=>m.id===publicMatchId&&visibleArenaPublicMatch(m));
  if(!match)return;
  const url=arenaPublicLink("",publicEdition,match.id);
  try { await navigator.clipboard.writeText(url);toast("Link da partida copiado."); }
  catch { window.prompt("Copie o link da partida",url); }
  return;
 }
 const button=event.target.closest("[data-public-follow]");
 if(!button)return;
 const token=button.dataset.publicFollow;
 if(followedPublic.has(token))followedPublic.delete(token);
 else followedPublic.add(token);
 try { localStorage.setItem(publicFollowKey,JSON.stringify([...followedPublic])); }
 catch { toast("A escolha vale apenas enquanto a página estiver aberta.",true); }
 if(publicArea!=="following"){button.outerHTML=publicFollowButton(...token.split(/:(.*)/s).slice(0,2));return;}
 const hub=$("#publicHubContent");
 if(!hub)return;
 hub.innerHTML=publicFollowingView();
 const heading=hub.querySelector("h2");
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
});
const requestedPublicArea = new URLSearchParams(location.search).get("area");
'@
Trocar $antes $depois
$antes=@'
let publicArea=!admin&&["active","live","teams","gallery"].includes(requestedPublicArea)?requestedPublicArea:"active"
'@
$depois=@'
let publicArea=publicMatchId?"match":!admin&&["active","live","teams","gallery","edition","following"].includes(requestedPublicArea)?requestedPublicArea:"active"
'@
Trocar $antes $depois
$antes=@'
function publicHubContent(){
'@
$depois=@'
function publicHubContent(){
 if(publicArea==="match")return publicMatchSheet();
 if(publicArea==="following")return publicFollowingView();
 if(publicArea==="edition")return publicEditionView();
'@
Trocar $antes $depois
$antes=@'
["news","Notícias"],...(!C.demo?[["gallery","Fotos"]]:[])];
'@
$depois=@'
["news","Notícias"],...(!C.demo?[["gallery","Fotos"]]:[]),["edition","Campeonatos"],["following","Meu acompanhamento"]];
'@
Trocar $antes $depois
$antes=@'
${team && !C.demo ? `<div class="toolbar">${fanFavoriteButton(id)}</div>` : ""}
'@
$depois=@'
${team ? `<div class="toolbar">${!C.demo?fanFavoriteButton(id):""}${publicFollowButton("team",id)}</div>` : ""}
'@
Trocar $antes $depois
$antes=@'
<div class="match-bottom">${button && (role
'@
$depois=@'
<div class="match-bottom">${!admin&&!standby&&visibleArenaPublicMatch(m)?`<div class="toolbar">${publicArea==="match"?"":`<a class="button" href="${esc(arenaPublicLink("",publicEdition,m.id))}">Ver ficha da partida</a>`}${publicFollowButton("match",m.id)}</div>`:""}${button && (role
'@
Trocar $antes $depois
[IO.File]::WriteAllText($p,$js,$utf8)
Write-Host 'Ficha publica, acompanhamento e campeonatos instalados.' -ForegroundColor Green
