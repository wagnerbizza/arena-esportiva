$ErrorActionPreference = "Stop"

if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    throw "Instale o Node.js com npm e reabra o VS Code."
}

# Use a separate directory so local Wrangler settings cannot select another Worker.
$WorkspaceTemporario = Join-Path ([IO.Path]::GetTempPath()) ("arena-wrangler-" + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $WorkspaceTemporario | Out-Null
$ContaAnterior = $env:CLOUDFLARE_ACCOUNT_ID
Push-Location -LiteralPath $WorkspaceTemporario
try {
    $env:CLOUDFLARE_ACCOUNT_ID = "420af5359e05a926006ae9c897ee768b"
    Write-Host "Cloudflare: arena-agendador-placares (Production)."
    Write-Host "Se solicitado, entre na sua conta Cloudflare pelo navegador."
    Write-Host "Cole o NOVO token do GitHub no campo oculto do Wrangler."
    & npx.cmd --yes wrangler@4 secret put GITHUB_DISPATCH_TOKEN --name arena-agendador-placares
    if ($LASTEXITCODE -ne 0) {
        throw "O Wrangler nao confirmou a atualizacao do segredo."
    }
    Write-Host "Segredo atualizado. Registre a validade no painel da Arena." -ForegroundColor Green
} finally {
    Pop-Location
    $env:CLOUDFLARE_ACCOUNT_ID = $ContaAnterior
    Remove-Item -LiteralPath $WorkspaceTemporario -Recurse -Force
}
