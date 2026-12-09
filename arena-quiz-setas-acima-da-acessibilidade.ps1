$ErrorActionPreference = 'Stop'
$painel = Join-Path $PSScriptRoot 'painel.html'
$app = Join-Path $PSScriptRoot 'app.js'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
if (![IO.File]::Exists($painel)) { throw 'Coloque este instalador na pasta do Arena ou do Quiz.' }
$html = [IO.File]::ReadAllText($painel,$utf8)
$marca = 'arena-quiz-setas-acima-acessibilidade-v1'
$estilo = @'
/* arena-quiz-setas-acima-acessibilidade-v1 */
@media screen {
  html body {
    --atalho-lateral-tamanho: 54px;
    --atalho-lateral-direita: max(18px, calc(env(safe-area-inset-right, 0px) + 8px));
    --atalho-lateral-base: calc(64px + env(safe-area-inset-bottom, 0px));
    --atalho-lateral-espaco: 10px;
  }
  html body button.accessibility-float,
  html body.qi-modern button.qi-accessibility-float {
    position: fixed !important;
    inset: auto var(--atalho-lateral-direita) var(--atalho-lateral-base) auto !important;
    box-sizing: border-box;
    width: var(--atalho-lateral-tamanho) !important;
    height: var(--atalho-lateral-tamanho) !important;
    min-width: var(--atalho-lateral-tamanho) !important;
    min-height: var(--atalho-lateral-tamanho) !important;
    margin: 0 !important;
  }
  html body :is(#arenaPageNavigation,#qi-rolagem):not([hidden]) {
    position: fixed !important;
    inset: auto var(--atalho-lateral-direita) calc(var(--atalho-lateral-base) + var(--atalho-lateral-tamanho) + var(--atalho-lateral-espaco)) auto !important;
    display: grid !important;
    grid-template-columns: var(--atalho-lateral-tamanho) !important;
    grid-auto-flow: row !important;
    gap: var(--atalho-lateral-espaco) !important;
    margin: 0 !important;
    padding: 0 !important;
    width: max-content !important;
  }
  html body :is(#arenaPageNavigation,#qi-rolagem) > button {
    box-sizing: border-box;
    width: var(--atalho-lateral-tamanho) !important;
    height: var(--atalho-lateral-tamanho) !important;
    min-width: var(--atalho-lateral-tamanho) !important;
    min-height: var(--atalho-lateral-tamanho) !important;
    margin: 0 !important;
    padding: 0 !important;
    display: grid;
    place-items: center;
  }
}
@media screen and (max-width: 767px), screen and (max-height: 450px) {
  html body {
    --atalho-lateral-tamanho: 46px;
    --atalho-lateral-direita: max(12px, calc(env(safe-area-inset-right, 0px) + 8px));
    --atalho-lateral-espaco: 8px;
  }
}
@media screen and (max-height: 450px) {
  html body { --atalho-lateral-base: calc(14px + env(safe-area-inset-bottom, 0px)); }
}
'@
if ($html.Contains('rolagem.id = "qi-rolagem"')) {
    $arquivo = $painel
    $original = $html
    if ($original.Contains($marca)) { Write-Host 'Setas do Quiz ja ajustadas.'; return }
    $posicao = $original.LastIndexOf('</body>', [StringComparison]::OrdinalIgnoreCase)
    if ($posicao -lt 0) { throw 'Fim do painel do Quiz nao localizado.' }
    $novo = $original.Insert($posicao,('<style id="' + $marca + '">' + "`r`n" + $estilo + "`r`n</style>`r`n"))
} elseif ([IO.File]::Exists($app) -and [IO.File]::ReadAllText($app,$utf8).Contains('navigation.id = "arenaPageNavigation"')) {
    $arquivo = Join-Path $PSScriptRoot 'style.css'
    $original = [IO.File]::ReadAllText($arquivo,$utf8)
    if ($original.Contains($marca)) { Write-Host 'Setas do Arena ja ajustadas.'; return }
    $novo = $original + "`r`n" + $estilo + "`r`n"
} else { throw 'Os controles de rolagem do Arena ou do Quiz nao foram reconhecidos.' }
$backup = Join-Path ([IO.Path]::GetTempPath()) ('antes-setas-' + [Guid]::NewGuid().ToString('N') + '-' + [IO.Path]::GetFileName($arquivo))
[IO.File]::Copy($arquivo,$backup)
[IO.File]::WriteAllText($arquivo,$novo,$utf8)
Write-Host "Setas ajustadas. Backup: $backup"
