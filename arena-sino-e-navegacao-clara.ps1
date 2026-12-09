$ErrorActionPreference = 'Stop'
$app = Join-Path $PSScriptRoot 'app.js'
$estilo = Join-Path $PSScriptRoot 'style.css'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$texto = [IO.File]::ReadAllText($app,$utf8)
$css = [IO.File]::ReadAllText($estilo,$utf8)
$nl = if ($texto.Contains("`r`n")) { "`r`n" } else { "`n" }
function Trocar([string]$orig,[string]$antes,[string]$depois) {
    $antes = ($antes -split '\r?\n') -join $nl
    $depois = ($depois -split '\r?\n') -join $nl
    if ($orig.Contains($depois)) { return $orig }
    if ([regex]::Matches($orig,[regex]::Escape($antes)).Count -ne 1) {
        throw 'Trecho do Arena diferente do esperado. Nenhum arquivo foi alterado.'
    }
    return $orig.Replace($antes,$depois)
}
$antes = @'
const paths={gear:
'@
$depois = @'
const paths={reminderBell:"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",gear:
'@
$texto = Trocar $texto $antes $depois
$antes = @'
${arenaIcon("calendar")}<span>Lembrar deste jogo</span>
'@
$depois = @'
${arenaIcon("reminderBell")}<span>Lembrar deste jogo</span>
'@
$texto = Trocar $texto $antes $depois
$antes = @'
const upcoming = state.matches.filter((match) => ["Agendada", "Adiada"].includes(match.status))
'@
$depois = @'
const upcoming = state.matches.filter((match) => arenaCalendarStart(match) && (context === "admin" || visibleArenaPublicMatch(match)))
'@
$texto = Trocar $texto $antes $depois
$antes = @'
${liveStatusPanel("public")}${muralPublicCard()}
'@
$depois = @'
${liveStatusPanel("public")}${publicReminderGuide()}${muralPublicCard()}
'@
$texto = Trocar $texto $antes $depois
$antes = @'
function publicHub(){
'@
$depois = @'
function publicReminderGuide() {
 const next = state.matches
  .filter(match => visibleArenaPublicMatch(match) && arenaCalendarStart(match))
  .sort((left,right) => Date.parse(left.date) - Date.parse(right.date))[0];
 return `<section class="card arena-public-reminder-guide" aria-labelledby="arena-public-reminder-title">
  <h2 id="arena-public-reminder-title">Lembretes de jogos</h2>
  <p class="muted">Toque no sino, escolha a antecedência e salve o evento no seu calendário. É o calendário que envia o aviso.</p>
  ${next ? `<p><strong>Próximo jogo:</strong> ${esc(name(next.home))} × ${esc(name(next.away))} · ${esc(format(next.date))}</p>` : '<p>Os lembretes aparecem quando houver um jogo futuro com horário confirmado.</p>'}
  <div class="toolbar">
   ${next ? arenaCalendarButton(next) : ""}
   <button type="button" data-public-area="schedule">Ver agenda de jogos</button>
   <button type="button" class="arena-icon-action" data-arena-reminder-settings>${arenaIcon("gear")}<span>Ajustes de lembretes</span></button>
  </div>
 </section>`;
}
function publicHub(){
'@
$texto = Trocar $texto $antes $depois
$antes = @'
 return `${publicStatistics()}${publicSportSummary()}<nav class="public-navigation" aria-label="Conteúdo do painel público">${tabs.map(([id,label])=>`<button type="button" data-public-area="${id}" class="${id===publicArea?"active":""}" ${id===publicArea?'aria-current="page"':""}>${label}</button>`).join("")}</nav><div class="toolbar"><button type="button" data-arena-reminder-settings>Ajustes de lembretes</button></div><div id="publicHubContent">${publicHubContent()}</div>`;
'@
$depois = @'
 const principal = new Set(["active","live","schedule","results"]);
 const tab = ([id,label]) => `<button type="button" data-public-area="${id}" class="${id===publicArea?"active":""}" ${id===publicArea?'aria-current="page"':""}>${label}</button>`;
 const sectionLabel = tabs.find(([id]) => id === publicArea)?.[1] || ({match:"Ficha da partida",search:"Resultados da busca"})[publicArea] || "Jogos";
 return `<nav aria-label="Conteúdo do painel público">
  <div class="public-navigation" aria-label="Jogos e resultados">${tabs.filter(([id]) => principal.has(id)).map(tab).join("")}</div>
  <div class="public-navigation" aria-label="Equipes e outros conteúdos">${tabs.filter(([id]) => !principal.has(id)).map(tab).join("")}</div>
 </nav><div id="publicHubContent"><h3 class="arena-public-current-section">${esc(sectionLabel)}</h3>${publicHubContent()}</div>${publicStatistics()}${publicSportSummary()}`;
'@
$texto = Trocar $texto $antes $depois
$antes = @'
<button type="submit" class="primary">Baixar lembrete</button>
'@
$depois = @'
<button type="submit" class="primary">Baixar para o calendário</button>
'@
$texto = Trocar $texto $antes $depois
$adicao = @'
/* arena-publico-lembretes-visiveis-v1 */
@media screen {
  .arena-public-reminder-guide { margin-block: 14px; }
  .arena-public-reminder-guide h2 { margin-block: 0 6px; }
  .arena-public-reminder-guide p { margin-block: 6px 10px; overflow-wrap: anywhere; }
  .arena-public-reminder-guide .toolbar { display: flex; flex-wrap: wrap; gap: 8px; }
  .arena-public-reminder-guide button,
  .public-navigation button,
  .match-card [data-arena-calendar] { min-height: 44px; }
  .arena-public-current-section { margin-block: 14px 10px; }
  .arena-public-reminder-guide [data-arena-calendar],
  .match-card [data-arena-calendar] { border-color: var(--accent); }
  #arena-calendar-dialog,#arena-reminder-settings { box-sizing: border-box; width: min(34rem,calc(100% - 24px)); max-height: calc(100dvh - 24px); overflow: auto; }
}
@media screen and (max-width: 520px) {
  .arena-public-reminder-guide .toolbar { display: grid; grid-template-columns: minmax(0,1fr); }
  .arena-public-reminder-guide button { width: 100%; justify-content: center; }
  body .public-navigation { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .public-navigation button { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
}
'@
if (!$css.Contains('arena-publico-lembretes-visiveis-v1')) { $css += "`r`n" + $adicao + "`r`n" }
$backup = Join-Path ([IO.Path]::GetTempPath()) ('arena-lembretes-visiveis-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($backup)
[IO.File]::Copy($app,(Join-Path $backup 'app.js'))
[IO.File]::Copy($estilo,(Join-Path $backup 'style.css'))
try {
    [IO.File]::WriteAllText($app,$texto,$utf8)
    [IO.File]::WriteAllText($estilo,$css,$utf8)
} catch {
    [IO.File]::Copy((Join-Path $backup 'app.js'),$app,$true)
    [IO.File]::Copy((Join-Path $backup 'style.css'),$estilo,$true)
    throw
}
Write-Host "Lembretes e navegacao publica atualizados. Backup: $backup"
