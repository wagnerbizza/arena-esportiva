$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'app.js'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$texto = [IO.File]::ReadAllText($arquivo,$utf8)
if ($texto.Contains('function abrirPinballArena(')) { Write-Host 'Pinball ja instalado.'; return }
$nl = if ($texto.Contains("`r`n")) { "`r`n" } else { "`n" }
function Trocar([string]$orig,[string]$antes,[string]$depois) {
    $antes = ($antes -split '\r?\n') -join $nl
    $depois = ($depois -split '\r?\n') -join $nl
    if ([regex]::Matches($orig,[regex]::Escape($antes)).Count -ne 1) { throw 'Trecho do mural diferente do esperado. Nenhum arquivo foi alterado.' }
    return $orig.Replace($antes,$depois)
}
$antes = @'
<span class="arena-mural-field" aria-hidden="true"><i></i></span>
'@
$depois = @'
<button type="button" class="arena-mural-field" data-arena-pinball aria-label="Abrir Pinball da Arena" style="padding:0;cursor:pointer;min-height:initial"><i aria-hidden="true"></i></button>
'@
$texto = Trocar $texto $antes $depois
$antes = @'
function muralPublicCard(){
'@
$depois = @'
function abrirPinballArena(origem) {
 if (document.getElementById("arena-pinball")) return;
 const chave = "arena-pinball-raquete-v1";
 const largura = 480, altura = 500, raio = 8, raqueteY = 465, totalFases = 3;
 const centros = [[90,120],[240,100],[390,120],[155,205],[325,205]];
 const limitar = (v,min,max) => Math.min(max,Math.max(min,v));
 const nova = () => ({fase:1, pontos:0, vidas:3, alvos:centros.map(()=>true),
  bola:{x:240,y:390,vx:145,vy:-255}, raquete:240});
 let dados = {};
 try { dados = JSON.parse(localStorage.getItem(chave) || "{}") || {}; } catch {}
 let recorde = Number.isSafeInteger(dados.recorde) && dados.recorde >= 0 ? dados.recorde : 0;
 const salvo = dados.partida;
 const valido = salvo && [1,2,3].includes(salvo.fase) && [1,2,3].includes(salvo.vidas)
  && Number.isSafeInteger(salvo.pontos) && salvo.pontos >= 0 && Number.isFinite(salvo.raquete)
  && Array.isArray(salvo.alvos) && salvo.alvos.length === centros.length && salvo.alvos.every(v=>typeof v === "boolean")
  && [salvo.bola?.x,salvo.bola?.y,salvo.bola?.vx,salvo.bola?.vy].every(Number.isFinite);
 let jogo = valido ? salvo : nova();
 let modo = valido ? "pausa" : "inicio", quadro = 0, anterior = 0, esquerda = false, direita = false;
 const dialog = document.createElement("dialog");
 dialog.id = "arena-pinball";
 dialog.className = "card";
 dialog.setAttribute("aria-labelledby","arena-pinball-titulo");
 dialog.innerHTML = `
  <style>
    #arena-pinball { color:var(--text,#eef5fc); background:var(--panel,#14202b); border:1px solid var(--line,#304252); border-radius:16px; padding:clamp(12px,2vw,22px); box-sizing:border-box; width:min(620px,calc(100vw - 20px)); max-height:calc(100dvh - 20px); overflow:auto }
    #arena-pinball::backdrop { background:#041018dc }
    #arena-pinball h2 { margin:0 }
    #arena-pinball .pinball-cabecalho { display:flex; justify-content:space-between; align-items:center; gap:10px }
    #arena-pinball canvas { display:block; width:min(100%,calc(max(220px, 100dvh - 245px) * .96)); height:auto; margin:8px auto; border:1px solid var(--accent,#15c3ed); border-radius:12px; touch-action:none }
    #arena-pinball button { min-height:44px }
    #arena-pinball [data-pinball-placar], #arena-pinball [data-pinball-status] { margin:5px 0 }
    #arena-pinball .toolbar { flex-wrap:wrap; gap:8px }
  </style>
  <div class="pinball-cabecalho"><h2 id="arena-pinball-titulo">Pinball da Arena</h2><button type="button" data-pinball-fechar>Fechar</button></div>
  <p data-pinball-placar></p><p data-pinball-status role="status"></p>
  <canvas width="480" height="500" tabindex="0" aria-label="Tabuleiro do Pinball da Arena">Seu navegador não exibe o tabuleiro.</canvas>
  <p class="muted">Mova a raquete com ← e → ou arraste no tabuleiro. Acerte todos os alvos para avançar. O recorde fica neste navegador.</p>
  <div class="toolbar"><button type="button" class="primary" data-pinball-acao></button><button type="button" data-pinball-reinicio>Novo jogo</button></div>`;
 const canvas = dialog.querySelector("canvas"), ctx = canvas.getContext("2d");
 if (!ctx || typeof dialog.showModal !== "function") { toast("O jogo não está disponível neste navegador.",true); return; }
 const acao = dialog.querySelector("[data-pinball-acao]");
 const placar = dialog.querySelector("[data-pinball-placar]");
 const status = dialog.querySelector("[data-pinball-status]");
 const salvar = () => {
  recorde = Math.max(recorde,jogo.pontos);
  try { localStorage.setItem(chave,JSON.stringify({recorde,partida:modo === "jogando" || modo === "pausa" ? jogo : null})); } catch {}
 };
 function desenhar() {
  ctx.fillStyle = "#0b1118"; ctx.fillRect(0,0,largura,altura);
  ctx.strokeStyle = "#304252"; ctx.strokeRect(16,16,largura-32,altura-32);
  ctx.beginPath(); ctx.moveTo(16,260); ctx.lineTo(largura-16,260); ctx.stroke();
  centros.forEach(([x,y],i)=>{
   ctx.beginPath(); ctx.arc(x,y,21,0,Math.PI*2);
   ctx.fillStyle = jogo.alvos[i] ? ["#15c3ed","#6fd9ab","#ffd166"][jogo.fase-1] : "#203240";
   ctx.fill();
  });
  ctx.fillStyle = "#15c3ed"; ctx.fillRect(jogo.raquete-47,raqueteY,94,12);
  ctx.beginPath(); ctx.arc(jogo.bola.x,jogo.bola.y,raio,0,Math.PI*2);
  ctx.fillStyle = "#eef5fc"; ctx.fill();
  const texto = "Fase " + jogo.fase + "/" + totalFases + " · Pontos " + jogo.pontos + " · Vidas " + jogo.vidas + " · Recorde " + Math.max(recorde,jogo.pontos);
  if (placar.textContent !== texto) placar.textContent = texto;
 }
 function estado(mensagem) {
  acao.textContent = {inicio:"Começar",jogando:"Pausar",pausa:"Continuar",fim:"Jogar novamente"}[modo];
  status.textContent = mensagem;
  desenhar();
 }
 function reporBola() {
  jogo.bola = {x:240,y:390,vx:(jogo.vidas % 2 ? 1 : -1)*(145+20*(jogo.fase-1)),vy:-255-45*(jogo.fase-1)};
 }
 function terminar(mensagem) {
  modo = "fim"; salvar(); estado(mensagem + " Pontuação final: " + jogo.pontos + ".");
 }
 function mover(dt) {
  if (esquerda !== direita) jogo.raquete = limitar(jogo.raquete+(direita?1:-1)*460*dt,47,largura-47);
  const bola = jogo.bola, yAnterior = bola.y;
  bola.x += bola.vx*dt; bola.y += bola.vy*dt;
  if (bola.x < raio || bola.x > largura-raio) { bola.x=limitar(bola.x,raio,largura-raio); bola.vx*=-1; }
  if (bola.y < raio) { bola.y=raio; bola.vy=Math.abs(bola.vy); }
  if (bola.vy > 0 && yAnterior+raio <= raqueteY && bola.y+raio >= raqueteY && Math.abs(bola.x-jogo.raquete) <= 47+raio) {
   bola.y = raqueteY-raio;
   bola.vx = limitar((bola.x-jogo.raquete)*7,-365,365);
   bola.vy = -Math.max(255,Math.abs(bola.vy));
   jogo.pontos += 5;
  }
  for (let i=0;i<centros.length;i++) {
   if (!jogo.alvos[i]) continue;
   const [x,y]=centros[i], dx=bola.x-x, dy=bola.y-y, d=Math.hypot(dx,dy);
   if (d >= 21+raio) continue;
   const nx=d ? dx/d : 0, ny=d ? dy/d : 1;
   const projection=bola.vx*nx+bola.vy*ny;
   if (projection < 0) { bola.vx-=2*projection*nx; bola.vy-=2*projection*ny; }
   jogo.alvos[i]=false; jogo.pontos+=25;
   if (!jogo.alvos.some(Boolean)) {
    jogo.pontos += 50;
    if (jogo.fase === totalFases) terminar("Você venceu!");
    else { jogo.fase++; jogo.alvos.fill(true); reporBola(); pausar("Fase concluída. Continue para a fase " + jogo.fase + "."); }
   } else salvar();
   return;
  }
  if (bola.y-raio > altura) {
   if (--jogo.vidas === 0) terminar("Fim de jogo.");
   else { reporBola(); pausar("Você perdeu uma vida. Continue quando estiver pronto."); }
  }
 }
 function animar(agora) {
  if (modo !== "jogando") return;
  const dt = anterior ? Math.min((agora-anterior)/1000,.035) : 0;
  anterior=agora;
  for (let i=0;i<4 && modo === "jogando";i++) mover(dt/4);
  desenhar();
  if (modo === "jogando") quadro=requestAnimationFrame(animar);
 }
 function pausar(mensagem="Partida pausada.") {
  if (modo !== "jogando") return;
  modo="pausa"; esquerda=direita=false; cancelAnimationFrame(quadro); salvar(); estado(mensagem);
 }
 function iniciar() {
  if (modo === "fim") jogo=nova();
  modo="jogando"; anterior=0; estado("Partida em andamento."); canvas.focus({preventScroll:true});
  quadro=requestAnimationFrame(animar);
 }
 acao.onclick = ()=>modo === "jogando" ? pausar() : iniciar();
 dialog.querySelector("[data-pinball-reinicio]").onclick = ()=>{
  cancelAnimationFrame(quadro); jogo=nova(); modo="inicio"; esquerda=direita=false; salvar(); estado("Nova partida pronta para começar."); acao.focus();
 };
 dialog.querySelector("[data-pinball-fechar]").onclick=()=>dialog.close();
 function tecla(evento,pressionada) {
  if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
  evento.preventDefault();
  if (evento.key === "ArrowLeft") esquerda=pressionada; else direita=pressionada;
 }
 canvas.onkeydown=e=>tecla(e,true); canvas.onkeyup=e=>tecla(e,false);
 canvas.onblur=()=>{ esquerda=direita=false; };
 function apontar(e) {
  if (modo !== "jogando") return;
  const bounds=canvas.getBoundingClientRect();
  jogo.raquete=limitar((e.clientX-bounds.left)*largura/bounds.width,47,largura-47);
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId); apontar(e);};
 canvas.onpointermove=apontar;
 const aoOcultar=()=>{if(document.hidden)pausar();};
 const aoSair=()=>pausar();
 document.addEventListener("visibilitychange",aoOcultar);
 window.addEventListener("pagehide",aoSair);
 dialog.addEventListener("close",()=>{
  pausar(); cancelAnimationFrame(quadro); salvar();
  document.removeEventListener("visibilitychange",aoOcultar);
  window.removeEventListener("pagehide",aoSair);
  dialog.remove();
  const retorno = origem.isConnected ? origem : document.querySelector("[data-arena-pinball]");
  retorno?.focus({preventScroll:true});
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
 estado(valido ? "Partida salva. Continue quando quiser." : "Acerte os alvos e complete três fases com três vidas.");
 acao.focus();
}
document.addEventListener("click",event=>{
 const atalho=event.target.closest("[data-arena-pinball]");
 if(atalho)abrirPinballArena(atalho);
});
function muralPublicCard(){
'@
$texto = Trocar $texto $antes $depois
$backup = Join-Path ([IO.Path]::GetTempPath()) ('arena-app-antes-pinball-' + [Guid]::NewGuid().ToString('N') + '.js')
[IO.File]::Copy($arquivo,$backup)
[IO.File]::WriteAllText($arquivo,$texto,$utf8)
Write-Host "Pinball do mural instalado. Backup: $backup"
