$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot 'app.js'
$bytes = [IO.File]::ReadAllBytes($path)
$bom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$utf8 = [Text.UTF8Encoding]::new($bom, $true)
$js = [IO.File]::ReadAllText($path, $utf8)
if ($js.Contains('arena-galeria-participantes-v1')) { Write-Host 'Galeria ja instalada.'; return }
$anchor = 'function updateMural(){'
if ([regex]::Matches($js,[regex]::Escape($anchor)).Count -ne 1) {
    throw 'O mural esperado nao foi localizado. Nenhum arquivo foi alterado.'
}
$feature = @'
// arena-galeria-participantes-v1
const galleryDefaults = { enabled:false, limit:8, width:100, height:320, fit:"contain",
 transition:"fade", seconds:5, auto:true, accent:"#15c3ed", background:"#14202b", photos:[] };
let galleryMount, galleryStop, galleryCloud, galleryDraft, galleryBusy = false;
let galleryTimer, galleryRetry, galleryIsEditing;
const galleryMedia = matchMedia("(prefers-reduced-motion: reduce)");
const galleryValidPhoto = photo => typeof photo === "string" && photo.length <= 102500 &&
 /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo);

function refreshArenaGallery() {
 const editing = admin && role === "admin" && Boolean(app.querySelector("[data-mural-manage]"));
 const anchor = editing ? app.querySelector("[data-mural-manage]") : !admin && app.querySelector("[data-mural-public]");
 if (anchor && galleryMount && galleryCloud === cloud && galleryIsEditing === editing) {
  if (galleryMount.previousElementSibling !== anchor) anchor.after(galleryMount);
  return;
 }
 galleryStop?.();
 clearTimeout(galleryRetry);
 clearInterval(galleryTimer);
 galleryMount?.remove();
 galleryMount = null;
 galleryCloud = cloud;
 if (!anchor || !cloud || C.demo) return;
 const current = document.createElement("section");
 current.className = "card";
 current.hidden = true;
 current.setAttribute("aria-labelledby", "arenaGalleryTitle");
 anchor.after(current);
 galleryMount = current;
 galleryIsEditing = editing;
 const {F,database} = cloud;
 const ref = F.doc(database,"publicParticipantGallery","main");
 if (editing) {
  current.hidden = false;
  current.innerHTML = `<h2 id="arenaGalleryTitle">Galeria de participantes</h2>
   <form data-gallery-form><fieldset class="arena-mural-options"><legend>Exibi&ccedil;&atilde;o p&uacute;blica</legend>
   <label class="confirmation-check"><input type="checkbox" name="enabled"> Exibir galeria no painel p&uacute;blico</label>
   <label>Quantidade exibida <input required type="number" name="limit" min="1" max="8"></label>
   <label>Largura (%) <input required type="number" name="width" min="40" max="100"></label>
   <label>Altura (px) <input required type="number" name="height" min="140" max="640"></label>
   <label>Enquadramento <select name="fit"><option value="contain">Foto inteira</option><option value="cover">Preencher</option></select></label>
   <label>Transi&ccedil;&atilde;o <select name="transition"><option value="fade">Suave</option><option value="slide">Deslizar</option><option value="none">Sem efeito</option></select></label>
   <label>Segundos por foto <input required type="number" name="seconds" min="2" max="30"></label>
   <label class="confirmation-check"><input type="checkbox" name="auto"> Troca autom&aacute;tica</label>
   <label>Cor da borda <input type="color" name="accent"></label>
   <label>Cor do fundo <input type="color" name="background"></label></fieldset>
   <label>Adicionar foto <input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
   <small>At&eacute; 8 fotos. Adicione somente imagens autorizadas para exibi&ccedil;&atilde;o p&uacute;blica.</small>
   <div data-gallery-previews class="toolbar"></div>
   <div class="toolbar"><button type="submit" class="primary" disabled>Salvar galeria</button></div>
   <p role="status" data-gallery-status>Carregando galeria&hellip;</p></form>`;
  const form = current.querySelector("form");
  const message = current.querySelector("[data-gallery-status]");
  const save = form.querySelector("[type=submit]");
  const previews = current.querySelector("[data-gallery-previews]");
  const renderPreviews = () => {
   previews.replaceChildren();
   galleryDraft.photos.forEach((src, index) => {
    const figure = document.createElement("figure");
    const image = new Image(94,68);
    image.src = src;
    image.alt = "Foto " + (index+1);
    image.style.objectFit = "contain";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remover";
    remove.setAttribute("aria-label","Remover foto " + (index+1));
    remove.onclick = () => { galleryDraft.photos.splice(index,1);renderPreviews(); };
    figure.append(image,remove);
    previews.append(figure);
   });
  };
  let loaded = false;
  galleryDraft = null;
  F.getDocFromServer(ref).then(snap => {
   if (!current.isConnected || galleryMount !== current) return;
   galleryDraft = {...galleryDefaults,...snap.data()};
   galleryDraft.photos = Array.isArray(galleryDraft.photos) ? galleryDraft.photos.filter(galleryValidPhoto).slice(0,8) : [];
   for (const [name,value] of Object.entries(galleryDefaults)) {
    if (name==="photos") continue;
    if (typeof value==="boolean") form.elements[name].checked = galleryDraft[name];
    else form.elements[name].value = galleryDraft[name];
   }
   loaded = true;
   save.disabled = false;
   message.textContent = "";
   renderPreviews();
  }).catch(() => { message.textContent = "Não foi possível acessar a galeria. Confira as regras publicadas."; });
  form.elements.photo.onchange = async () => {
   const file = form.elements.photo.files[0];
   form.elements.photo.value = "";
   if (!file || !loaded || galleryBusy) return;
   if (galleryDraft.photos.length >= 8) { message.textContent = "Remova uma das 8 fotos antes de adicionar outra."; return; }
   if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>12*1024*1024) {
    message.textContent = "Use JPG, PNG ou WebP de até 12 MB."; return;
   }
   galleryBusy = true;
   save.disabled = true;
   try {
    const photo = await encodeArenaGalleryPhoto(file);
    if (galleryMount !== current) return;
    galleryDraft.photos.push(photo);
    renderPreviews();
    message.textContent = "Foto adicionada. Salve para aplicar.";
   } catch (error) { message.textContent = error.message; }
   finally { galleryBusy = false; save.disabled = false; }
  };
  form.onsubmit = async event => {
   event.preventDefault();
   if (!loaded || galleryBusy || role!=="admin") return;
   const next = {photos:[...galleryDraft.photos]};
   for (const [name,value] of Object.entries(galleryDefaults)) {
    if (name==="photos") continue;
    const input = form.elements[name];
    next[name] = typeof value==="boolean" ? input.checked : typeof value==="number" ? input.valueAsNumber : input.value;
   }
   galleryBusy = true;
   save.disabled = true;
   try { await F.setDoc(ref,next);message.textContent = "Galeria salva."; }
   catch (_) { message.textContent = "Não foi possível salvar a galeria. Confira a conexão e as regras."; }
   finally { galleryBusy = false;save.disabled = false; }
  };
  return;
 }
 let index = 0, paused = false;
 current.innerHTML = '<h2 id="arenaGalleryTitle">Galeria de participantes</h2><img alt="" loading="lazy"><div class="toolbar"><button type="button" data-prev aria-label="Foto anterior">&larr;</button><span data-position></span><button type="button" data-next aria-label="Pr&oacute;xima foto">&rarr;</button><button type="button" data-pause>Pausar</button></div>';
 const image = current.querySelector("img");
 const position = current.querySelector("[data-position]");
 const pause = current.querySelector("[data-pause]");
 let photos = [], settings;
 const show = (step=0) => {
  if (!photos.length) return;
  index = (index+step+photos.length)%photos.length;
  image.src = photos[index];
  image.alt = "Foto dos participantes " + (index+1) + " de " + photos.length;
  position.textContent = (index+1)+" / "+photos.length;
  if (!galleryMedia.matches && step && settings.transition!=="none") {
   image.animate?.(settings.transition==="slide"?[{opacity:.35,transform:"translateX(12px)"},{opacity:1,transform:"none"}]:[{opacity:.25},{opacity:1}],{duration:280});
  }
 };
 current.querySelector("[data-prev]").onclick = () => show(-1);
 current.querySelector("[data-next]").onclick = () => show(1);
 pause.onclick = () => { paused=!paused;pause.textContent=paused?"Retomar":"Pausar"; };
 const watch = () => {
  if (galleryMount !== current) return;
  galleryStop = F.onSnapshot(ref,snap => {
  const data = snap.data();
  clearInterval(galleryTimer);
  photos = data?.enabled && Array.isArray(data.photos) ? data.photos.filter(galleryValidPhoto).slice(0,Math.min(8,data.limit)) : [];
  current.hidden = !photos.length;
  if (!photos.length) return;
  settings = data;
  index = 0;
  current.style.borderColor = data.accent;
  current.style.backgroundColor = data.background;
  current.style.width = data.width+"%";
  current.style.marginInline = "auto";
  image.style.cssText = "display:block;width:100%;max-height:64dvh;border-radius:10px;";
  image.style.height = data.height+"px";
  image.style.objectFit = data.fit;
  current.querySelector(".toolbar").hidden = photos.length<2;
  pause.hidden = !data.auto;
  show();
  if (data.auto && photos.length>1) galleryTimer = setInterval(() => {
   if (!document.hidden && !galleryMedia.matches && !paused && !current.matches(":hover,:focus-within")) show(1);
  },data.seconds*1000);
 }, () => {
  current.hidden = true;
  clearInterval(galleryTimer);
  galleryRetry = setTimeout(watch,30000);
  });
 };
 watch();
}

async function encodeArenaGalleryPhoto(file) {
 const bitmap = await createImageBitmap(file);
 try {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Não foi possível preparar esta imagem.");
  for (const side of [1280,960,720,540,400]) {
   const scale = Math.min(1,side/Math.max(bitmap.width,bitmap.height));
   canvas.width = Math.max(1,Math.round(bitmap.width*scale));
   canvas.height = Math.max(1,Math.round(bitmap.height*scale));
   ctx.fillStyle = "#fff";
   ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for (const quality of [.8,.62,.46]) {
    const src = canvas.toDataURL("image/jpeg",quality);
    if (galleryValidPhoto(src)) return src;
   }
  }
  throw Error("A foto não coube no limite. Use uma imagem menor.");
 } finally { bitmap.close(); }
}
'@
$break = if ($js.Contains("`r`n")) { "`r`n" } else { "`n" }
$feature = ($feature -split '\r?\n') -join $break
$out = $js.Replace($anchor,$feature + $break + $anchor + $break + ' refreshArenaGallery();')
[IO.File]::WriteAllText($path,$out,$utf8)
Write-Host 'Galeria instalada. Publique tambem o bloco de regras da galeria no Firebase.' -ForegroundColor Green
