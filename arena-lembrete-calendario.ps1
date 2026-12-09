$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'app.js'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$codigo = [IO.File]::ReadAllText($arquivo,$utf8)
if ($codigo.Contains('function arenaCalendarFile(')) { Write-Host 'Lembretes ja instalados.'; return }
$nl = if ($codigo.Contains("`r`n")) { "`r`n" } else { "`n" }
function Atualizar-Trecho([string]$texto,[string]$antes,[string]$depois) {
    $antes = ($antes -split '\r?\n') -join $nl
    $depois = ($depois -split '\r?\n') -join $nl
    if ([regex]::Matches($texto,[regex]::Escape($antes)).Count -ne 1) {
        throw 'Trecho do Arena diferente do esperado. Nenhum arquivo foi gravado.'
    }
    return $texto.Replace($antes,$depois)
}
$antes = @'
function matchCard(m, button = false, standby = false) {
'@
$depois = @'
function arenaCalendarStart(match) {
 const date = new Date(match.date);
 return match.status === "Agendada" && Number.isFinite(date.getTime()) && date.getTime() > Date.now() ? date : null;
}
function arenaCalendarButton(match) {
 return arenaCalendarStart(match)
  ? `<button type="button" class="arena-icon-action" data-arena-calendar="${esc(match.id)}">${arenaIcon("calendar")}<span>Lembrar deste jogo</span></button>`
  : "";
}
function arenaCalendarFile(match, start, minutes) {
 const escapeText = value => String(value ?? "").replace(/\\/g,"\\\\").replace(/\r\n|\r|\n/g,"\\n").replace(/[,;]/g,"\\$&");
 const stamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g,"");
 const url = arenaPublicLink("",publicEdition,match.id);
 const title = `${team(match.home).name} × ${team(match.away).name} | Arena Esportiva`;
 const lines = [
  "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Arena Esportiva//Lembrete de partida//PT-BR",
  "BEGIN:VEVENT", "UID:" + encodeURIComponent(match.id) + "@" + new URL(url).host,
  "DTSTAMP:" + stamp(new Date()), "DTSTART:" + stamp(start),
  "SUMMARY:" + escapeText(title), "LOCATION:" + escapeText(match.place),
  "DESCRIPTION:" + escapeText("Ficha oficial da partida: " + url),
  "BEGIN:VALARM","TRIGGER:-PT" + minutes + "M","ACTION:DISPLAY",
  "DESCRIPTION:" + escapeText("Lembrete: " + title),"END:VALARM","END:VEVENT","END:VCALENDAR"
 ];
 const encoder = new TextEncoder();
 const folded = lines.map(line => {
  let result = "", bytes = 0;
  for (const character of line) {
   const size = encoder.encode(character).length;
   if (bytes + size > 75) { result += "\r\n "; bytes = 1; }
   result += character;
   bytes += size;
  }
  return result;
 });
 return folded.join("\r\n") + "\r\n";
}
function openArenaCalendar(match) {
 const available = () => state.matches.find(item => item.id === match.id && visibleArenaPublicMatch(item));
 if (!arenaCalendarStart(match)) { toast("Este jogo não tem mais um horário futuro confirmado.",true); return; }
 if (document.getElementById("arena-calendar-dialog")) return;
 const dialog = document.createElement("dialog");
 dialog.id = "arena-calendar-dialog";
 dialog.className = "card";
 dialog.setAttribute("aria-labelledby","arena-calendar-title");
 dialog.innerHTML = `
  <form>
   <h2 id="arena-calendar-title">Lembrar deste jogo</h2>
   <p data-calendar-detail></p>
   <label>Avisar com antecedência
    <select name="minutes"><option value="5">5 minutos</option><option value="15" selected>15 minutos</option><option value="30">30 minutos</option><option value="60">1 hora</option></select>
   </label>
   <p>Abra o arquivo no seu calendário e salve o evento. Se a partida mudar, atualize o lembrete no calendário.</p>
   <div class="toolbar"><button type="submit" class="primary">Baixar lembrete</button><button type="button" data-calendar-close>Cancelar</button></div>
  </form>`;
 dialog.querySelector("[data-calendar-detail]").textContent = `${team(match.home).name} × ${team(match.away).name} · ${format(match.date)}`;
 dialog.querySelector("[data-calendar-close]").onclick = () => dialog.close();
 dialog.addEventListener("close", () => dialog.remove(), {once:true});
 dialog.querySelector("form").onsubmit = event => {
  event.preventDefault();
  const current = available();
  const date = current && arenaCalendarStart(current);
  if (!date) { dialog.close(); toast("O horário do jogo mudou ou não está disponível.",true); return; }
  const minutes = Number(new FormData(event.currentTarget).get("minutes"));
  if (![5,15,30,60].includes(minutes)) return;
  const objectUrl = URL.createObjectURL(new Blob([arenaCalendarFile(current,date,minutes)],{type:"text/calendar;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "arena-lembrete.ics";
  dialog.append(link);
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl),60000);
  dialog.close();
 };
 document.body.append(dialog);
 dialog.showModal();
}
function matchCard(m, button = false, standby = false) {
'@
$codigo = Atualizar-Trecho $codigo $antes $depois
$antes = @'
${publicFollowButton("match",m.id)}</div>
'@
$depois = @'
${publicFollowButton("match",m.id)}${arenaCalendarButton(m)}</div>
'@
$codigo = Atualizar-Trecho $codigo $antes $depois
$antes = @'
 if(event.target.closest("[data-copy-match-sheet]")){
'@
$depois = @'
 const calendarButton = event.target.closest("[data-arena-calendar]");
 if(calendarButton){
  const match = state.matches.find(m => m.id === calendarButton.dataset.arenaCalendar && visibleArenaPublicMatch(m));
  if(match)openArenaCalendar(match);
  else toast("Partida indisponível.",true);
  return;
 }
 if(event.target.closest("[data-copy-match-sheet]")){
'@
$codigo = Atualizar-Trecho $codigo $antes $depois
$backup = Join-Path ([IO.Path]::GetTempPath()) ('arena-app-antes-lembretes-' + (Get-Date -Format yyyyMMdd-HHmmss-fff) + '.js')
[IO.File]::Copy($arquivo,$backup)
[IO.File]::WriteAllText($arquivo,$codigo,$utf8)
Write-Host "Lembretes instalados. Backup: $backup" -ForegroundColor Green
