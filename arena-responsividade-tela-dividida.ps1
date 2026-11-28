$ErrorActionPreference = 'Stop'
$cssPath = Join-Path (Get-Location).Path 'arena-operacao.css'
$panelPath = Join-Path (Get-Location).Path 'painel.html'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$css = [IO.File]::ReadAllText($cssPath)
$panel = [IO.File]::ReadAllText($panelPath)
$rules = @'
/* Arena: controles da cabine ajustados à largura disponível */
@media screen {
  .arena-operation-workspace .arena-op-settings,
  .arena-op-settings fieldset {
    min-inline-size: 0;
  }

  .arena-op-settings .arena-op-order-row {
    flex-wrap: wrap;
  }

  .arena-op-order-row > span {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }

  .arena-op-settings button {
    max-inline-size: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  @container arena-cabin (max-width: 720px) {
    .arena-op-settings .arena-op-order-row > span {
      flex-basis: 100%;
    }
  }
}
'@
$reference = '(?i)(href\s*=\s*["''](?:\./)?arena-operacao\.css)(?:\?[^"'']*)?(?=["''])'
if (-not $css.Contains('.arena-op-order-row') -or -not [regex]::IsMatch($panel, $reference)) {
    throw 'A estrutura da Cabine nesta pasta difere da esperada. Nenhum arquivo foi alterado.'
}
$nextPanel = [regex]::Replace($panel, $reference, '${1}?v=cabine-largura-util-2')
if (-not $css.Contains('/* Arena: controles da cabine ajustados')) {
    [IO.File]::AppendAllText($cssPath, "`r`n" + $rules + "`r`n", $utf8)
}
if ($nextPanel -cne $panel) {
    [IO.File]::WriteAllText($panelPath, $nextPanel, $utf8)
}
Write-Host 'Responsividade da cabine atualizada.'
