$ErrorActionPreference='Stop'
$utf8=[Text.UTF8Encoding]::new($false,$true)
$pending=@{}
function Trocar([string]$nome,[string]$antes,[string]$depois) {
    if (-not $pending.ContainsKey($nome)) {
        $pending[$nome]=[IO.File]::ReadAllText((Join-Path $PSScriptRoot $nome),$utf8)
    }
    $src=$pending[$nome]
    $nl=if ($src.Contains("`r`n")) { "`r`n" } else { "`n" }
    $antes=($antes -split '\r?\n') -join $nl
    $depois=($depois -split '\r?\n') -join $nl
    if ([regex]::Matches($src,[regex]::Escape($antes)).Count -ne 1) {
        throw "Versao inesperada em $nome. Nenhum arquivo foi alterado."
    }
    $pending[$nome]=$src.Replace($antes,$depois)
}
$antes = @'
function printImageAuthorization(championship) {
 const sheet = window.open("","_blank");
 if (!sheet) throw Error("Permita a abertura do termo em uma nova aba.");
 sheet.opener = null;
 sheet.document.open();
 sheet.document.write(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
 <title>Autorização de uso de imagem</title><style>
 body{font:15px/1.5 system-ui,sans-serif;max-width:740px;margin:30px auto;padding:0 18px}
 label{display:block;margin-block:10px}input:not([type=radio]){width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #333;font:inherit}
 button{margin-top:16px}@media print{button{display:none}body{margin:0}}
 </style><h1>Termo de autorização de uso de imagem</h1>
 <p><strong>Evento:</strong> ${esc(championshipTitle(championship))}</p>
 <label>Escola ou organização responsável <input></label>
 <label>Nome do participante <input></label>
 <label>Nome do responsável legal, quando aplicável <input></label>
 <p>A escolha abaixo refere-se à divulgação de fotos do participante na galeria pública da Arena Esportiva pela organização identificada acima, para registrar e divulgar as atividades deste evento.</p>
 <fieldset><legend>Minha escolha</legend>
 <label><input type="radio" name="decisao"> Autorizo a divulgação no painel público da Arena Esportiva.</label>
 <label><input type="radio" name="decisao"> Não autorizo a divulgação.</label>
 </fieldset>
 <p>A escolha é opcional e independente da inscrição no evento. A autorização pode ser revogada pelo contato abaixo.</p>
 <label>Período de exibição autorizado <input></label>
 <label>Contato para dúvidas, retirada de fotos ou revogação <input></label>
 <label>Local e data <input></label>
 <p>Assinatura do participante adulto ou do responsável legal: ___________________________</p>
 <button type="button" id="print-image-authorization">Imprimir ou salvar PDF</button></html>`);
 sheet.document.close();
 sheet.document.getElementById("print-image-authorization").onclick = () => sheet.print();
}
'@
$depois = @'
function imageAuthorizationHTML(branding=state.partners,preview=false) {
 const logo=state.settings.logo||"";
 const brand=position=>window.ArenaDocuments?.active(branding,"imageAuthorization")
  ? window.ArenaDocuments.render(branding,"imageAuthorization",position,logo,registrationStyleWithCurrentLogos().schoolLogo||"")
  : position==="header"&&safePartnerLogo(logo)?`<img class="arena-term-logo" alt="Logo da Arena" src="${esc(logo)}">`:"";
 return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
 <title>Autorização de uso de imagem</title><style>
 body{font:15px/1.5 system-ui,sans-serif;max-width:740px;margin:30px auto;padding:0 18px}
 label{display:block;margin-block:10px}input:not([type=radio]){width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #333;font:inherit}
 button{margin-top:16px}@media print{button{display:none}body{margin:0}}
 ${window.ArenaDocuments?.css||""} .arena-term-logo{display:block;max-height:65px;max-width:185px;object-fit:contain;margin-bottom:12px}</style>${brand("background")}${brand("header")}<h1>Termo de autorização de uso de imagem</h1>${brand("beside")}
 <p><strong>Evento:</strong> <input aria-label="Evento ou campeonato"></p>
 <label>Escola ou organização responsável <input></label>
 <label>Nome do participante <input></label>
 <label>Nome do responsável legal, quando aplicável <input></label>
 <p>A escolha abaixo refere-se à divulgação de fotos do participante na galeria pública da Arena Esportiva pela organização identificada acima, para registrar e divulgar as atividades deste evento.</p>
 <fieldset><legend>Minha escolha</legend>
 <label><input type="radio" name="decisao"> Autorizo a divulgação no painel público da Arena Esportiva.</label>
 <label><input type="radio" name="decisao"> Não autorizo a divulgação.</label>
 </fieldset>
 <p>A escolha é opcional e independente da inscrição no evento. A autorização pode ser revogada pelo contato abaixo.</p>
 <label>Período de exibição autorizado <input></label>
 <label>Contato para dúvidas, retirada de fotos ou revogação <input></label>
 <label>Local e data <input></label>
 <p>Assinatura do participante adulto ou do responsável legal: ___________________________</p>
 ${brand("footer")}${preview?"":'<button type="button" id="print-image-authorization">Imprimir ou salvar PDF</button>'}</html>`;
}
function printImageAuthorization() {
 const sheet = window.open("","_blank");
 if (!sheet) throw Error("Permita a abertura do termo em uma nova aba.");
 sheet.opener = null;
 sheet.document.open();
 sheet.document.write(imageAuthorizationHTML());
 sheet.document.close();
 sheet.document.getElementById("print-image-authorization").onclick=async()=>{
  await Promise.all([...sheet.document.images].map(img=>img.decode().catch(()=>{})));
  sheet.print();
 };
}
'@
Trocar 'app.js' $antes $depois
$antes = @'
 if (term && canPrepareRegistrationSheets()) {
  const championship = state.championships.find(item => item.id === term.dataset.imageTerm && !item.testData);
  if (championship) {
   try { printImageAuthorization(championship); } catch (error) { toast(error.message,true); }
  }
 }
'@
$depois = @'
 if (term && canPrepareRegistrationSheets()) {
  try { printImageAuthorization(); } catch (error) { toast(error.message,true); }
 }
'@
Trocar 'app.js' $antes $depois
$antes = @'
<button type="button" data-image-term="${esc(c.id)}">Termo de uso de imagem</button>
'@
$depois = ''
Trocar 'app.js' $antes $depois
$antes = @'
sections:["championships","registrationSheets"]
'@
$depois = @'
sections:["championships","registrationSheets","imageAuthorization"]
'@
Trocar 'app.js' $antes $depois
$antes = @'
    ["registrationSheets", "Fichas de inscrição"],
'@
$depois = @'
    ["registrationSheets", "Fichas de inscrição"],
    ["imageAuthorization","Termo de uso de imagem"],
'@
Trocar 'app.js' $antes $depois
$antes = @'
...(canPrepareRegistrationSheets()?["registrationSheets"]:[])
'@
$depois = @'
...(canPrepareRegistrationSheets()?["registrationSheets","imageAuthorization"]:[])
'@
Trocar 'app.js' $antes $depois
$antes = @'
(canPrepareRegistrationSheets()&&id==="registrationSheets")
'@
$depois = @'
(canPrepareRegistrationSheets()&&["registrationSheets","imageAuthorization"].includes(id))
'@
Trocar 'app.js' $antes $depois
$antes = @'
  if(section==="registrationSheets"&&canPrepareRegistrationSheets())return registrationSheetsView();
'@
$depois = @'
  if(section==="registrationSheets"&&canPrepareRegistrationSheets())return registrationSheetsView();
  if(section==="imageAuthorization"&&canPrepareRegistrationSheets())return `<section class="card"><h2>Termo de autorização de uso de imagem</h2><p>Preencha o evento no termo e imprima ou salve em PDF.</p><div class="toolbar"><button type="button" class="primary" data-image-term>Preparar termo</button>${role==="admin"?'<button type="button" data-section="settings">Logotipos e marcas d’água</button>':""}</div></section>`;
'@
Trocar 'app.js' $antes $depois
$antes = @'
const partnerSurfaces = {registration:
'@
$depois = @'
const partnerSurfaces = {imageAuthorization:"Termo de uso de imagem",registration:
'@
Trocar 'app.js' $antes $depois
$antes = @'
    if(surface==="registration"){
      preview.srcdoc=registrationSheetHTML
'@
$depois = @'
    if(surface==="imageAuthorization"){
      preview.srcdoc=imageAuthorizationHTML(branding,true);
    }else if(surface==="registration"){
      preview.srcdoc=registrationSheetHTML
'@
Trocar 'app.js' $antes $depois
$antes = @'
const surfaces={registration:
'@
$depois = @'
const surfaces={imageAuthorization:'Termo de uso de imagem',registration:
'@
Trocar 'arena-documentos.js' $antes $depois
$antes = @'
arena-documentos.js?v=logos-esquerda-1
'@
$depois = @'
arena-documentos.js?v=termo-imagem-1
'@
Trocar 'painel.html' $antes $depois
$antes = @'
Object.keys(data.layouts).sort().join(',')!==Object.keys(surfaces).sort().join(',')
'@
$depois = @'
Object.keys(data.layouts).filter(id=>id!=='imageAuthorization').sort().join(',')!==Object.keys(surfaces).filter(id=>id!=='imageAuthorization').sort().join(',')
'@
Trocar 'arena-documentos.js' $antes $depois
$antes = @'
for(const id of Object.keys(surfaces)){const row=data.layouts[id]
'@
$depois = @'
for(const id of Object.keys(data.layouts)){const row=data.layouts[id]
'@
Trocar 'arena-documentos.js' $antes $depois
foreach ($nome in $pending.Keys) {
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot $nome),$pending[$nome],$utf8)
}
Write-Host 'Termo e identidade visual atualizados.' -ForegroundColor Green
