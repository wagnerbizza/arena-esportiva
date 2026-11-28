param([string]$RulesFile = 'firestore.rules')
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$changes = @{}
foreach ($path in @('app.js','style.css','painel.html')) {
    $changes[$path] = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $path).Path)
}
$editsJson = @'
{"edits": [{"before": "let lastAudiencePing = 0;", "after": "const panelBarDefaults = new WeakMap();\nlet lastAudiencePing = 0;"}, {"before": "function personalCatalog() {", "after": "function panelBarGroups() {\n  const view = app.querySelector(\":scope > #view\");\n  const selectors = [\n    [\".arena-weather-card\", \"weather\", \"Previsão do tempo\"],\n    [\"[data-panel-live]\", \"live\", \"Situação dos jogos\"],\n    [\"#arenaTopMatchMonitor\", \"games\", \"Barra de jogos\"],\n    [\".arena-page-actions\", \"actions\", \"Atalhos da tela\"],\n    [\"[data-custom-area]\", \"\", \"\"]\n  ];\n  function group(root, isView) {\n    if (!root) return [];\n    const counts = new Map();\n    const bars = [...root.children].flatMap(node => {\n      if (node.matches(\".admin-heading,[hidden]\") || (node.matches(\".arena-page-actions\") && !node.children.length)) return [];\n      const known = selectors.find(([selector]) => node.matches(selector));\n      const label = known?.[2] || node.getAttribute(\"aria-label\") ||\n        (isView ? node.querySelector(\":scope > h2,:scope > h3,:scope > summary,:scope > .arena-list-heading h2,:scope > form > h2\")?.textContent.trim() : \"\");\n      if (!label) return [];\n      const key = known?.[1] || node.dataset.customArea || node.id || label;\n      let hash = 0;\n      for (const char of key) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;\n      const token = hash.toString(36);\n      const occurrence = counts.get(token) || 0;\n      counts.set(token, occurrence + 1);\n      return [{node, label, id: occurrence ? token + \"-\" + occurrence : token}];\n    });\n    bars.forEach((bar, index) => {\n      if (!panelBarDefaults.has(bar.node)) panelBarDefaults.set(bar.node, index);\n    });\n    return bars;\n  }\n  return [group(app, false), group(view, true)];\n}\n\nfunction applyPanelBarOrder(groups = panelBarGroups()) {\n  const saved = readPersonalTools().barOrder[section];\n  groups.forEach((bars, index) => {\n    const order = Array.isArray(saved?.[index]) ? saved[index] : [];\n    const rank = new Map(order.map((id, position) => [id, position]));\n    const sorted = bars.slice().sort((a,b) =>\n      (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) ||\n      panelBarDefaults.get(a.node) - panelBarDefaults.get(b.node));\n    if (sorted.every((bar, i) => bar.node === bars[i].node)) return;\n    const placeholders = bars.map(({node}) => {\n      const slot = document.createComment(\"posição da barra\");\n      node.before(slot);\n      return slot;\n    });\n    placeholders.forEach((slot, i) => slot.replaceWith(sorted[i].node));\n  });\n}\n\nfunction openPanelBarOrder() {\n  const groups = panelBarGroups();\n  const trigger = app.querySelector(\"[data-organize-panel-bars]\");\n  const dialog = document.createElement(\"dialog\");\n  dialog.className = \"arena-panel-order-dialog\";\n  dialog.setAttribute(\"aria-labelledby\", \"arenaPanelOrderTitle\");\n  dialog.innerHTML = `<h2 id=\"arenaPanelOrderTitle\">Organizar barras</h2>\n    <p>Arraste pela alça ou use ↑ e ↓. A ordem vale para sua conta nesta tela.</p>\n    ${groups.map((bars, i) => bars.length ? `<h3>${i ? \"Conteúdo da tela\" : \"Barras do painel\"}</h3><ol>${bars.map(bar => `<li data-order-key=\"${bar.id}\">\n    <span class=\"arena-order-grip\" aria-hidden=\"true\">⠿</span><span>${esc(bar.label)}</span>\n    <button type=\"button\" data-order-step=\"-1\" aria-label=\"Subir ${esc(bar.label)}\">↑</button>\n    <button type=\"button\" data-order-step=\"1\" aria-label=\"Descer ${esc(bar.label)}\">↓</button>\n    </li>`).join(\"\")}</ol>` : `<ol hidden></ol>`).join(\"\")}\n    <div class=\"toolbar\"><button type=\"button\" class=\"primary\" data-order-save>Salvar ordem</button>\n    <button type=\"button\" data-order-reset>Restaurar padrão</button>\n    <button type=\"button\" data-order-close>Cancelar</button></div>`;\n  const screen = section, account = personalStorageKey();\n  const lists = [...dialog.querySelectorAll(\"ol\")];\n  dialog.addEventListener(\"click\", event => {\n    const button = event.target.closest(\"button\");\n    if (!button) return;\n    if (button.dataset.orderStep) {\n      const item = button.closest(\"li\");\n      const previous = button.dataset.orderStep === \"-1\";\n      const neighbor = previous ? item.previousElementSibling : item.nextElementSibling;\n      if (neighbor) {\n        if (previous) neighbor.before(item);\n        else neighbor.after(item);\n        button.focus({preventScroll:true});\n      }\n      return;\n    }\n    if (button.hasAttribute(\"data-order-close\")) { dialog.close(); return; }\n    if (section !== screen || personalStorageKey() !== account) { dialog.close(); return; }\n    const personal = readPersonalTools();\n    if (button.hasAttribute(\"data-order-reset\")) delete personal.barOrder[screen];\n    else if (button.hasAttribute(\"data-order-save\")) {\n      personal.barOrder[screen] = lists.map(list => [...list.children].map(item => item.dataset.orderKey));\n    } else return;\n    savePersonalTools(personal);\n    dialog.close();\n    applyPanelBarOrder();\n  });\n  let drag;\n  dialog.addEventListener(\"pointerdown\", event => {\n    const grip = event.target.closest(\".arena-order-grip\");\n    if (!grip || !event.isPrimary || event.button !== 0) return;\n    drag = {item:grip.closest(\"li\"), pointer:event.pointerId};\n    dialog.setPointerCapture(event.pointerId);\n  });\n  dialog.addEventListener(\"pointermove\", event => {\n    if (drag?.pointer !== event.pointerId) return;\n    const target = document.elementFromPoint(event.clientX,event.clientY)?.closest(\"li\");\n    if (!target || target === drag.item || target.parentElement !== drag.item.parentElement) return;\n    const rect = target.getBoundingClientRect();\n    if (event.clientY < rect.top + rect.height / 2) target.before(drag.item);\n    else target.after(drag.item);\n  });\n  dialog.addEventListener(\"lostpointercapture\", () => { drag = null; });\n  dialog.addEventListener(\"close\", () => { dialog.remove(); trigger?.focus({preventScroll:true}); }, {once:true});\n  document.body.append(dialog);\n  dialog.showModal();\n}\n\ndocument.addEventListener(\"click\", event => {\n  if (event.target.closest(\"[data-organize-panel-bars]\") && admin && [\"admin\",\"operator\"].includes(role)) openPanelBarOrder();\n});\n\nfunction personalCatalog() {"}, {"before": "  const heading = `<div class=\"sectionhead admin-heading", "after": "  const weatherBar = document.querySelector(\".arena-weather-card\");\n  weatherBar?.remove();\n  const heading = `<div class=\"sectionhead admin-heading"}, {"before": "${gameBarSettingsButton(\"title:\"+section)}</div>`;", "after": "${gameBarSettingsButton(\"title:\"+section)}${[\"admin\",\"operator\"].includes(role)?'<button type=\"button\" data-organize-panel-bars>Organizar barras</button>':\"\"}</div>`;"}, {"before": "<div class=\"noprint\">${liveStatusPanel(\"admin\")}</div>", "after": "<div class=\"noprint\" data-panel-live>${liveStatusPanel(\"admin\")}</div>"}, {"before": "  if(muralForm)$(\"#arenaMuralForm\")?.replaceWith(muralForm);", "after": "  if (weatherBar) {\n    panelBarDefaults.delete(weatherBar);\n    app.querySelector(\".admin-heading\").after(weatherBar);\n  }\n  applyPanelBarOrder();\n  if(muralForm)$(\"#arenaMuralForm\")?.replaceWith(muralForm);"}, {"before": "return {hidden:Array.isArray(data.hidden)?data.hidden:[]", "after": "return {barOrder:data.barOrder && typeof data.barOrder===\"object\" && !Array.isArray(data.barOrder) ? data.barOrder : {},hidden:Array.isArray(data.hidden)?data.hidden:[]"}, {"before": "} catch {return {hidden:[],disabled:[],pins:[],favorites:[],colors:{},sizes:{},width:240", "after": "} catch {return {barOrder:{},hidden:[],disabled:[],pins:[],favorites:[],colors:{},sizes:{},width:240"}, {"before": "    applySyncedInterface(personal);\n  },()=>{});", "after": "    applySyncedInterface(personal);\n    if (app.querySelector(\".admin-heading\")) applyPanelBarOrder();\n  },()=>{});"}]}
'@
$edits = (ConvertFrom-Json -InputObject $editsJson).edits
$app = $changes['app.js']
$lineBreak = if ($app.Contains("`r`n")) { "`r`n" } else { "`n" }
foreach ($edit in $edits) {
    $before = $edit.before.Replace("`n",$lineBreak)
    $after = $edit.after.Replace("`n",$lineBreak)
    if ($app.Contains($after)) { continue }
    $at = $app.IndexOf($before,[StringComparison]::Ordinal)
    if ($at -lt 0 -or $app.IndexOf($before,$at+$before.Length,[StringComparison]::Ordinal) -ge 0) {
        throw "Trecho diferente no app.js: $($edit.before.Split([char]10)[0].Substring(0,[Math]::Min(90,$edit.before.Split([char]10)[0].Length))). Nenhum arquivo foi alterado."
    }
    $app = $app.Remove($at,$before.Length).Insert($at,$after)
}
$changes['app.js'] = $app
$css = @'
/* Arena: ordem pessoal das barras do painel */
.admin-heading [data-organize-panel-bars] { min-height:44px; }
.arena-panel-order-dialog {
  width:min(34rem,calc(100% - 24px));
  max-height:85dvh;
  overflow:auto;
  color:var(--text);
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:14px;
  padding:clamp(12px,3vw,22px);
}
.arena-panel-order-dialog::backdrop { background:#0009; }
.arena-panel-order-dialog li {
  display:grid;
  grid-template-columns:auto minmax(0,1fr) auto auto;
  align-items:center;
  gap:6px;
  margin-block:6px;
  overflow-wrap:anywhere;
}
.arena-panel-order-dialog ol { padding:0; }
.arena-panel-order-dialog :is(button,.arena-order-grip) { min-block-size:44px; }
.arena-panel-order-dialog li button { min-inline-size:44px; padding:4px; }
.arena-order-grip {
  display:grid;
  place-items:center;
  min-inline-size:44px;
  cursor:grab;
  touch-action:none;
  user-select:none;
}
'@
if (-not $changes['style.css'].Contains('/* Arena: ordem pessoal das barras do painel */')) {
    $changes['style.css'] += "`r`n" + $css + "`r`n"
}
foreach ($path in @('painel.html')) {
    $reference = '(?i)((?:href|src)=["''](?:\./)?(?:style\.css|app\.js))(?:\?[^"'']*)?(?=["''])'
    if ([regex]::Matches($changes[$path],$reference).Count -ne 2) {
        throw "Referencias de CSS e JavaScript diferentes em $path. Nenhum arquivo foi alterado."
    }
    $changes[$path] = [regex]::Replace($changes[$path],$reference,'${1}?v=ordem-pessoal-barras-1')
}
foreach ($path in $changes.Keys) {
    $absolute = (Resolve-Path -LiteralPath $path).Path
    if ([IO.File]::ReadAllText($absolute) -cne $changes[$path]) {
        [IO.File]::WriteAllText($absolute,$changes[$path],$utf8)
    }
}
Write-Host 'Ordem pessoal das barras instalada.'
