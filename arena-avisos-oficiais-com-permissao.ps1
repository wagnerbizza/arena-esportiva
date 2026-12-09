param([Parameter(Mandatory=$true)][string]$Regras)
$ErrorActionPreference = 'Stop'
$arquivoApp = Join-Path $PSScriptRoot 'app.js'
$arquivoStore = Join-Path $PSScriptRoot 'spark-store.js'
$saidaRegras = Join-Path (Split-Path -Parent (Resolve-Path -LiteralPath $Regras).Path) 'firestore-arena-avisos-oficiais.rules'
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$app = [IO.File]::ReadAllText($arquivoApp,$utf8)
$store = [IO.File]::ReadAllText($arquivoStore,$utf8)
$rules = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $Regras).Path,$utf8)
function Trocar([string]$orig,[string]$antes,[string]$depois) {
    $nl = if ($orig.Contains("`r`n")) { "`r`n" } else { "`n" }
    $antes = ($antes -split '\r?\n') -join $nl
    $depois = ($depois -split '\r?\n') -join $nl
    if ($orig.Contains($depois)) { return $orig }
    if ([regex]::Matches($orig,[regex]::Escape($antes)).Count -ne 1) { throw 'Trecho do Arena diferente do esperado. Nenhum arquivo foi gravado.' }
    return $orig.Replace($antes,$depois)
}
$antes = @'
function quickMatchControls(m,locked,live,c) {
'@
$depois = @'
function canPublishMatchNotice(matchId) {
 return Boolean(matchId) && (role === "admin" ||
  (role === "operator" && operatorPermissions.includes("publishMatchNotices") && cloud?.canOperate(matchId)));
}
function quickMatchControls(m,locked,live,c) {
'@
$app = Trocar $app $antes $depois
$antes = @'
<h3>Avisos rápidos</h3><div class="toolbar">
'@
$depois = @'
<h3>Avisos oficiais rápidos</h3>${!canPublishMatchNotice(m.id) ? '<p class="muted">A publicação exige autorização para esta partida.</p>' : ""}<div class="toolbar">
'@
$app = Trocar $app $antes $depois
$antes = @'
data-fast-notice="arbitragem" ${locked ?
'@
$depois = @'
data-fast-notice="arbitragem" ${locked || !canPublishMatchNotice(m.id) ?
'@
$app = Trocar $app $antes $depois
$antes = @'
data-fast-notice="atendimento" ${locked ?
'@
$depois = @'
data-fast-notice="atendimento" ${locked || !canPublishMatchNotice(m.id) ?
'@
$app = Trocar $app $antes $depois
$antes = @'
data-fast-notice="retirar" ${locked || !m.publicNotice ?
'@
$depois = @'
data-fast-notice="retirar" ${locked || !canPublishMatchNotice(m.id) || !m.publicNotice ?
'@
$app = Trocar $app $antes $depois
$antes = @'
<h3>Aviso para quem está assistindo</h3><form id="public-notice">
'@
$depois = @'
<h3>Aviso oficial da partida</h3><p class="muted">${canPublishMatchNotice(m.id) ? "A mensagem fica visível na ficha pública do jogo." : "A publicação exige autorização para esta partida."}</p><form id="public-notice"><fieldset ${canPublishMatchNotice(m.id) ? "" : "disabled"}>
'@
$app = Trocar $app $antes $depois
$antes = @'
>Retirar aviso</button></p></form></div>
'@
$depois = @'
>Retirar aviso</button></p></fieldset></form></div>
'@
$app = Trocar $app $antes $depois
$antes = @'
${authorizationSection("external-sports"
'@
$depois = @'
${authorizationSection("match-notices","Avisos oficiais de partida","Autoriza publicar e retirar avisos somente nas partidas liberadas para operação.",`<label class="confirmation-check"><input type="checkbox" name="publishMatchNotices" ${checked("publishMatchNotices")}><span>Publicar avisos oficiais de partida</span></label>`,permissions.includes("publishMatchNotices")?1:0)}${authorizationSection("external-sports"
'@
$app = Trocar $app $antes $depois
$antes = @'
permissions:[...(f.elements.adjustBars?.checked?
'@
$depois = @'
permissions:[...(f.elements.publishMatchNotices?.checked?["publishMatchNotices"]:[]),...(f.elements.adjustBars?.checked?
'@
$app = Trocar $app $antes $depois
$antes = @'
const permissionNames={adjustBars:
'@
$depois = @'
const permissionNames={publishMatchNotices:"Publicar avisos oficiais de partida",adjustBars:
'@
$app = Trocar $app $antes $depois
$antes = @'
      await dispatch({ type: "notice", matchId: selected,
'@
$depois = @'
      if (!canPublishMatchNotice(selected)) throw Error("Sem autorização para publicar aviso nesta partida.");
      await dispatch({ type: "notice", matchId: selected,
'@
$app = Trocar $app $antes $depois
$antes = @'
        await dispatch({type:"notice",matchId:selected,
'@
$depois = @'
        if (!canPublishMatchNotice(selected)) throw Error("Sem autorização para publicar aviso nesta partida.");
        await dispatch({type:"notice",matchId:selected,
'@
$app = Trocar $app $antes $depois
$antes = @'
"externalNews","adjustBars","configureExternalMini"].includes(p)
'@
$depois = @'
"externalNews","adjustBars","configureExternalMini","publishMatchNotices"].includes(p)
'@
$store = Trocar $store $antes $depois
$antes = @'
e.type == 'aviso' && changedOnly(d,b,['publicNotice'])
'@
$depois = @'
e.type == 'aviso' && (owner() || (operator() && 'publishMatchNotices' in get(/databases/$(database)/documents/users/$(request.auth.uid)).data.get('permissions',[]))) && changedOnly(d,b,['publicNotice'])
'@
$rules = Trocar $rules $antes $depois
$allowlist = [regex]"(d\.get\('permissions',\[\]\)\.hasOnly\(\[)([^\]\r\n]+)(\]\))"
$limite = [regex]"(d\.get\('permissions',\[\]\)\.size\(\)\s*<=\s*)(\d+)"
if ($allowlist.Matches($rules).Count -ne 1 -or $limite.Matches($rules).Count -ne 1) { throw 'A lista de permissoes nas regras nao foi reconhecida.' }
$match = $allowlist.Match($rules)
if (!$match.Groups[2].Value.Contains("'publishMatchNotices'")) {
    $rules = $allowlist.Replace($rules, {
        param($m)
        $m.Groups[1].Value + $m.Groups[2].Value + ",'publishMatchNotices'" + $m.Groups[3].Value
    })
    $rules = $limite.Replace($rules, {
        param($m)
        $m.Groups[1].Value + ([int]$m.Groups[2].Value + 1)
    })
}
if ([IO.File]::Exists($saidaRegras) -and [IO.File]::ReadAllText($saidaRegras,$utf8) -ne $rules) {
    throw 'Ja existe um arquivo de regras de saida diferente. Guarde-o com outro nome e execute novamente.'
}
$backup = Join-Path ([IO.Path]::GetTempPath()) ('arena-avisos-oficiais-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($backup)
[IO.File]::Copy($arquivoApp,(Join-Path $backup 'app.js'))
[IO.File]::Copy($arquivoStore,(Join-Path $backup 'spark-store.js'))
try {
    [IO.File]::WriteAllText($saidaRegras,$rules,$utf8)
    [IO.File]::WriteAllText($arquivoStore,$store,$utf8)
    [IO.File]::WriteAllText($arquivoApp,$app,$utf8)
} catch {
    [IO.File]::Copy((Join-Path $backup 'app.js'),$arquivoApp,$true)
    [IO.File]::Copy((Join-Path $backup 'spark-store.js'),$arquivoStore,$true)
    throw
}
Write-Host "Arena atualizado. Publique as regras: $saidaRegras"
