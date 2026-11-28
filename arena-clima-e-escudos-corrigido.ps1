$ErrorActionPreference = 'Stop'
$utf8 = [System.Text.UTF8Encoding]::new($false)
$updates = @()
$pattern = '(?<prefix>\bsrc\s*=\s*["''](?:\./)?app\.js)(?:\?v=[^"'']*)?(?=["''])'
foreach ($file in @('index.html','painel.html')) {
    $path = (Resolve-Path -LiteralPath $file).Path
    $html = [IO.File]::ReadAllText($path)
    if ([regex]::Matches($html,$pattern).Count -ne 1) {
        throw ('Referencia ao app.js nao encontrada em ' + $file)
    }
    $html = [regex]::Replace($html,$pattern,'${prefix}?v=clima-compartilhado-1')
    $css = '(?<prefix>\bhref\s*=\s*["''](?:\./)?style\.css)(?:\?v=[^"'']*)?(?=["''])'
    if ([regex]::Matches($html,$css).Count -ne 1) { throw ('Referencia ao style.css nao encontrada em ' + $file) }
    $updates += @{Path=$path; Content=[regex]::Replace($html,$css,'${prefix}?v=clima-compartilhado-1')}
}
$cssPath = (Resolve-Path -LiteralPath 'style.css').Path
$cssText = [IO.File]::ReadAllText($cssPath)
$rules = @'
.arena-external-team { display:grid; justify-items:center; gap:4px; min-width:0; }
.arena-external-team img { inline-size:34px; block-size:34px; object-fit:contain; }
.arena-external-score > a { display:inline-flex; align-items:center; min-block-size:44px; }
'@
if (-not $cssText.Contains('.arena-external-team img')) {
    $nl = [Environment]::NewLine
    $updates += @{Path=$cssPath;Content=$cssText+$nl+$rules+$nl}
}
$temp = [IO.Path]::GetTempFileName()
try {
    $patch = @'
diff --git a/.github/scripts/atualizar-placares.py b/.github/scripts/atualizar-placares.py
index 284f144..e257734 100644
--- a/.github/scripts/atualizar-placares.py
+++ b/.github/scripts/atualizar-placares.py
@@ -28,6 +28,7 @@ for item in data["response"]:
         continue
     rows.append({"league": competition, "round": league.get("round", ""),
                  "home": teams["home"]["name"], "away": teams["away"]["name"],
+                 "homeLogo": teams["home"].get("logo", ""), "awayLogo": teams["away"].get("logo", ""),
                  "date": fixture["date"], "status": fixture["status"]["short"],
                  "minute": fixture["status"].get("elapsed"),
                  "score": [goals["home"], goals["away"]]})
diff --git a/app.js b/app.js
index 6090447..8114e1a 100644
--- a/app.js
+++ b/app.js
@@ -1458,6 +1458,7 @@ function gameBarPinButton(pinned) {
   const label = gameBarPinLabel(pinned);
   return `<button type="button" class="arena-game-bar-pin" data-game-bar-pin aria-pressed="${pinned}" aria-label="${label}" title="${label}">${arenaIcon(pinned ? "pin" : "unpin")}</button>`;
 }
+let sharedWeatherAppearance=null;
 const canAdjustBars=()=>Boolean(admin&&(role==="admin"||(role==="operator"&&operatorPermissions.includes("adjustBars"))));
 function gameBarSettingsButton(key="games") {
   if(!canAdjustBars())return "";
@@ -1466,11 +1467,12 @@ function gameBarSettingsButton(key="games") {
 function applyGameBarPreferences(prefs, bar=$("#arenaTopMatchMonitor")) {
   if(!bar)return;
   if(bar.dataset.customArea==="weather"){
-    const size=Number(prefs.iconSize),seconds=Number(prefs.iconSeconds);
+    const weather=sharedWeatherAppearance||prefs;
+    const size=Number(weather.iconSize),seconds=Number(weather.iconSeconds);
     if(size>=16&&size<=56)bar.style.setProperty("--arena-weather-icon-size",size+"px");
     else bar.style.removeProperty("--arena-weather-icon-size");
     bar.style.setProperty("--arena-weather-icon-seconds",(seconds>=1&&seconds<=12?seconds:3)+"s");
-    bar.dataset.weatherMotion=["drift","pulse","off"].includes(prefs.weatherMotion)?prefs.weatherMotion:"drift";
+    bar.dataset.weatherMotion=["drift","pulse","off"].includes(weather.weatherMotion)?weather.weatherMotion:"drift";
   }
   bar.classList.toggle("arena-game-bar-compact",prefs.compact===true);
   bar.style.setProperty("--game-bar-border",/^#[0-9a-f]{6}$/i.test(prefs.color||"")?prefs.color:"var(--accent)");
@@ -1512,7 +1514,8 @@ function showGameBarSettings(key="games") {
   dialog.id="arenaGameBarSettings";dialog.className="card";
   dialog.setAttribute("aria-labelledby","arenaGameBarSettingsTitle");
   const personal=readPersonalTools();
-  const prefs=key==="games"?personal.gameBar:personal.customAreas[key]||{};
+  const local=key==="games"?personal.gameBar:personal.customAreas[key]||{};
+  const prefs=key==="weather"?{...local,...sharedWeatherAppearance}:local;
   const names={"mural-quick":"Edição rápida",games:"Barra de jogos",weather:"Previsão do tempo","audience-monitor":"Audiência do painel público",navigation:"Atalhos e personalização",location:"Você está em",search:"Busca de funções","record-trash":"Lixeira de registros"};
   const title=names[key]||(key.startsWith("title:")?"Título da tela":"Seção de cadastros");
   const area=key==="games"?$("#arenaTopMatchMonitor"):
@@ -1569,15 +1572,30 @@ function showGameBarSettings(key="games") {
     catch(error){toast(error.message||"Não foi possível salvar o olho.",true);return false;}
     finally{button.disabled=false;}
   }
+  async function saveWeatherBar(values){
+    if(!cloud||C.demo)return true;
+    const button=form.querySelector('[type="submit"]');
+    button.disabled=true;
+    try{
+      await cloud.saveWeatherAppearance(values);
+      sharedWeatherAppearance=values;
+      return true;
+    }catch(error){toast(error.message||"Não foi possível sincronizar o clima.",true);return false;}
+    finally{button.disabled=false;}
+  }
   form.onsubmit=async event=>{
     event.preventDefault();event.stopPropagation();
     if(key==="audience-monitor"&&!await saveAudienceAppearance({
       size:form.elements.eyeSize.valueAsNumber,seconds:form.elements.eyeSeconds.valueAsNumber,motion:form.elements.eyeMotion.checked
     }))return;
-    saveGameBar({color:borderChanged?form.elements.color.value:prefs.color||"",background:form.elements.useBackground.checked?form.elements.background.value:"",buttons:form.elements.useButtons.checked?form.elements.buttons.value:"",compact:form.elements.compact.checked,large:form.elements.large.checked,hideLast:form.elements.hideLast?.checked===true,...(key==="weather"?{iconSize:form.elements.iconSize.valueAsNumber,iconSeconds:form.elements.iconSeconds.valueAsNumber,weatherMotion:form.elements.weatherMotion.value}:{})});
+    const weather=key==="weather"?{iconSize:form.elements.iconSize.valueAsNumber,
+      iconSeconds:form.elements.iconSeconds.valueAsNumber,weatherMotion:form.elements.weatherMotion.value}:null;
+    if(weather&&!await saveWeatherBar(weather))return;
+    saveGameBar({color:borderChanged?form.elements.color.value:prefs.color||"",background:form.elements.useBackground.checked?form.elements.background.value:"",buttons:form.elements.useButtons.checked?form.elements.buttons.value:"",compact:form.elements.compact.checked,large:form.elements.large.checked,hideLast:form.elements.hideLast?.checked===true,...weather});
   };
   dialog.querySelector("[data-game-bar-reset]").onclick=async()=>{
     if(key==="audience-monitor"&&!await saveAudienceAppearance({size:24,seconds:5,motion:true}))return;
+    if(key==="weather"&&!await saveWeatherBar({iconSize:30,iconSeconds:3,weatherMotion:"drift"}))return;
     saveGameBar({});
   };
   dialog.addEventListener("close",()=>{
@@ -2025,7 +2043,7 @@ async function boot() {
   }
   render();
   try {
-    const { connectSpark } = await import("./spark-store.js?v=central-audiencia-mural-1");
+    const { connectSpark } = await import("./spark-store.js?v=clima-compartilhado-1");
     cloud = await connectSpark({
       config: C,
       privateView: admin,
@@ -2422,8 +2440,14 @@ function updateExternalSports(){
  const scores=fresh&&data.games.length?data.games.map(game=>{
   const status=live.includes(game.status)?(age<=35*60000?"Em andamento":"Placar sem atualização recente"):
    ["FT","AET","PEN"].includes(game.status)?"Encerrado":({NS:"Agendado",TBD:"Horário a definir",PST:"Adiado",CANC:"Cancelado",SUSP:"Suspenso",INT:"Interrompido"}[game.status]||"Consulte a fonte");
-  const score=game.score.every(Number.isInteger)?game.score.join(" × "):"×";
-  return `<article class="arena-external-score"><small>${esc(game.league)}${game.round?" · "+esc(game.round):""}</small><h4 class="arena-external-match"><span>${esc(game.home)}</span><b>${esc(score)}</b><span>${esc(game.away)}</span></h4><p>${esc(status)}${game.status==="NS"&&game.date?" · "+esc(format(game.date)):""}${live.includes(game.status)&&age<=35*60000&&Number.isInteger(game.minute)?" · "+game.minute+"′":""}</p></article>`;
+  const score=Array.isArray(game.score)&&game.score.length===2&&game.score.every(Number.isInteger)?game.score.join(" × "):"×";
+  const teamBadge=(label,logo)=>{
+   const safe=typeof logo==="string"&&/^https:\/\/media\.api-sports\.io\/football\/teams\/\d+\.png$/.test(logo);
+   return `<span class="arena-external-team">${safe?`<img src="${esc(logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:""}<span>${esc(label)}</span></span>`;
+  };
+  const search=new URL("https://www.google.com/search");
+  search.searchParams.set("q",[game.home,game.away,game.league,data.day].join(" "));
+  return `<article class="arena-external-score"><small>${esc(game.league)}${game.round?" · "+esc(game.round):""}</small><h4 class="arena-external-match">${teamBadge(game.home,game.homeLogo)}<b>${esc(score)}</b>${teamBadge(game.away,game.awayLogo)}</h4><p>${esc(status)}${game.status==="NS"&&game.date?" · "+esc(format(game.date)):""}${live.includes(game.status)&&age<=35*60000&&Number.isInteger(game.minute)?" · "+game.minute+"′":""}</p><a href="${esc(search.href)}" target="_blank" rel="noopener noreferrer">Acompanhar partida ↗</a></article>`;
  }).join(""):`<p>${!data?"Placares indisponíveis no momento.":fresh?"Nenhuma partida publicada para hoje nas competições acompanhadas.":"Aguardando a atualização dos jogos de hoje."}</p>`;
  const markup=`<h2>${manage?"Publicação esportiva":"Jogos e notícias externas"}</h2>${kinds.map(kind=>`<section><h3>${externalSportsConfig[kind].label}</h3>${manage?`<button type="button" data-external-toggle="${kind}" aria-pressed="${Boolean(externalSports[kind])}">${externalSports[kind]?"Retirar do painel público":"Exibir no painel público"}</button>`:""}${kind==="scores"?`<p class="muted">Brasileirão Série A, Paulista e Libertadores · API-Football${data?.updatedAt?" · Consulta em "+esc(format(data.updatedAt)):""}</p><div class="arena-external-scores" tabindex="0" role="region" aria-label="Placares externos">${scores}</div>${fresh&&data.games.length>1?`<div class="toolbar"><button type="button" data-external-step="-1" aria-label="Placar externo anterior">←</button><button type="button" data-external-step="1" aria-label="Próximo placar externo">→</button></div>`:""}`:`<arena-news>Carregando manchetes…</arena-news><p><a href="https://agenciabrasil.ebc.com.br/esportes" target="_blank" rel="noopener noreferrer">Agência Brasil · Esportes ↗</a></p>`}</section>`).join("")}`;
  if(panel.dataset.content!==markup){
@@ -2452,6 +2476,11 @@ function syncExternalSports(){
  const scope=cloud&&!C.demo?admin?(user?.uid||""):"public":"";
  if(scope!==externalSportsScope){
   externalSportsStops.forEach(stop=>stop());externalSportsStops=[];externalSports={};externalSportsScope=scope;
+  if(scope)externalSportsStops.push(cloud.watchWeatherAppearance(value=>{
+   if(scope!==externalSportsScope)return;
+   sharedWeatherAppearance=value;
+   applyPersonalColors();
+  }));
   if(scope)externalSportsStops.push(cloud.watchAudienceAppearance(value=>{
    if(scope!==externalSportsScope)return;
    audienceAppearance={size:24,seconds:5,motion:true,...value};
diff --git a/spark-store.js b/spark-store.js
index ddfc5e1..e6e19ff 100644
--- a/spark-store.js
+++ b/spark-store.js
@@ -1256,6 +1256,14 @@ export async function connectSpark({
   }
   const canPublishMural = () => isOwner() || (authorized() && (profile?.permissions || []).includes("muralPublish"));
   return {
+    watchWeatherAppearance(update) {
+      return F.onSnapshot(F.doc(database,"weatherAppearance","main"),snap=>update(snap.data()||null),()=>update(null));
+    },
+    async saveWeatherAppearance(values) {
+      if(!isOwner()&&!(authorized()&&(profile?.permissions||[]).includes("adjustBars")))
+        throw Error("Sem autorização para personalizar barras.");
+      await F.setDoc(F.doc(database,"weatherAppearance","main"),values);
+    },
     watchAudienceAppearance(update) {
       return F.onSnapshot(F.doc(database,"audienceAppearance","main"),snap=>update(snap.data()||{}),()=>update({}));
     },
'@
    [IO.File]::WriteAllText($temp, ($patch -replace '\r\n', "`n") + "`n", $utf8)
    git apply --check $temp
    if ($LASTEXITCODE -ne 0) { throw 'Os arquivos locais diferem da versao esperada para clima e escudos. Nenhum arquivo foi alterado.' }
    git apply $temp
    if ($LASTEXITCODE -ne 0) { throw 'O Git interrompeu a aplicacao.' }
    foreach ($update in $updates) {
        [IO.File]::WriteAllText($update.Path,$update.Content,$utf8)
    }
    Write-Host 'Clima compartilhado e escudos atualizados.'
} finally {
    Remove-Item -LiteralPath $temp
}
