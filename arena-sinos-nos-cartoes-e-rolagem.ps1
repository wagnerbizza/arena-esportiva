$ErrorActionPreference = 'Stop'
$app = Join-Path $PSScriptRoot 'app.js'
$style = Join-Path $PSScriptRoot 'style.css'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$texto = [IO.File]::ReadAllText($app,$utf8)
$css = [IO.File]::ReadAllText($style,$utf8)
if ($texto.Contains('const arenaReminderMarkKey') -and $css.Contains('arena-sinos-cartoes-rolagem-v1')) { Write-Host 'Ajuste ja instalado.'; return }
$nl = if ($texto.Contains("`r`n")) { "`r`n" } else { "`n" }
function Trocar([string]$orig,[string]$antes,[string]$depois) {
    $antes = ($antes -split '\r?\n') -join $nl
    $depois = ($depois -split '\r?\n') -join $nl
    if ([regex]::Matches($orig,[regex]::Escape($antes)).Count -ne 1) { throw 'Trecho do Arena diferente do esperado. Nenhum arquivo foi alterado.' }
    return $orig.Replace($antes,$depois)
}
$antes = @'
function arenaCalendarButton(match) {
'@
$depois = @'
const arenaReminderMarkKey = "arena-lembretes-marcados-v1";
function arenaReminderMarks() {
 try {
  const saved = JSON.parse(localStorage.getItem(arenaReminderMarkKey) || "[]");
  return new Set(Array.isArray(saved) ? saved : []);
 } catch { return new Set(); }
}
function arenaCalendarButton(match) {
'@
$texto = Trocar $texto $antes $depois
$antes = @'
 return arenaCalendarStart(match)
  ? `<button type="button" class="arena-icon-action" data-arena-calendar="${esc(match.id)}">${arenaIcon("reminderBell")}<span>Lembrar deste jogo</span></button>`
'@
$depois = @'
 const marked = arenaReminderMarks().has(match.id);
 return arenaCalendarStart(match)
  ? `<button type="button" class="arena-icon-action" data-arena-calendar="${esc(match.id)}" data-reminder-marked="${marked}">${arenaIcon("reminderBell")}<span>${marked ? "Lembrete marcado" : "Lembrar deste jogo"}</span></button>`
'@
$texto = Trocar $texto $antes $depois
$antes = @'
   <p>Abra o arquivo no seu calendário e salve o evento. Se a partida mudar, atualize o lembrete no calendário.</p>
'@
$depois = @'
   <p>Marque o jogo neste navegador. Para receber um aviso, baixe o arquivo e salve no seu calendário. Se desmarcar aqui, retire também o evento que já salvou no calendário.</p>
   <p data-calendar-feedback role="status"></p>
'@
$texto = Trocar $texto $antes $depois
$antes = @'
<button type="button" data-calendar-close>Cancelar</button>
'@
$depois = @'
<button type="button" data-calendar-mark>${arenaReminderMarks().has(match.id) ? "Desmarcar no Arena" : "Marcar no Arena"}</button><button type="button" data-calendar-close>Fechar</button>
'@
$texto = Trocar $texto $antes $depois
$antes = @'
 dialog.querySelector("[data-calendar-close]").onclick = () => dialog.close();
'@
$depois = @'
 dialog.querySelector("[data-calendar-close]").onclick = () => dialog.close();
 const mark = dialog.querySelector("[data-calendar-mark]");
 mark.onclick = () => {
  const marks = arenaReminderMarks();
  const marked = !marks.has(match.id);
  if (marked) marks.add(match.id); else marks.delete(match.id);
  const feedback = dialog.querySelector("[data-calendar-feedback]");
  try { localStorage.setItem(arenaReminderMarkKey, JSON.stringify([...marks])); }
  catch { feedback.textContent = "O navegador não permitiu salvar a marcação."; return; }
  mark.textContent = marked ? "Desmarcar no Arena" : "Marcar no Arena";
  feedback.textContent = marked ? "Marcado neste navegador." : "Marcação removida deste navegador.";
  document.querySelectorAll("[data-arena-calendar]").forEach(button => {
   if (button.dataset.arenaCalendar !== match.id) return;
   button.dataset.reminderMarked = String(marked);
   button.querySelector("span").textContent = marked ? "Lembrete marcado" : "Lembrar deste jogo";
  });
 };
'@
$texto = Trocar $texto $antes $depois
$antes = @'
${admin&&!standby&&visibleArenaPublicMatch(m)?arenaCalendarButton(m):""}
'@
$depois = ''
$texto = Trocar $texto $antes $depois
$antes = @'
${publicFollowButton("match",m.id)}${arenaCalendarButton(m)}</div>
'@
$depois = @'
${publicFollowButton("match",m.id)}</div>
'@
$texto = Trocar $texto $antes $depois
$antes = @'
: matchCardDetails(m)}<div class="score arena-team-scoreboard">
'@
$depois = @'
: matchCardDetails(m)}${!standby && visibleArenaPublicMatch(m) && arenaCalendarStart(m) ? `<div class="arena-card-reminder">${arenaCalendarButton(m)}</div>` : ""}<div class="score arena-team-scoreboard">
'@
$texto = Trocar $texto $antes $depois
$antes = @'
${esc(m.status)}</span></div>${standby ?
'@
$depois = @'
${esc(m.status === "Agendada" && Number.isFinite(Date.parse(m.date)) && Date.parse(m.date) <= Date.now() ? "Horário passou" : m.status)}</span></div>${standby ?
'@
$texto = Trocar $texto $antes $depois
$estilo = @'
/* arena-sinos-cartoes-rolagem-v1 */
@media screen {
  #arenaPageNavigation:not([hidden]) {
    display: grid !important;
    grid-template-columns: minmax(0,1fr) !important;
    grid-auto-flow: row !important;
    flex-direction: column !important;
  }
  #arenaPageNavigation[hidden] { display: none !important; }
  .arena-card-reminder { margin: 8px 0; }
  .arena-card-reminder button { max-width: 100%; min-height: 44px; white-space: normal; }
  [data-arena-calendar][data-reminder-marked="true"] { border-color: var(--accent); color: var(--accent); }
}
@media screen and (max-width: 520px) {
  .arena-card-reminder button { width: 100%; justify-content: center; }
}
'@
$backup = Join-Path ([IO.Path]::GetTempPath()) ('arena-sinos-cartoes-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($backup)
[IO.File]::Copy($app,(Join-Path $backup 'app.js'))
[IO.File]::Copy($style,(Join-Path $backup 'style.css'))
try {
    [IO.File]::WriteAllText($app,$texto,$utf8)
    [IO.File]::WriteAllText($style,$css + "`r`n" + $estilo + "`r`n",$utf8)
} catch {
    [IO.File]::Copy((Join-Path $backup 'app.js'),$app,$true)
    [IO.File]::Copy((Join-Path $backup 'style.css'),$style,$true)
    throw
}
Write-Host "Sinos e setas atualizados. Backup: $backup"
