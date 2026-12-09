$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'app.js'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$texto = [IO.File]::ReadAllText($arquivo,$utf8)
if ($texto.Contains('function openArenaReminderSettings(')) { Write-Host 'Ajustes de lembretes ja instalados.'; return }
$nl = if ($texto.Contains("`r`n")) { "`r`n" } else { "`n" }
function Trocar([string]$orig,[string]$antes,[string]$depois) {
    $antes = ($antes -split '\r?\n') -join $nl
    $depois = ($depois -split '\r?\n') -join $nl
    if ([regex]::Matches($orig,[regex]::Escape($antes)).Count -ne 1) {
        throw 'Trecho diferente do esperado. Nenhum arquivo foi alterado.'
    }
    return $orig.Replace($antes,$depois)
}
$antes = @'
function arenaCalendarStart(match) {
'@
$depois = @'
const arenaReminderMinutes = [5,15,30,60];
const arenaReminderKey = "arena-lembrete-antecedencia-v1";
function arenaReminderPreference() {
 try {
  const minutes = Number(localStorage.getItem(arenaReminderKey));
  if(arenaReminderMinutes.includes(minutes)) return minutes;
 } catch {}
 return 15;
}
function arenaReminderOptions() {
 const selected = arenaReminderPreference();
 return arenaReminderMinutes.map(minutes =>
  `<option value="${minutes}" ${minutes === selected ? "selected" : ""}>${minutes === 60 ? "1 hora" : minutes + " minutos"}</option>`
 ).join("");
}
function openArenaReminderSettings() {
 if(document.getElementById("arena-reminder-settings")) return;
 const dialog = document.createElement("dialog");
 dialog.id = "arena-reminder-settings";
 dialog.className = "card";
 dialog.setAttribute("aria-labelledby","arena-reminder-settings-title");
 dialog.innerHTML = `<form>
  <h2 id="arena-reminder-settings-title">Ajustes de lembretes</h2>
  <label>Antecedência padrão<select name="minutes">${arenaReminderOptions()}</select></label>
  <p>Esta preferência fica neste navegador. Para receber o lembrete em outros aparelhos, salve o evento no calendário da conta usada neles.</p>
  <p role="status"></p>
  <div class="toolbar"><button type="submit" class="primary">Salvar preferência</button><button type="button" data-arena-reminder-close>Fechar</button></div>
 </form>`;
 dialog.querySelector("[data-arena-reminder-close]").onclick = () => dialog.close();
 dialog.addEventListener("close", () => dialog.remove(), {once:true});
 dialog.querySelector("form").onsubmit = event => {
  event.preventDefault();
  const minutes = Number(new FormData(event.currentTarget).get("minutes"));
  if(!arenaReminderMinutes.includes(minutes)) return;
  try {
   localStorage.setItem(arenaReminderKey,String(minutes));
   dialog.close();
   toast("Preferência de lembretes salva.");
  } catch {
   dialog.querySelector("[role=status]").textContent = "O navegador não conseguiu salvar a preferência.";
  }
 };
 document.body.append(dialog);
 dialog.showModal();
}
document.addEventListener("click", event => {
 if(event.target.closest("[data-arena-reminder-settings]")) openArenaReminderSettings();
});
function arenaCalendarStart(match) {
'@
$texto = Trocar $texto $antes $depois
$antes = @'
<option value="5">5 minutos</option><option value="15" selected>15 minutos</option><option value="30">30 minutos</option><option value="60">1 hora</option>
'@
$depois = @'
${arenaReminderOptions()}
'@
$texto = Trocar $texto $antes $depois
$antes = @'
${!admin&&!standby&&visibleArenaPublicMatch(m)?`<div class="toolbar">
'@
$depois = @'
${admin&&!standby&&visibleArenaPublicMatch(m)?arenaCalendarButton(m):""}${!admin&&!standby&&visibleArenaPublicMatch(m)?`<div class="toolbar">
'@
$texto = Trocar $texto $antes $depois
$antes = @'
document.addEventListener("click",async event=>{
 if(admin)return;
 const calendarButton
'@
$depois = @'
document.addEventListener("click",async event=>{
 const calendarButton
'@
$texto = Trocar $texto $antes $depois
$antes = @'
 if(event.target.closest("[data-copy-match-sheet]")){
'@
$depois = @'
 if(admin)return;
 if(event.target.closest("[data-copy-match-sheet]")){
'@
$texto = Trocar $texto $antes $depois
$antes = @'
<button type="button" data-personal-settings>Meus atalhos e favoritos</button><button type="button" data-section="account">
'@
$depois = @'
<button type="button" data-personal-settings>Meus atalhos e favoritos</button><button type="button" data-arena-reminder-settings>Ajustes de lembretes</button><button type="button" data-section="account">
'@
$texto = Trocar $texto $antes $depois
$antes = @'
</nav><div id="publicHubContent">${publicHubContent()}</div>`;
'@
$depois = @'
</nav><div class="toolbar"><button type="button" data-arena-reminder-settings>Ajustes de lembretes</button></div><div id="publicHubContent">${publicHubContent()}</div>`;
'@
$texto = Trocar $texto $antes $depois
$backup = Join-Path ([IO.Path]::GetTempPath()) ('arena-app-antes-ajustes-lembretes-' + (Get-Date -Format yyyyMMdd-HHmmss-fff) + '.js')
[IO.File]::Copy($arquivo,$backup)
[IO.File]::WriteAllText($arquivo,$texto,$utf8)
Write-Host "Ajustes de lembretes instalados. Backup: $backup" -ForegroundColor Green
