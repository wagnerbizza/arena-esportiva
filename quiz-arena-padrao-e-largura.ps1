param([string]$Pasta = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $Pasta 'painel.html'
$bytes = [IO.File]::ReadAllBytes($arquivo)
$bom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$utf8 = [Text.UTF8Encoding]::new($bom, $true)
$html = [IO.File]::ReadAllText($arquivo,$utf8)
if ($html.Contains('ui-arena-quiz-dez')) { Write-Host 'Ajuste ja instalado.'; return }
$quiz = $html.Contains('qi-barra-professor') -and $html.Contains('qi-favoritos')
$arena = !$quiz -and $html -match '(?is)<title>[^<]*Arena'
if (!$quiz -and !$arena) { throw 'Painel do Quiz ou do Arena nao identificado.' }
if ($quiz -and $html.Contains('qi-padrao-arena-interacoes')) { throw 'Use este arquivo sobre o painel anterior aos ajustes visuais.' }
$nl = if ($html.Contains("`r`n")) { "`r`n" } else { "`n" }
$estilo = ''
if ($quiz) {
$estilo = @'
<style id="qi-padrao-arena-revisao">
@media screen {
  html:not([data-qi-theme="light"]):not([data-qi-contrast="true"]):not(.high-contrast) body.qi-modern {
    --qi-bg:#0b1118;
    --qi-panel:#14202b;
    --qi-input:#0e1923;
    --qi-line:#304252;
    --qi-text:#eef5fc;
    --qi-muted:#adbfce;
    --qi-button:#203240;
  }
  body.qi-modern {
    --qi-arena-radius:12px;
    --qi-arena-control:44px;
    --qi-arena-gap:10px;
  }
  body.qi-modern :is(.qi-shell,.aba-conteudo) .qi-card {
    border-radius:var(--qi-arena-radius);
    border-color:var(--qi-line);
  }
  body.qi-modern :is(.qi-shell,.aba-conteudo,.qi-header,#qi-favoritos,#qi-home-resumo) .qi-button {
    min-height:var(--qi-arena-control);
    border-radius:var(--qi-arena-radius);
  }
  body.qi-modern .qi-shell > .qi-heading h1 {
    font-weight:800;
    line-height:1.15;
  }
  body.qi-modern #qi-barra-professor {
    background:var(--qi-panel);
    color:var(--qi-text);
    scrollbar-color:var(--qi-muted) var(--qi-bg);
    scrollbar-width:thin;
  }
  body.qi-modern #qi-barra-professor .qi-brand small {
    line-height:1.3;
    letter-spacing:.06em;
  }
  body.qi-modern #qi-barra-professor [data-grupo-menu] {
    font-size:.72rem;
    letter-spacing:.11em;
    margin-inline:8px;
  }
  body.qi-modern #qi-barra-professor .qi-menus > details > summary {
    min-height:var(--qi-arena-control);
    padding:10px;
    gap:var(--qi-arena-gap);
    border-radius:var(--qi-arena-radius);
    line-height:1.25;
  }
  body.qi-modern #qi-barra-professor :is(.qi-button,summary):focus-visible,
  body.qi-modern #qi-favoritos :is(summary,input,button):focus-visible {
    outline:2px solid var(--qi-accent);
    outline-offset:2px;
  }
  body.qi-modern #qi-favoritos > details > summary {
    display:list-item;
    width:fit-content;
    max-width:100%;
    min-height:var(--qi-arena-control);
    margin-block:10px;
    padding:10px 14px;
    background:var(--qi-button);
    border:1px solid var(--qi-line);
    border-radius:var(--qi-arena-radius);
    color:var(--qi-text);
    font-weight:700;
    cursor:pointer;
  }
  body.qi-modern #qi-favoritos > details > fieldset {
    display:grid;
    grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));
    gap:var(--qi-arena-gap);
    min-inline-size:0;
    margin:0;
    padding:12px;
    border:1px solid var(--qi-line);
    border-radius:var(--qi-arena-radius);
  }
  body.qi-modern #qi-favoritos fieldset > div {
    min-width:0;
    padding:10px;
    border:1px solid var(--qi-line);
    border-radius:10px;
    background:var(--qi-input);
    color:var(--qi-text);
    overflow-wrap:anywhere;
  }
  body.qi-modern #qi-favoritos fieldset label {
    display:inline-flex;
    align-items:center;
    min-height:36px;
    margin:4px 8px 0 0;
    gap:6px;
    cursor:pointer;
  }
  body.qi-modern #qi-favoritos fieldset input[type="checkbox"] {
    display:inline-block;
    flex:none;
    width:16px;
    height:16px;
    min-height:0!important;
    padding:0!important;
    margin:0!important;
    accent-color:var(--qi-accent);
  }
  body.qi-modern :is(.qi-shell,.aba-conteudo,.qi-header,#qi-favoritos,#qi-home-resumo,dialog) :is(.qi-button,button.btn-acao,button.btn-dropdown-win) {
    font-family:inherit!important;
    font-size:calc(.94rem * var(--qi-scale,1))!important;
    font-weight:700;
    line-height:1.25;
    min-height:var(--qi-arena-control);
    border-radius:var(--qi-arena-radius)!important;
  }
  body.qi-modern :is(.qi-shell,.aba-conteudo,.qi-header,#qi-favoritos,#qi-home-resumo,dialog) .qi-button:not(.primary,.qi-danger,[data-cor-atalho],[aria-current="page"],[data-ver-provas]) {
    background:var(--qi-button);
    border-color:var(--qi-line);
    color:var(--qi-text);
  }
  body.qi-modern :is(.qi-shell,.aba-conteudo,.qi-header,#qi-favoritos,#qi-home-resumo,dialog) :is(.qi-button,.btn-acao,.btn-dropdown-win):focus-visible {
    outline:2px solid var(--qi-accent);
    outline-offset:2px;
  }
  body.qi-modern #qi-barra-professor :is(.qi-button,.qi-menus summary) {
    font-family:inherit!important;
    font-size:calc(.94rem * var(--qi-scale,1))!important;
    font-weight:700;
    gap:10px;
  }
  body.qi-modern #qi-barra-professor :is(.qi-icone-menu, .qi-button > svg) {
    inline-size:19px;
    block-size:19px;
    flex:none;
  }
  body.qi-modern #qi-barra-professor .qi-menus > details > summary {
    border:1px solid transparent;
  }
  body.qi-modern #qi-barra-professor .qi-menus > details > summary:hover {
    background:var(--qi-button);
  }
  body.qi-modern #qi-barra-professor .qi-menus > details[open] > summary {
    background:color-mix(in srgb,var(--qi-accent) 10%,var(--qi-panel))!important;
    box-shadow:none!important;
  }
  body.qi-modern #qi-barra-professor .qi-menus > details > summary::after {
    color:var(--qi-text);
  }
  body.qi-modern #qi-barra-professor .qi-options .qi-button:not([aria-current="page"],[data-cor-atalho]) {
    background:transparent;
    border-color:transparent;
  }
  body.qi-modern #qi-barra-professor .qi-options .qi-button[aria-current="page"] {
    background:color-mix(in srgb,var(--qi-accent) 16%,var(--qi-panel))!important;
    color:var(--qi-text)!important;
    border-color:var(--qi-accent)!important;
    box-shadow:inset 3px 0 var(--qi-accent)!important;
  }
  body.qi-modern #qi-barra-professor .qi-options .qi-button:not([aria-current="page"]):hover {
    border-color:var(--qi-line);
  }
}
@media screen {
  #qi-favoritos .qi-atalho-movel {display:inline-flex;align-items:stretch;gap:4px;max-width:100%}
  #qi-favoritos .qi-atalho-movel > button:first-child {min-width:0;white-space:normal;overflow-wrap:anywhere}
  #qi-favoritos .qi-atalho-alca {min-inline-size:44px;min-block-size:44px;padding-inline:8px;touch-action:none;user-select:none;cursor:grab}
  #qi-favoritos .qi-atalho-arrastando {outline:2px solid var(--qi-accent);outline-offset:2px;border-radius:10px;cursor:grabbing}
  body.qi-modern dialog {max-inline-size:calc(100vw - 24px);max-block-size:calc(100dvh - 24px);overflow:auto}
}
</style>
'@
$nl = if ($html.Contains("`r`n")) { "`r`n" } else { "`n" }
$estilo = ($estilo -split '\r?\n') -join $nl

$antes = @'
        botoes.append(b);
'@
$depois = @'
        const item = document.createElement("span");
        item.className = "qi-atalho-movel";
        item.dataset.atalhoMovel = id;
        const alca = document.createElement("button");
        alca.type = "button";
        alca.className = "qi-button qi-atalho-alca";
        alca.dataset.atalhoAlca = id;
        alca.setAttribute("aria-label", "Ajustar ou mover " + nome);
        alca.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight Shift+F10");
        alca.textContent = "\u283f";
        item.append(b,alca);
        botoes.append(item);
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
    function opcoesDaAba(id) {
'@
$depois = @'
    function moverAtalho(id, destino) {
      if (id === destino) return false;
      const grupo = favoritas.has(id) ? favoritas : atalhos;
      if (!favoritas.has(id) && favoritas.has(destino)) return false;
      const ordem = [...grupo];
      const de = ordem.indexOf(id), para = ordem.indexOf(destino);
      if (de < 0 || para < 0) return false;
      ordem.splice(de,1);
      ordem.splice(para,0,id);
      grupo.clear();
      ordem.forEach(item=>grupo.add(item));
      atualizarPreferencias();
      [...favoritos.querySelectorAll("[data-atalho-alca]")].find(item=>item.dataset.atalhoAlca===id)?.focus({preventScroll:true});
      return true;
    }
    let arraste, toque, tempoToque, cliqueBloqueadoAte=0;
    favoritos.addEventListener("pointerdown",evento=>{
      const alca=evento.target.closest("[data-atalho-alca]");
      if(!alca||!evento.isPrimary||evento.button!==0)return;
      arraste={id:evento.pointerId,alca,x:evento.clientX,y:evento.clientY,movido:false};
      alca.setPointerCapture(evento.pointerId);
    });
    favoritos.addEventListener("pointermove",evento=>{
      if(arraste?.id!==evento.pointerId)return;
      if(Math.hypot(evento.clientX-arraste.x,evento.clientY-arraste.y)>8)arraste.movido=true;
      arraste.alca.closest("[data-atalho-movel]").classList.toggle("qi-atalho-arrastando",arraste.movido);
    });
    function terminarArraste(evento) {
      if(arraste?.id!==evento.pointerId)return;
      const {alca,movido}=arraste;
      arraste=undefined;
      alca.closest("[data-atalho-movel]").classList.remove("qi-atalho-arrastando");
      if(evento.type!=="pointerup"||!movido)return;
      cliqueBloqueadoAte=Date.now()+500;
      const alvo=document.elementFromPoint(evento.clientX,evento.clientY)?.closest("[data-atalho-movel]");
      if(alvo&&favoritos.contains(alvo))moverAtalho(alca.dataset.atalhoAlca,alvo.dataset.atalhoMovel);
    }
    for(const nome of ["pointerup","pointercancel","lostpointercapture"])favoritos.addEventListener(nome,terminarArraste);
    favoritos.addEventListener("click",evento=>{
      const alca=evento.target.closest("[data-atalho-alca]");
      if(!alca)return;
      if(Date.now()<cliqueBloqueadoAte){evento.preventDefault();evento.stopImmediatePropagation();return;}
      if(!dialogo.open)opcoesDaAba(alca.dataset.atalhoAlca);
    },true);
    document.addEventListener("keydown",evento=>{
      const alca=evento.target.closest("[data-atalho-alca]");
      const pagina=evento.target.closest("[data-qi-page]");
      const id=alca?.dataset.atalhoAlca||pagina?.dataset.qiPage;
      if(!id||!paginas.has(id)||dialogo.open)return;
      if(evento.key==="ContextMenu"||(evento.shiftKey&&evento.key==="F10")){
        evento.preventDefault();
        opcoesDaAba(id);
      }else if(alca&&["ArrowLeft","ArrowRight"].includes(evento.key)){
        evento.preventDefault();
        const grupo=favoritas.has(id)?[...favoritas]:[...atalhos].filter(item=>!favoritas.has(item));
        moverAtalho(id,grupo[grupo.indexOf(id)+(evento.key==="ArrowLeft"?-1:1)]);
      }
    });
    const cancelarToque=()=>{clearTimeout(tempoToque);toque=undefined;};
    document.addEventListener("pointerdown",evento=>{
      if(evento.pointerType!=="touch"||!evento.isPrimary)return;
      const botao=evento.target.closest("#qi-favoritos [data-qi-page],#qi-barra-professor [data-qi-page],.qi-quick-links [data-qi-page]");
      if(!botao||!paginas.has(botao.dataset.qiPage))return;
      cancelarToque();
      toque={id:evento.pointerId,x:evento.clientX,y:evento.clientY};
      tempoToque=setTimeout(()=>{
        if(dialogo.open||!botao.isConnected)return;
        cliqueBloqueadoAte=Date.now()+700;
        opcoesDaAba(botao.dataset.qiPage);
      },600);
    },true);
    document.addEventListener("pointermove",evento=>{
      if(toque?.id===evento.pointerId&&Math.hypot(evento.clientX-toque.x,evento.clientY-toque.y)>10)cancelarToque();
    },true);
    for(const nome of ["pointerup","pointercancel"])document.addEventListener(nome,cancelarToque,true);
    document.addEventListener("click",evento=>{
      if(Date.now()<cliqueBloqueadoAte&&evento.target.closest("#qi-favoritos [data-qi-page],#qi-barra-professor [data-qi-page],.qi-quick-links [data-qi-page]")){
        evento.preventDefault();evento.stopImmediatePropagation();
      }
    },true);
    function opcoesDaAba(id) {
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
As escolhas de atalhos, favoritos e cores ficam neste navegador.
'@
$depois = @'
Atalhos, favoritos e cores são salvos neste aparelho e sincronizados quando a conta confirma a gravação.
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
Atalhos, favoritos e cores são sincronizados pela conta do professor. Clique com o botão direito em um atalho ou use Escolher atalhos e favoritos.
'@
$depois = @'
Arraste pela alça para mudar a ordem. Abra os ajustes pelo botão direito, toque longo ou Shift+F10. Favoritos aparecem primeiro.
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
      const destino = e.target.closest("[data-qi-page]");
      if (!destino || !paginas.has(destino.dataset.qiPage) || dialogo.open) return;
      e.preventDefault();
      opcoesDaAba(destino.dataset.qiPage);
'@
$depois = @'
      const destino = e.target.closest("[data-qi-page],[data-atalho-alca]");
      const id = destino?.dataset.atalhoAlca || destino?.dataset.qiPage;
      if (!id || !paginas.has(id)) return;
      e.preventDefault();
      cancelarToque();
      if (!dialogo.open) opcoesDaAba(id);
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
    const atalhos = new Set(
'@
$depois = @'
    paginas.set("inicio", "Início");
    const atalhos = new Set(
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
    barra.append(cabecalhoBarra, fixar, buscar, controles, grupo, home);
'@
$depois = @'
    barra.append(cabecalhoBarra, buscar, controles, grupo, home);
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
    document.body.append(dialogo);
    function pintarBotao
'@
$depois = @'
    document.body.append(dialogo);
    dialogo.addEventListener("click", evento => {
      if (evento.target !== dialogo) return;
      const caixa = dialogo.getBoundingClientRect();
      if (evento.clientX < caixa.left || evento.clientX > caixa.right || evento.clientY < caixa.top || evento.clientY > caixa.bottom) dialogo.close();
    });
    function pintarBotao
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
        item.append(b,alca);
'@
$depois = @'
        item.append(b,alca);
        const grupo = favoritas.has(id) ? [...favoritas] : [...atalhos].filter(chave => !favoritas.has(chave));
        for (const [simbolo, texto, passo] of [["↑","Subir",-1],["↓","Descer",1],["×","Remover",0]]) {
          const acao = document.createElement("button");
          acao.type = "button"; acao.className = "qi-button"; acao.textContent = simbolo;
          acao.setAttribute("aria-label", texto + " " + nome);
          acao.disabled = passo !== 0 && !grupo[grupo.indexOf(id) + passo];
          acao.onclick = () => {
            if (passo) moverAtalho(id, grupo[grupo.indexOf(id) + passo]);
            else { atalhos.delete(id); favoritas.delete(id); atualizarPreferencias(); }
          };
          item.append(acao);
        }
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
$antes = @'
Visão geral
'@
$depois = @'
Início
'@
$antes = ($antes -split '\r?\n') -join $nl
$depois = ($depois -split '\r?\n') -join $nl
if (!$html.Contains($antes)) { throw 'Trecho do painel do Quiz diferente do esperado. Nenhum arquivo foi alterado.' }
$html = $html.Replace($antes,$depois)
}
$comum = @'
<style id="ui-arena-quiz-dez">
@media screen {
#qi-favoritos [data-favoritos],#qi-favoritos fieldset {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr));gap:10px}
#qi-favoritos .qi-atalho-movel,#qi-favoritos fieldset>div {display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:8px;border:1px solid var(--qi-line);border-top:2px solid var(--qi-accent);border-radius:12px}
#qi-favoritos .qi-atalho-movel>button:first-child {flex:1 1 105px}
#qi-favoritos fieldset>div>label {display:inline-flex;align-items:center;gap:6px;margin:0}
#qi-favoritos summary {cursor:pointer;padding:10px 0;font-weight:700}
#qi-barra-professor {scrollbar-color:#647480 #14202b}
#qi-barra-professor .qi-controles-busca {position:relative}
#qi-barra-professor .qi-controles-busca .ui-lupa {position:absolute;left:10px;pointer-events:none;color:var(--qi-muted);bottom:14px}
#qi-barra-professor #qi-busca-lateral {padding-inline-start:34px}
.qi-header :is(button,a):has(svg) {display:inline-flex;align-items:center;justify-content:center;gap:8px}
.qi-header :is(button,a)>svg {width:19px;height:19px;flex:none}
#qi-ajustes-contexto-barra,#qi-opcoes-atalho {width:min(34rem,calc(100vw - 24px));padding:clamp(16px,3vw,28px);border:1px solid var(--qi-line);border-radius:18px;font-size:1rem}
#qi-ajustes-contexto-barra h2,#qi-opcoes-atalho h2 {font-family:"Barlow Condensed","Arial Narrow",system-ui,sans-serif;font-size:clamp(1.4rem,3vw,2rem);line-height:1.15}
#qi-ajustes-contexto-barra label {font-size:1rem}
#qi-ajustes-contexto-barra input[type=checkbox] {width:20px;height:20px}
#qi-ajustes-contexto-barra input[type=color] {width:64px;height:40px;padding:3px}
#qi-informacoes-topo .qi-topo-provas:not(.quiz-barra-personalizada):has([data-aviso-provas][data-sem-prova]) {background:var(--qi-panel);border:1px solid var(--qi-line);border-inline-start:4px solid var(--qi-muted);color:var(--qi-text)}
#qi-informacoes-topo .qi-topo-provas:has([data-aviso-provas][data-sem-prova]) [data-ver-provas] {background:var(--qi-button);color:var(--qi-text);border-color:var(--qi-line)}
#qi-informacoes-topo [data-sem-prova]::before {content:"";display:inline-block;width:10px;height:10px;margin-inline:8px 16px;border-radius:50%;background:var(--qi-muted);box-shadow:0 0 0 7px color-mix(in srgb,var(--qi-muted) 16%,transparent)}
#quiz-caminho-atual {display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--qi-panel);color:var(--qi-text);padding:12px 16px;margin-block:12px;border-inline-start:3px solid var(--qi-accent);border-radius:10px}
#quiz-caminho-atual a {display:grid;place-items:center;min-width:38px;min-height:38px;background:#216b43;color:white;border-radius:10px}
}
</style>
<script>
(() => {
  const quiz = Boolean(document.querySelector(".qi-shell"));
  const seletor = quiz ? "#qi-barra-professor" : "#arenaSidebar";
  const chave = quiz ? "quiz-largura-lateral-v1" : "arena-largura-lateral-v1";
  const variavel = quiz ? "--qi-largura-menu" : "--arena-sidebar-width";
  const tela = matchMedia("(min-width: 768px)");
  let barra, controle, indicador, redimensionamento, largura;
  const preferencia = () => { try { return Number(localStorage.getItem(chave)); } catch { return 0; } };
  largura = preferencia() || 240;
  function aplicar(salvar = false) {
    const limite = Math.max(200, Math.min(400, Math.floor(innerWidth * .44)));
    if (!tela.matches) return;
    const atual = Math.min(limite, Math.max(200, largura));
    if (controle) { controle.max = limite; controle.value = atual; indicador.value = atual + " px"; }
    document.body.style.setProperty("--ui-largura-personalizada", atual + "px");
    if (salvar) { try { localStorage.setItem(chave, String(largura)); } catch {} }
  }
  function montarBarra() {
    const atual = document.querySelector(seletor);
    if (!atual || atual === barra) return;
    barra = atual;
    const detalhe = document.createElement("details");
    detalhe.className = "ui-largura-lateral";
    detalhe.innerHTML = '<summary>Largura da barra lateral</summary><label>Largura <input type="range" min="200" max="400" step="1"></label><output></output>';
    controle = detalhe.querySelector("input");
    indicador = detalhe.querySelector("output");
    controle.oninput = () => { largura = Number(controle.value); aplicar(true); };
    barra.append(detalhe);
    document.querySelector(".ui-arrastar-lateral")?.remove();
    const alca = document.createElement("div");
    alca.className = "ui-arrastar-lateral";
    alca.title = "Arrastar para ajustar a largura";
    alca.setAttribute("aria-hidden", "true");
    document.body.append(alca);
    alca.onpointerdown = evento => {
      if (!evento.isPrimary || evento.button !== 0) return;
      redimensionamento = evento.pointerId;
      alca.setPointerCapture(evento.pointerId);
    };
    alca.onpointermove = evento => {
      if (redimensionamento !== evento.pointerId) return;
      largura = Math.min(Number(controle.max), Math.max(200, evento.clientX));
      aplicar();
    };
    for (const tipo of ["pointerup", "pointercancel", "lostpointercapture"]) {
      alca.addEventListener(tipo, evento => {
        if (redimensionamento !== evento.pointerId) return;
        redimensionamento = undefined;
        aplicar(true);
      });
    }
    aplicar();
  }
  const regras = document.createElement("style");
  const aberto = quiz ? "body.qi-menu-lateral:not(.qi-menu-compacto)" : "body.arena-central-ready:not(.arena-rail-collapsed):not(.arena-rail-peek)";
  regras.textContent = `@media screen and (min-width:768px) {
    ${aberto} {${variavel}:var(--ui-largura-personalizada,240px)!important}
    .ui-arrastar-lateral {display:none}
    ${aberto} .ui-arrastar-lateral {display:block;position:fixed;top:0;bottom:0;left:calc(var(${variavel}) - 4px);width:8px;z-index:700;cursor:ew-resize;touch-action:none}
    ${aberto} .ui-arrastar-lateral:hover {background:color-mix(in srgb,var(--qi-accent,var(--accent,#15c7e8)) 35%,transparent)}
    .ui-largura-lateral {display:none}
    ${aberto} .ui-largura-lateral {display:block;padding:8px;font-size:.85rem}
    .ui-largura-lateral input {width:100%;padding:0}
  }
  @media screen and (max-width:767px), print {.ui-largura-lateral,.ui-arrastar-lateral {display:none}}`;
  document.head.append(regras);
  const preparar = () => {
    montarBarra();
    if (!quiz) return;
    const lateral = document.querySelector(seletor);
    if (!lateral) return;
    const busca = lateral.querySelector(".qi-controles-busca");
    if (busca && !busca.querySelector(".ui-lupa")) busca.querySelector("input").insertAdjacentHTML("beforebegin", '<svg class="ui-lupa" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>');
    const aviso = document.querySelector("[data-aviso-provas]");
    if (aviso) aviso.toggleAttribute("data-sem-prova", /^Nenhuma avaliação ativa/i.test(aviso.textContent.trim()));
    const ativo = lateral.querySelector('.qi-menus [aria-current="page"]');
    const inicio = document.getElementById("qi-inicio");
    let caminho = document.getElementById("quiz-caminho-atual");
    const topo = document.getElementById("qi-informacoes-topo");
    if (!caminho && topo) {
      caminho = document.createElement("nav");
      caminho.id = "quiz-caminho-atual";
      caminho.setAttribute("aria-label", "Localização no painel");
      caminho.innerHTML = '<a href="#inicio" aria-label="Início"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 10l9-7 9 7v11h-6v-7H9v7H3Z"/></svg></a><span>Você está em</span><strong></strong>';
      caminho.querySelector("a").onclick = evento => {
        if (window.QuizInterface?.navigate) { evento.preventDefault(); window.QuizInterface.navigate("inicio"); }
      };
      topo.after(caminho);
    }
    if (caminho) {
      const grupo = ativo?.closest("details")?.querySelector("summary b")?.textContent.trim();
      const rotulo = inicio?.hidden === false ? "Início" : (ativo?.textContent.trim() || document.querySelector(".qi-heading h1")?.textContent.trim() || "Início");
      const texto = grupo && rotulo !== "Início" && grupo !== rotulo ? grupo + " › " + rotulo : rotulo;
      const atual = caminho.querySelector("strong");
      if (atual.textContent !== texto) atual.textContent = texto;
    }
    if (ativo) {
      const grupo = ativo.closest("details");
      const rota = ativo.getAttribute("data-qi-page");
      if (grupo && grupo.dataset.uiRota !== rota) { grupo.dataset.uiRota = rota; grupo.open = true; }
    }
  };
  let pendente = false;
  new MutationObserver(() => {
    if (pendente) return;
    pendente = true;
    requestAnimationFrame(() => { pendente = false; preparar(); });
  }).observe(document.body, {subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["aria-current"]});
  window.addEventListener("resize", () => aplicar());
  preparar();
})();
</script>
'@
$comum = ($comum -split '\r?\n') -join $nl
$posicao = $html.LastIndexOf('</body>', [StringComparison]::OrdinalIgnoreCase)
if ($posicao -lt 0) { throw 'Fim do painel nao localizado.' }
$backup = $arquivo + '.antes-do-padrao.bak'
if (![IO.File]::Exists($backup)) { [IO.File]::Copy($arquivo,$backup) }
[IO.File]::WriteAllText($arquivo,$html.Insert($posicao,$estilo+$nl+$comum+$nl),$utf8)
Write-Host 'Painel atualizado. Backup criado ao lado de painel.html.' -ForegroundColor Green
