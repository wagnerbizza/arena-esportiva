$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'app.js'
$bytes = [IO.File]::ReadAllBytes($arquivo)
$bom = $bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
$utf8 = [Text.UTF8Encoding]::new($bom, $true)
$js = [IO.File]::ReadAllText($arquivo, $utf8)
if ($js.Contains('arena-autorizacao-imagem-v1')) { Write-Host 'Ajuste ja instalado.'; return }
function Trocar([string]$antes,[string]$depois) {
    if ([regex]::Matches($script:js,[regex]::Escape($antes)).Count -ne 1) {
        throw "Trecho esperado ausente ou duplicado: $antes. Nenhum arquivo foi alterado."
    }
    $script:js = $script:js.Replace($antes,$depois)
}
$nl = if ($js.Contains("`r`n")) { "`r`n" } else { "`n" }
$codigo = @'
// arena-autorizacao-imagem-v1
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

async function editImageAuthorization(id) {
 if (!admin || role !== "admin" || !cloud || C.demo || document.getElementById("arenaImageAuthorization")) return;
 const player = state.players.find(item => item.id === id && !item.testData);
 if (!player) return;
 const session = user?.uid;
 const service = cloud;
 const {F,database} = service;
 const ref = F.doc(database,"participantImageAuthorizations",id);
 const dialog = document.createElement("dialog");
 dialog.id = "arenaImageAuthorization";
 dialog.className = "card";
 dialog.setAttribute("aria-labelledby","arenaImageAuthorizationTitle");
 dialog.innerHTML = `<form><h2 id="arenaImageAuthorizationTitle">Uso de imagem</h2><p>${esc(player.name)}</p>
 <label>Situação <select name="status"><option value="pending">Pendente</option><option value="authorized">Autorizado</option><option value="denied">Não autorizado</option><option value="revoked">Revogado</option></select></label>
 <label>Data do registro <input name="date" type="date"></label>
 <label>Referência do termo <input name="reference" maxlength="120"></label>
 <p class="muted">Informe o protocolo ou a referência interna. Guarde o documento assinado no arquivo restrito da escola.</p>
 <div class="toolbar"><button type="submit" class="primary" disabled>Salvar registro</button><button type="button" data-close>Fechar</button></div>
 <p role="status">Carregando registro…</p></form>`;
 const form = dialog.querySelector("form");
 const message = dialog.querySelector("[role=status]");
 const save = form.querySelector("[type=submit]");
 const validSession = () => dialog.open && role === "admin" && user?.uid === session && cloud === service;
 dialog.querySelector("[data-close]").onclick = () => dialog.close();
 dialog.addEventListener("close",() => dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 try {
  const saved = (await F.getDocFromServer(ref)).data();
  if (!validSession()) { dialog.close(); return; }
  form.elements.status.value = saved?.status || "pending";
  form.elements.date.value = saved?.date || "";
  form.elements.reference.value = saved?.reference || "";
  message.textContent = "";
  save.disabled = false;
 } catch {
  message.textContent = "Não foi possível ler o registro. Confira a conexão e as regras.";
  return;
 }
 form.onsubmit = async event => {
  event.preventDefault();
  if (!validSession() || save.disabled) return;
  const {status,date,reference} = Object.fromEntries(new FormData(form));
  const protocolo = reference.trim();
  if (status !== "pending" && (!date || !protocolo)) {
   message.textContent = "Informe a data e a referência do registro.";
   return;
  }
  save.disabled = true;
  try {
   await F.setDoc(ref,{status,date,reference:protocolo,updatedAt:F.serverTimestamp()});
   message.textContent = "Registro salvo.";
  } catch {
   message.textContent = "Não foi possível salvar o registro.";
  } finally { save.disabled = false; }
 };
}

document.addEventListener("click", event => {
 const term = event.target.closest("[data-image-term]");
 if (term && canPrepareRegistrationSheets()) {
  const championship = state.championships.find(item => item.id === term.dataset.imageTerm && !item.testData);
  if (championship) {
   try { printImageAuthorization(championship); } catch (error) { toast(error.message,true); }
  }
 }
 const record = event.target.closest("[data-image-record]");
 if (record) void editImageAuthorization(record.dataset.imageRecord);
});
'@
$codigo = ($codigo -split '\r?\n') -join $nl
Trocar 'function printRegistrationSheet(championship) {' ($codigo + $nl + 'function printRegistrationSheet(championship) {')
Trocar '>Preparar ficha de inscrição</button><button type="button" data-championship-games=' '>Preparar ficha de inscrição</button><button type="button" data-image-term="${esc(c.id)}">Termo de uso de imagem</button><button type="button" data-championship-games='
Trocar 'data-player-editor-cancel>Cancelar edição</button>' 'data-player-editor-cancel>Cancelar edição</button>${role==="admin"&&p.id&&!C.demo?`<button type="button" data-image-record="${esc(p.id)}">Uso de imagem</button>`:""}'
[IO.File]::WriteAllText($arquivo,$js,$utf8)
Write-Host 'Termo e registro de uso de imagem instalados no app.js.' -ForegroundColor Green
