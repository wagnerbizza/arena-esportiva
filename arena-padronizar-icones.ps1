$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $PSScriptRoot 'arena-extras.css'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$css = [IO.File]::ReadAllText($arquivo,$utf8)
if ($css.Contains('arena-alinhamento-icones-v1')) { Write-Host 'Ajuste ja aplicado.'; return }
$bloco = @'

/* arena-alinhamento-icones-v1 */
@media screen {
  button:is(.arena-weather-pin,.arena-game-bar-pin,.arena-game-bar-settings,.arena-op-score-pin,.arena-op-settings-trigger) {
    inline-size: var(--arena-bar-control-size,44px);
    min-inline-size: var(--arena-bar-control-size,44px);
    min-block-size: var(--arena-bar-control-size,44px);
    box-sizing: border-box;
    padding: 0;
    align-items: center;
    justify-content: center;
    place-items: center;
    line-height: 1;
  }
  body button:is(.arena-weather-pin,.arena-game-bar-pin,.arena-game-bar-settings,.arena-op-score-pin,.arena-op-settings-trigger) > svg {
    display: block;
    inline-size: 20px;
    block-size: 20px;
    flex: none;
  }
  body:not([data-admin="true"]) main :is(.arena-weather-card,.arena-live-pinnable) > button.arena-weather-pin {
    position: absolute;
    display: grid;
    inset-block-start: 50%;
    inset-block-end: auto;
    inset-inline-end: var(--arena-bar-control-inset,8px);
    inset-inline-start: auto;
    transform: translateY(-50%);
    margin: 0;
    z-index: 1;
  }
  body:not([data-admin="true"]) main .arena-weather-card[hidden] > button.arena-weather-pin {
    display: none;
  }
  body:not([data-admin="true"]) main .arena-weather-card:has(#arenaWeather[open]) > button.arena-weather-pin {
    inset-block-start: var(--arena-bar-control-inset,8px);
    transform: none;
  }
  body:not([data-admin="true"]) main .arena-live-pinnable:has(> button.arena-weather-pin),
  body:not([data-admin="true"]) main .arena-weather-card:has(> button.arena-weather-pin) > #arenaWeather > summary {
    padding-inline-end: calc(var(--arena-bar-control-size,44px) + 2 * var(--arena-bar-control-inset,8px));
  }
}
'@
$nl = if ($css.Contains("`r`n")) { "`r`n" } else { "`n" }
$bloco = ($bloco -split '\r?\n') -join $nl
[IO.File]::AppendAllText($arquivo,$nl+$bloco+$nl,$utf8)
Write-Host 'Icones e alfinetes do Arena padronizados.' -ForegroundColor Green
