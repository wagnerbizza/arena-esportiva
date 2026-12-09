import {applyAppearance, getAppearance, setAppearance, watchAppearance} from "./arena-appearance.js?v=1";
/* APLICAÇÃO — seções numeradas para facilitar futuras alterações.
   1 conexão | 2 visualização | 3 cadastros | 4 partida | 5 importação | 6 relatórios.
   Nunca acrescente senhas neste arquivo. Dados externos são escapados antes da exibição. */
// Arquivo sem ferramenta de compilação: funciona no GitHub Pages.
const trainingMode = new URLSearchParams(location.search).get("demonstracao") === "1";
const D = window.Domain,
  C = trainingMode ? { ...window.CONFIG, demo: true } : window.CONFIG,
  M = window.SparkModel,
  admin = document.body.dataset.admin === "true";
const panelBarDefaults = new WeakMap();
let lastAudiencePing = 0;
let publicAudienceStats = null, publicAudienceBusy = false;
let publicAudienceReadError = "", publicAudienceWriteError = "";
function audienceErrorCode(error) {
 const code = typeof error?.code === "string" ? error.code : "erro-desconhecido";
 return /^[a-z0-9/-]{1,80}$/.test(code) ? code : "erro-desconhecido";
}
function updatePublicAudienceLabels() {
 for (const output of app.querySelectorAll("[data-public-audience]"))
  output.innerHTML = admin ? publicAudienceText() : publicAudienceBadge();
}
let stopPublicAudience = null, audienceWindowTimer;
function refreshPublicAudience() {
 if (C.demo || !cloud || document.hidden || stopPublicAudience || (admin && !["admin","operator"].includes(role))) return;
 publicAudienceBusy = true;
 stopPublicAudience = cloud.watchPublicAudience(data=>{
  clearTimeout(audienceWindowTimer);
  publicAudienceBusy = false;
  publicAudienceReadError = "";
  publicAudienceStats = data ? {total:data.total,now:data.expiresAt > Date.now() ? data.active : 0} : null;
  updatePublicAudienceLabels();
  if (publicAudienceStats?.now > 0) audienceWindowTimer = setTimeout(()=>{
   publicAudienceStats = {...publicAudienceStats,now:0};
   updatePublicAudienceLabels();
  },Math.max(0,data.expiresAt-Date.now()));
 },error=>{
  stopPublicAudience = null;
  clearTimeout(audienceWindowTimer);
  publicAudienceBusy = false;
  publicAudienceStats = null;
  publicAudienceReadError = audienceErrorCode(error);
  updatePublicAudienceLabels();
 });
}
const audiencePinKey = () => "arena-audience-pin-v1:" + (user?.uid || "");
function audienceMonitorPinned() {
 try { return localStorage.getItem(audiencePinKey()) === "1"; } catch { return false; }
}
const audienceMonitorObserver = typeof ResizeObserver === "function" ? new ResizeObserver(syncAudienceMonitorOffset) : null;
function syncAudienceMonitorOffset() {
 const monitor = app.querySelector(".arena-audience-monitor.is-pinned");
 document.documentElement.style.setProperty("--arena-audience-sticky-height", `${monitor?.offsetHeight || 0}px`);
}
document.addEventListener("click",event=>{
 const button = event.target.closest("[data-audience-pin]");
 if (!button) return;
 const monitor = button.closest(".arena-audience-monitor");
 const pinned = monitor.classList.toggle("is-pinned");
 try { localStorage.setItem(audiencePinKey(),pinned ? "1" : "0"); } catch {}
 button.setAttribute("aria-pressed",String(pinned));
 button.setAttribute("aria-label",gameBarPinLabel(pinned));
 button.title = gameBarPinLabel(pinned);
 button.innerHTML = arenaIcon(pinned ? "pin" : "unpin");
 syncAudienceMonitorOffset();
});
function audienceMonitorBar() {
 if (C.demo || !["admin","operator"].includes(role)) return "";
 const pinned = audienceMonitorPinned();
 const label = gameBarPinLabel(pinned);
 return `<section class="card noprint arena-audience-monitor ${pinned?"is-pinned":""}" data-custom-area="audience-monitor" aria-label="Acompanhamento do painel público">
  <div class="toolbar"><a class="arena-audience-link" href="./index.html" target="_blank" rel="noopener">
   <strong>Audiência do painel público ↗</strong>
   <span class="muted" data-public-audience>${publicAudienceText()}</span>
  </a>${gameBarSettingsButton("audience-monitor")}<button type="button" class="arena-game-bar-pin" data-audience-pin aria-pressed="${pinned}" aria-label="${label}" title="${label}">${arenaIcon(pinned ? "pin" : "unpin")}</button></div>
 </section>`;
}
function publicAudienceBadge() {
 const count = publicAudienceStats?.now;
 const number = count == null ? "—" : new Intl.NumberFormat("pt-BR").format(count);
 const label = count == null ? "Audiência ao vivo indisponível" : `${number} acompanhando nesta janela de 5 minutos`;
 return `<span role="img" aria-label="${esc(label)}" title="${esc(label)}">${passwordEye(false)}<strong aria-hidden="true">${number}</strong></span>`;
}
function publicAudienceText() {
 if (!publicAudienceStats) {
  const error = publicAudienceReadError || publicAudienceWriteError;
  if (error === "auth/operation-not-allowed") return "Audiência indisponível · acesso anônimo desabilitado (auth/operation-not-allowed).";
  if (error === "permission-denied" || error === "firestore/permission-denied")
   return `Audiência indisponível · acesso ao contador recusado (${publicAudienceReadError ? "leitura" : "registro"}, ${esc(error)}).`;
  if (error) return `Audiência indisponível · ${esc(error)}.`;
  return publicAudienceBusy ? "Consultando audiência…" : "Aguardando o primeiro registro de audiência.";
 }
 const fmt = new Intl.NumberFormat("pt-BR");
 return `<strong>${fmt.format(publicAudienceStats.now)}</strong> acompanhando nesta janela de 5 min · <strong>${fmt.format(publicAudienceStats.total)}</strong> visitantes desde a ativação do contador público`;
}
let audienceRequest = null;
async function pingAudience() {
 if (admin || C.demo || !cloud || document.hidden || Date.now() - lastAudiencePing < 60000) return;
 lastAudiencePing = Date.now();
 try {
  await cloud.recordAudiencePresence();
  publicAudienceWriteError = "";
 } catch (error) {
  publicAudienceWriteError = audienceErrorCode(error);
 }
 updatePublicAudienceLabels();
 void refreshPublicAudience();
}
function audienceView() {
 return '<section class="card"><h2>Audiência do painel público</h2><p>Contagem por perfil de navegador. Assistindo agora considera atividade nos últimos 5 minutos. As medições começam quando este recurso é publicado.</p><div class="toolbar"><button type="button" data-refresh-audience>Atualizar audiência</button></div><div data-audience-results aria-live="polite"><p>Carregando audiência…</p></div></section>';
}
async function refreshAudience() {
 if (!admin || C.demo || !["admin","operator"].includes(role) || section !== "audience" || !cloud || document.hidden) return;
 const session = user?.uid;
 if (!audienceRequest) audienceRequest = cloud.audienceCounts().finally(()=>{audienceRequest=null;});
 try {
  const {total,day,now} = await audienceRequest;
  const output = $("[data-audience-results]");
  if (!output || user?.uid !== session || !["admin","operator"].includes(role)) return;
  const fmt = new Intl.NumberFormat("pt-BR");
  output.innerHTML = `<div class="grid">${[[now,"Assistindo agora"],[day,"Visitantes nas últimas 24 horas"],[total,"Visitantes desde a ativação"]].map(([count,label])=>`<div class="card"><strong>${fmt.format(count)}</strong><div>${label}</div></div>`).join("")}</div><p class="muted">Atualizado às ${new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}.</p>`;
 } catch {
  const output = $("[data-audience-results]");
  if(output && user?.uid === session) output.textContent = "Não foi possível consultar a audiência agora.";
 }
}
document.addEventListener("click",event=>{if(event.target.closest("[data-refresh-audience]"))void refreshAudience();});
document.addEventListener("visibilitychange",()=>{void pingAudience();void refreshAudience();void refreshPublicAudience();});
setInterval(()=>{void pingAudience();void refreshAudience();void refreshPublicAudience();},60000);
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
let testRawState = null;
let systemCheckReport=null,systemCheckBusy=false,systemCheckAbort=null;
let arenaDrawerOpen=false,arenaOpenGroups=new Map(),arenaInertNodes=[];
let arenaRailCollapsed=false;
try { arenaRailCollapsed=localStorage.getItem("arena-barra-fechada-pela-seta-v1")==="1"; } catch {}

const previousMatchEvents = new Map();
const matchNotices = new Map();

function updateMatchNotices() {
  const activeIds = new Set();
  for (const match of state.matches) {
    activeIds.add(match.id);
    const events = (admin && Array.isArray(match.events) ? match.events : match.publicEvents) || [];
    const previous = previousMatchEvents.get(match.id);
    previousMatchEvents.set(match.id, new Set(events.map(event => event.id)));
    if (!previous || match.status !== "Ao vivo") {
      matchNotices.delete(match.id);
      continue;
    }
    const event = [...events].reverse().find(item => item.id && !previous.has(item.id) &&
      !item.correctionOf && (item.type === "cartão amarelo" || item.type === "cartão vermelho" ||
        (item.type === "ponto" && item.value > 0 && ["Futebol", "Futsal"].includes(match.sport))));
    if (!event) continue;
    const [label, kind] = event.type === "ponto" ? ["Gol!", "goal"] :
      event.type === "cartão amarelo" ? ["Cartão amarelo", "yellow"] : ["Cartão vermelho", "red"];
    const notice = { label, kind, side: event.side, started: Date.now() };
    matchNotices.set(match.id, notice);
    setTimeout(() => {
      if (matchNotices.get(match.id) !== notice) return;
      matchNotices.delete(match.id);
      const card = document.getElementById(`match-card-${match.id}`);
      card?.querySelector(".arena-match-notice")?.remove();
      card?.querySelector(".arena-score-goal")?.classList.remove("arena-score-goal");
    }, 2600);
  }
  for (const id of previousMatchEvents.keys()) {
    if (activeIds.has(id)) continue;
    previousMatchEvents.delete(id);
    matchNotices.delete(id);
  }
}

let state = D.fresh(),
  section = admin && !C.demo && new URLSearchParams(location.search).get("inicio") === "sumulas" ? "matchSheets"
    : admin && trainingMode && new URLSearchParams(location.search).get("inicio") === "operacao" ? "operation" : "overview",
  selected = "",
  user = null,
  role = "",
  operatorPermissions = [],
  operatorEditions = [],
  operatorChampionships = [],
  pendingImport = null,
  busy = false,
  cloud = null,
  unsubscribe = null;
let accessStatus = "loading",
  authMode = new URLSearchParams(location.search).get("acesso") === "cadastro" ? "register" : "login",
  accessBusy = false,
  managedUserId = "";
const key = trainingMode ? "arena-treinamento-isolado-v1" : "arena-demo-v1",
  app = $("#app");
let documentFilters = {championship:"",sport:"",status:"",query:"",from:"",to:""};
let reportFilter = "",
  publicFilter = "", publicMatchQuery = "";
const publicEdition = admin ? "" : new URLSearchParams(location.search).get("campeonato") || "";

function publicEditionState(data) {
  if (!publicEdition) return data;
  return {...data, matches:data.matches.filter((m) =>
    m.championshipId && m.competition === publicEdition && !m.publicHidden)};
}

// 2.1 — FILTROS DA CENTRAL. Apenas consulta: não altera cadastros nem permissões.
// Para mudar a visualização inicial de partidas, altere group: "active" abaixo.
const listDefaults = {
  teams: { query: "", category: "", sport:"",status:"active", order:"" },
  players: { query: "", team: "", category:"", sport:"", className:"", position: "", reserve: "", order:"", teamStatus:"active" },
  matches: { query: "", sport: "", group: "active", status: "", championshipId: "", edition: "", team: "", order:"" },
};
const listFilters = Object.fromEntries(Object.entries(listDefaults).map(([k, v]) => [k, { ...v }]));
const finalStatuses = ["Encerrada", "Homologada", "Cancelada"];
const matchStatuses = ["Agendada", "Adiada", "Ao vivo", "Pausada", "Suspensa", ...finalStatuses];
const lineupLabel = reserve => reserve === true ? "Reserva / banco" : reserve === false ? "Titular" : "A definir";
const lineupKey = reserve => reserve == null ? "pending" : String(reserve);
const lineupValue = value => value === "" ? null : value === "true";
function lineupField(label, reserve) {
  const current = reserve == null ? "" : String(reserve);
  const choices = [["", "A definir"], ["false", "Titular"], ["true", "Reserva / banco"]];
  return `<label>${label}<select name="reserve">${choices.map(([value,text]) => `<option value="${value}"${value === current ? " selected" : ""}>${text}</option>`).join("")}</select></label>`;
}
const searchText = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
const matchesSearch = (query, fields) => {
  if (!query) return true;
  const text = searchText(fields.flat(Infinity).join(" "));
  return query.split(/\s+/).every(word => text.includes(word));
};
function teamSearchFields(t) {
  return t ? [t.name,t.short,t.coach,t.manager,t.school,t.className,t.category,teamSports(t)] : [];
}
function matchSearchFields(m) {
  const edition=(state.championships||[]).find(row=>row.id===m.championshipId);
  return [m.id,m.competition,m.sport,m.status,m.stage,m.place,m.referees,m.coaches,
    m.date,m.date ? format(m.date) : "",phaseLabel(m),edition?.name,edition?.season,edition?.category,
    teamSearchFields(team(m.home)),teamSearchFields(team(m.away)),
    (m.roster||[]).map(p=>[p.name,p.number,p.position,p.className])];
}
const alphabetical = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR", { numeric: true });
function playerListTeams(status) {
  const scheduled = new Set(state.matches.filter(match => !match.testData && ["Agendada","Ao vivo","Pausada","Suspensa"].includes(match.status))
    .flatMap(match => [match.home,match.away]));
  return state.teams.filter(team => {
    if (team.testData) return false;
    if (status === "archived") return team.archived === true;
    if (status === "scheduled") return !team.archived && scheduled.has(team.id);
    return status === "" || !team.archived;
  });
}
function listSource(kind) {
  if (kind !== "players") return state[kind];
  const ids = new Set(playerListTeams(listFilters.players.teamStatus).map(team => team.id));
  return state.players.filter(player => !player.testData && ids.has(player.team));
}
function filteredRecords(kind) {
  const f = listFilters[kind], q = searchText(f.query);
  return listSource(kind).filter((r) => {
    if (kind === "teams") return (!f.sport||teamSports(r).includes(f.sport))&&(!f.status||(f.status==="archived"?r.archived===true:r.archived!==true))&&matchesSearch(q,teamSearchFields(r)) && (!f.category || (r.category || "") === f.category);
    if (kind === "players") {
      const registeredTeam=team(r.team);
      return matchesSearch(q,[r.name,r.number,r.position,r.className,lineupLabel(r.reserve),teamSearchFields(registeredTeam)]) &&
        (!f.category || registeredTeam.category===f.category) &&
        (!f.sport || teamSports(registeredTeam).includes(f.sport)) &&
        (!f.className || reportRosterClass(r)===f.className) && (!f.team || r.team === f.team) && (!f.position || (r.position || "") === f.position) && (!f.reserve || lineupKey(r.reserve) === f.reserve);
    }
    return (!f.edition || (r.championshipId && r.competition === f.edition)) && (!f.team || [r.home,r.away].includes(f.team)) && matchesSearch(q,matchSearchFields(r)) && (!f.championshipId || (f.championshipId === "__unlinked" ? !r.championshipId : r.championshipId === f.championshipId)) && (!f.sport || r.sport === f.sport) && (!f.status || r.status === f.status) && (f.group === "all" || (f.group === "finished" ? finalStatuses.includes(r.status) : !finalStatuses.includes(r.status)));
  }).sort(f.order ? (a,b) => {
    const order = f.order === "za" ? -1 : 1;
    if (kind === "matches") return order * alphabetical({name:name(a.home)}, {name:name(b.home)});
    return order * alphabetical(a,b);
  } : kind === "matches" ? (a, b) => {
    // Ao vivo primeiro; próximas em ordem de data, finalizadas mais recentes primeiro.
    if (f.group !== "finished") {
      const priority = (m) => m.status === "Ao vivo" ? 0 : m.status === "Pausada" ? 1 : 2;
      if (priority(a) !== priority(b)) return priority(a) - priority(b);
    }
    const date = (m) => Number(new Date(m.date)) || 0;
    return f.group === "finished" ? date(b) - date(a) : date(a) - date(b);
  } : alphabetical);
}
function filterSelect(kind, key, label, values, allLabel) {
  const f = listFilters[kind];
  const entries = values.map((v) => Array.isArray(v) ? v : [v, v]);
  // Preserva o filtro se um cadastro for alterado enquanto a lista está aberta.
  if (f[key] && !entries.some(([v]) => v === f[key])) entries.push([f[key], f[key]]);
  return `<label>${label}<select data-list-filter="${kind}" data-filter-key="${key}">${[["", allLabel], ...entries].map(([v, title]) => `<option value="${esc(v)}" ${f[key] === v ? "selected" : ""}>${esc(title)}</option>`).join("")}</select></label>`;
}
const teamWidthKey = () => "arena-team-cards-wide-v1:" + JSON.stringify([user?.uid || "local",role,!!C.demo]);
let teamWidthLayout;
function teamCardsWide() {
 const key = teamWidthKey();
 if (teamWidthLayout?.key === key) return teamWidthLayout.wide;
 try { return localStorage.getItem(key) === "1"; } catch { return false; }
}
document.addEventListener("click",event=>{
 const button = event.target.closest("[data-team-card-width]");
 const results = button?.closest(".list-filters")?.querySelector("#list-results-teams");
 if (!results || !canManageRosters()) return;
 const wide = results.classList.toggle("arena-team-results-wide");
 button.setAttribute("aria-pressed",String(wide));
 const key = teamWidthKey();
 teamWidthLayout = {key,wide};
 try { localStorage.setItem(key,wide ? "1" : "0"); } catch {}
});
function listPanel(kind) {
  const unique = (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const f = listFilters[kind];
  const titles = { teams: "Equipes cadastradas", players: "Jogadores cadastrados", matches: role === "admin" ? "Partidas cadastradas" : canViewAllGames() ? "Jogos disponíveis" : "Partidas atribuídas" };
  let controls = `<label class="list-search">${kind === "matches" ? "Buscar equipe, campeonato, local ou arbitragem" : kind === "players" ? "Buscar nome, camisa, turma, sigla, modalidade ou técnico" : "Buscar equipe, sigla, técnico, escola, turma ou responsável"}<input type="search" data-list-filter="${kind}" data-filter-key="query" value="${esc(f.query)}" placeholder="Digite para buscar…" autocomplete="off"></label>`;
  if (kind === "teams") controls += filterSelect(kind, "category", "Categoria", unique(state.teams, "category"), "Todas as categorias")+filterSelect(kind,"sport","Modalidade",D.SPORTS,"Todas as modalidades")+filterSelect(kind,"status","Situação da equipe",[["active","Ativas"],["archived","Arquivadas"]],"Todas as equipes");
  if (kind === "players") {
    const teamStates = [["active","Ativas"],["scheduled","Com jogo marcado ou em andamento"],["archived","Arquivadas"]];
    const teams=playerListTeams(f.teamStatus);
    controls += filterSelect(kind,"category","Categoria",unique(teams,"category"),"Todas as categorias") +
      filterSelect(kind,"sport","Modalidade",D.SPORTS,"Todas as modalidades") +
      filterSelect(kind,"className","Turma",unique(listSource(kind).map(p=>({className:reportRosterClass(p)})),"className"),"Todas as turmas") +
      filterSelect(kind,"teamStatus","Situação da equipe",teamStates,"Todas as não reservadas") +
      filterSelect(kind,"team","Equipe",playerListTeams(f.teamStatus).sort(alphabetical).map(team => [team.id,team.name]),"Todas da seleção") +
      filterSelect(kind,"position","Posição",unique(listSource(kind),"position"),"Todas as posições") +
      filterSelect(kind,"reserve","Escalação",[["pending","A definir"],["false","Titular"],["true","Reserva / banco"]],"Todos");
  }
  if (kind === "matches") controls += filterSelect(kind, "sport", "Modalidade", D.SPORTS, "Todas as modalidades") + filterSelect(kind, "status", "Situação específica", matchStatuses, "Todas as situações") + filterSelect(kind, "championshipId", "Campeonato / temporada", championshipFilterOptions(), "Todos os campeonatos");
  controls += filterSelect(kind, "order", "Ordenar", [["az","Nome A–Z"],["za","Nome Z–A"]], kind === "matches" ? "Ordem por horário" : "Nome A–Z (padrão)");
  const groups = kind === "matches" ? `<div class="list-groups" aria-label="Visualização das partidas">${[["active", "Em andamento e próximas"], ["finished", "Finalizadas"], ["all", "Todas"]].map(([v, title]) => `<button type="button" data-list-group="${v}" aria-pressed="${f.group === v}" class="${f.group === v ? "primary" : ""}">${title}</button>`).join("")}</div>` : "";
  const actions=kind==="teams"?`<button type="button" class="primary arena-icon-action" data-new-team-form>${arenaIcon("add")} Nova equipe</button><button type="button" class="arena-icon-action" data-section="imports">${arenaIcon("upload")} Importar equipes</button>${role==="admin"&&!C.demo?'<button type="button" data-sync-public-team-sports>Atualizar modalidades no painel público</button>':""}<button type="button" data-team-card-width aria-controls="list-results-teams" aria-pressed="${teamCardsWide()}">Largura inteira dos cartões</button>`:kind==="players"?`<button type="button" class="primary arena-icon-action" data-player-form="open">${arenaIcon("add")} Cadastrar jogador</button><button type="button" data-section="imports" class="arena-icon-action">${arenaIcon("upload")} Importar jogadores</button>`:canCreateMatches()?'<button type="button" class="primary" data-section="createMatch">Cadastrar partida</button>':"";
  return `<section class="card list-filters" data-custom-area="list:${kind}" aria-label="Filtros de ${titles[kind]}"><div class="arena-list-heading"><h2>${titles[kind]}</h2>${gameBarSettingsButton("list:"+kind)}</div>${actions?`<div class="toolbar list-registration-actions">${actions}</div>`:""}${groups}${kind === "teams" ? participantDirectory() : ""}<div class="list-controls">${controls}<button type="button" data-list-reset="${kind}">Limpar filtros</button></div><p class="muted list-count" id="list-count-${kind}" role="status">${listCount(kind)}</p>${kind === "matches" ? '<small>Finalizadas inclui encerradas, homologadas e canceladas. Adiadas e suspensas continuam em andamento e próximas.</small>' : ""}<div id="list-results-${kind}" class="arena-record-results ${kind === "players" ? "tablewrap-list" : "grid"}${kind === "teams" && teamCardsWide() ? " arena-team-results-wide" : ""}">${listResults(kind)}</div></section>`;
}
function listCount(kind) {
  return `${filteredRecords(kind).length} de ${listSource(kind).length} ${ { teams: "equipes", players: "jogadores", matches: "partidas" }[kind]} nesta visualização`;
}
function listResults(kind) {
  const rows = filteredRecords(kind);
  if (!rows.length) return empty(state[kind].length ? "Nenhum resultado com estes filtros. Use Limpar filtros ou selecione Todas." : { teams: "Nenhuma equipe cadastrada.", players: "Nenhum jogador cadastrado.", matches: "Nenhum jogo disponível para esta conta." }[kind]);
  if (kind === "matches") {
    const groups = [
      ["Ao vivo", ["Ao vivo"]],
      ["Interrompidas", ["Pausada", "Suspensa"]],
      ["Programadas", ["Agendada", "Adiada"]],
      ["Finalizadas", finalStatuses]
    ];
    const conhecidos = groups.flatMap(([, statuses]) => statuses);
    groups.push(["Outras situações", rows.map(m => m.status).filter(status => !conhecidos.includes(status))]);
    return groups.map(([title, statuses]) => {
      const matches = rows.filter(m => statuses.includes(m.status));
      if (!matches.length) return "";
      return `<section style="grid-column:1/-1"><h3>${title} <small class="muted">(${matches.length})</small></h3><div class="grid">${matches.map(m => matchCard(m, true)).join("")}</div></section>`;
    }).join("");
  }
  if (kind === "teams") return rows.map(teamDirectoryCard).join("");
  return table(["Nome", "Equipe", "Sigla", "Turma", "Modalidades", "Categoria", "Número", "Posição", "Escalação", "Ação"], rows.map((p) => tr([p.name, name(p.team), team(p.team).short, reportRosterClass(p), teamSports(team(p.team)).join(", "), team(p.team).category, p.number, p.position, lineupLabel(p.reserve)]).replace("</tr>", `<td><button data-edit-player="${esc(p.id)}">Editar</button></td></tr>`)));
}
function updateList(kind) {
  const results = document.getElementById(`list-results-${kind}`);
  if (results) results.innerHTML = listResults(kind);
  const count = document.getElementById(`list-count-${kind}`);
  if (count) count.textContent = listCount(kind);
}
function handleListFilter(e) {
  const el = e.target, kind = el.dataset?.listFilter, key = el.dataset?.filterKey;
  if (!listFilters[kind] || !Object.hasOwn(listFilters[kind], key)) return;
  listFilters[kind][key] = el.value;
  if (kind === "players" && key === "teamStatus") {
    listFilters.players.team = "";
    listFilters.players.position = "";
    render();
    document.querySelector('[data-list-filter="players"][data-filter-key="teamStatus"]')?.focus();
    return;
  }
  if (kind === "matches" && key === "edition") {
    listFilters.matches.team = "";
    listFilters.matches.championshipId = "";
    render();
    document.querySelector('[data-list-filter="matches"][data-filter-key="edition"]')?.focus();
    return;
  }
  // Uma situação específica também abre o grupo correspondente automaticamente.
  if (kind === "matches" && key === "status" && el.value) {
    listFilters.matches.group = finalStatuses.includes(el.value) ? "finished" : "active";
    document.querySelectorAll("[data-list-group]").forEach((b) => {
      const active = b.dataset.listGroup === listFilters.matches.group;
      b.classList.toggle("primary", active); b.setAttribute("aria-pressed", String(active));
    });
  }
  updateList(kind);
}
document.addEventListener("input", (e) => { if (e.target.matches('[data-list-filter][type="search"]')) handleListFilter(e); });
document.addEventListener("change", (e) => { if (e.target.matches('select[data-list-filter]')) handleListFilter(e); });


// 2.2 — CAMPEONATOS E TEMPORADAS. O cadastro pode ser delegado pelo administrador.
// Cada edição tem seu próprio ID. Não são migrados nem apagados jogos antigos.
let personalSync;
let playerFormOpen = false, editedPlayerId = "";
let championshipFormOpen = false, editedChampionshipId = "", championshipDraft = null, championshipQuery = "", championshipStatus = "";
let championshipOrder = "az";
const championshipTitle = (c) => `${c.name} • ${c.season}`;
function championshipFilterOptions() {
  const choices = new Map((state.championships || []).map((c) => [c.id, championshipTitle(c) + (c.category ? " • " + c.category : "")]));
  // Operadores usam apenas os vínculos presentes nas partidas já autorizadas.
  for (const m of state.matches) if (m.championshipId && !choices.has(m.championshipId)) choices.set(m.championshipId, m.competition || "Campeonato vinculado");
  return [["__unlinked", "Sem vínculo de campeonato"], ...[...choices].sort((a,b) => a[1].localeCompare(b[1], "pt-BR"))];
}
function championshipSelectForCreate() {
  const rows = (state.championships || []).filter((c) => c.status !== "Encerrado").sort(alphabetical);
  return `<label>Campeonato / temporada<select name="championshipId"><option value="">Sem vínculo — partida avulsa</option>${rows.map((c) => `<option value="${esc(c.id)}">${esc(championshipTitle(c) + " • " + c.sport + (c.category ? " • " + c.category : ""))}</option>`).join("")}</select><small>Ao escolher, a modalidade e o nome da competição são preenchidos. Cadastre edições na aba Campeonatos.</small></label>`;
}
function syncChampionshipDraft() {
  const f = $("#match"); if (!f) return;
  const c = (state.championships || []).find((c) => c.id === f.elements.championshipId.value);
  if (c) { f.elements.sport.value = c.sport; f.elements.competition.value = championshipTitle(c); }
  f.elements.competition.readOnly = Boolean(c);
}
const phaseOptions=["Grupos","Oitavas de final","Quartas de final","Semifinal","Disputa de terceiro lugar","Final"];
let phaseEdition="",phaseMatch="",phaseAudit=[];
function canEditMatchPhases(editionId){
 return role==="admin" || (role==="operator" && operatorPermissions.includes("editMatchPhases") &&
   operatorChampionships.includes(editionId));
}
function operatorPhasePicker(){
 const editions=(state.championships||[]).filter(edition=>canEditMatchPhases(edition.id));
 if(!editions.length)return "";
 return `<section class="card"><h2>Grupos e chaves</h2><div class="toolbar">${editions.map(edition=>
  `<button type="button" data-phase-edition="${esc(edition.id)}">${esc([championshipTitle(edition),edition.sport,edition.category].filter(Boolean).join(" · "))}</button>`).join("")}</div></section>${phasesView()}`;
}

function matchPhase(match){
 const info=state.matchPhases?.find(item=>item.id===match.id);
 return info?.championshipId===match.championshipId && info?.phase ? info:null;
}
function phaseLabel(match){
 const info=matchPhase(match);
 return info?[info.phase,info.group,info.round].filter(Boolean).join(" · "):"";
}
function matchCompetitionLabel(match){
 return [match.competition||"Partida avulsa",phaseLabel(match)].filter(Boolean).join(" — ");
}
function phasesView(){
 const edition=(state.championships||[]).find(item=>item.id===phaseEdition);
 if(!edition||!canEditMatchPhases(edition.id))return "";
 const matches=state.matches.filter(match=>match.championshipId===edition.id&&match.testData!==true&&(role==="admin"||cloud?.canOperate(match.id)));
 const selectedMatch=matches.find(match=>match.id===phaseMatch)||matches[0];
 const info=selectedMatch?matchPhase(selectedMatch):null;
 const matchOptions=matches.map(match=>`<option value="${esc(match.id)}" ${match.id===selectedMatch?.id?"selected":""}>${esc(name(match.home)+" × "+name(match.away)+" · "+format(match.date))}</option>`).join("");
 const grouped=new Map();
 for(const match of matches){
  const phase=matchPhase(match);
  const key=phase?[phase.phase,phase.group].filter(Boolean).join(" · "):"Sem fase";
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(match);
 }
 const keys=[...grouped.keys()].sort((a,b)=>(phaseOptions.findIndex(phase=>a.startsWith(phase))+7)%7-(phaseOptions.findIndex(phase=>b.startsWith(phase))+7)%7||a.localeCompare(b,"pt-BR"));
 const history=phaseAudit.filter(row=>row.championshipId===edition.id);
 return `<section class="card" id="arena-fases"><h2>Grupos e chaves</h2><p>${esc(championshipTitle(edition))} · ${esc(edition.sport)} · ${esc(edition.category||"Sem categoria")}</p>
 ${selectedMatch?`<form id="arena-phase-form"><div class="formgrid">
 <label>Partida<select name="matchId" data-phase-match>${matchOptions}</select></label>
 <label>Fase<select name="phase"><option value="">Sem fase</option>${phaseOptions.map(value=>`<option ${info?.phase===value?"selected":""}>${esc(value)}</option>`).join("")}</select></label>
 ${field("Grupo ou chave","group","text",`maxlength="40" placeholder="Ex.: Grupo A ou Chave 2" value="${esc(info?.group||"")}"`)}
 ${field("Rodada ou confronto","round","text",`maxlength="40" placeholder="Ex.: Rodada 1 ou Jogo 2" value="${esc(info?.round||"")}"`)}
 </div><button class="primary" ${C.demo?"disabled":""}>Salvar fase da partida</button></form>
 <h3>Partidas por fase</h3>${keys.map(key=>`<section><h4>${esc(key)}</h4><ul>${grouped.get(key).map(match=>`<li>${esc(name(match.home)+" × "+name(match.away))} · ${esc(matchPhase(match)?.round||match.status)} · ${esc(gameResult(match).join(" × "))}</li>`).join("")}</ul></section>`).join("")}
 <button type="button" data-phase-audit="${esc(selectedMatch.id)}" ${C.demo?"disabled":""}>Consultar histórico de alterações</button>
 ${history.length?`<ul>${history.map(row=>`<li>${esc(format(row.updatedAt?.toDate?.()||row.updatedAt))} · ${esc(row.actor)} · ${esc([row.phase,row.group,row.round].filter(Boolean).join(" · ")||"Sem fase")}</li>`).join("")}</ul>`:""}`:"<p>Vincule uma partida a esta edição para organizar as fases.</p>"}</section>`;
}
document.addEventListener("click",async event=>{
 const open=event.target.closest("[data-phase-edition]");
 const audit=event.target.closest("[data-phase-audit]");
 if(!admin||C.demo)return;
 if(open&&canEditMatchPhases(open.dataset.phaseEdition)){
  phaseEdition=open.dataset.phaseEdition;phaseMatch="";phaseAudit=[];render();
  requestAnimationFrame(()=>document.getElementById("arena-fases")?.scrollIntoView({block:"start"}));
 }else if(audit&&canEditMatchPhases(phaseEdition)){
  const id=audit.dataset.phaseAudit;
  try {
   const rows=await cloud.loadMatchPhaseHistory(id);
   const current=document.querySelector("#arena-phase-form [name=matchId]");
   if(current?.value!==id)return;
   phaseAudit=rows;refresh();
   if(!rows.length)toast("Nenhuma alteração de fase registrada.");
  }catch(error){toast(error.message,true);}
 }
});
document.addEventListener("change",event=>{
 if(!event.target.matches("[data-phase-match]"))return;
 phaseMatch=event.target.value;phaseAudit=[];render();
});
function championshipsView() {
  const c = (state.championships || []).find((c) => c.id === editedChampionshipId);
  const draft = championshipDraft && championshipDraft.id === (c?.id || "") ? championshipDraft : c;
  const value = (key) => esc(draft?.[key] || "");
  const canChangeSport = c && canChangeChampionshipSport();
  if (championshipFormOpen || c) return `<div class="card"><h2>${c ? "Editar campeonato / temporada" : "Cadastrar campeonato / temporada"}</h2><p class="muted">Cadastre a primeira modalidade e categoria. Depois, use Adicionar modalidade ou categoria no cartão da edição.</p><form id="championship"><input type="hidden" name="recordId" value="${value("id")}"><div class="formgrid">${field("Nome do campeonato", "name", "text", `required maxlength="100" value="${value("name")}"`)}${field("Edição / temporada", "season", "text", `required maxlength="40" placeholder="Ex.: 2026 ou 2º semestre de 2026" value="${value("season")}"`)}<label>Modalidade<select name="sport" required>${D.SPORTS.map((sport) => `<option ${draft?.sport === sport ? "selected" : ""} ${c && !canChangeSport && c.sport !== sport ? "disabled" : ""}>${esc(sport)}</option>`).join("")}</select>${canChangeSport ? "<small>A alteração vale para os próximos jogos.</small>" : ""}</label> ${canChangeSport ? field("Motivo da mudança de modalidade","sportChangeReason","text",`maxlength="300" value="${value("sportChangeReason")}" placeholder="Ex.: modalidade cadastrada incorretamente"`) : ""}${field("Categoria", "category", "text", `maxlength="150" placeholder="Ex.: Livre, Sub-17, Feminino" value="${value("category")}"`)}<label>Situação<select name="status">${["Planejado","Em andamento","Encerrado"].map((status) => `<option ${draft?.status === status ? "selected" : ""}>${status}</option>`).join("")}</select></label></div><button class="primary">${c ? "Salvar alterações" : "Cadastrar campeonato"}</button> <button type="button" data-back-championships>${arenaIcon("collapse")} Voltar aos campeonatos</button></form><p class="muted">Encerrar o campeonato impede criar novas partidas vinculadas; não encerra partidas automaticamente. Alterações do nome ou da edição não reescrevem súmulas existentes.</p>${c ? championshipMatchSportForm(c) : ""}</div>`;
  return `<section class="card list-filters" data-custom-area="list:championships"><div class="arena-list-heading"><h2>Campeonatos cadastrados</h2>${gameBarSettingsButton("list:championships")}</div><div class="toolbar"><button type="button" class="primary arena-icon-action" data-new-championship>${arenaIcon("add")} Cadastrar campeonato</button></div><div class="list-controls"><label class="list-search">Buscar campeonato, edição, modalidade ou categoria<input type="search" data-championship-filter="query" value="${esc(championshipQuery)}" placeholder="Digite para buscar…"></label><label>Situação<select data-championship-filter="status"><option value="">Todas as situações</option>${["Planejado","Em andamento","Encerrado"].map((status) => `<option ${championshipStatus === status ? "selected" : ""}>${status}</option>`).join("")}</select></label><label>Ordenar<select data-championship-filter="order"><option value="az" ${championshipOrder==="az"?"selected":""}>A–Z</option><option value="za" ${championshipOrder==="za"?"selected":""}>Z–A</option></select></label><button type="button" data-clear-championship-filters>Limpar filtros</button></div><p id="championship-count" class="muted" role="status">${championshipCount()}</p><div class="grid arena-record-results" id="championship-results">${championshipCards()}</div></section>${phasesView()}`;
}
function visibleChampionships() {
  const q = searchText(championshipQuery);
  return (state.championships || []).filter((c) => (!championshipStatus || c.status === championshipStatus) && matchesSearch(q,[c.name,c.season,c.sport,c.category,c.status])).sort((a,b) => (championshipOrder === "za" ? -1 : 1) * alphabetical(a,b));
}
function championshipCount() { return `${visibleChampionships().length} de ${(state.championships || []).length} combinações de modalidade e categoria nesta visualização`; }
function championshipCards() {
  const editions = new Map();
  for (const championship of visibleChampionships()) {
    const key = JSON.stringify([championship.name, championship.season].map(
      (part) => part.trim().toLocaleLowerCase("pt-BR")
    ));
    if (!editions.has(key)) editions.set(key, []);
    editions.get(key).push(championship);
  }

  return [...editions.values()].map((entries) => {
    const edition = entries[0];
    const categories = entries.map((c) => {
      const games = state.matches.filter((m) => m.championshipId === c.id);
      const finished = games.filter((m) => finalStatuses.includes(m.status)).length;
      return `<section class="card"><h4>${esc(c.sport)} · ${esc(c.category || "Sem categoria")}</h4>
        <p class="muted">${esc(c.status)} · ${games.length} partidas · ${finished} finalizadas</p>
        <div class="toolbar">
          <button type="button" data-edit-championship="${esc(c.id)}">Editar</button>
          <button type="button" data-championship-games="${esc(c.id)}">Ver partidas</button>
          ${role==="admin"?`<button type="button" data-phase-edition="${esc(c.id)}">Grupos e chaves</button>`:""}
          <button type="button" data-registration-sheet="${esc(c.id)}">Ver ficha de inscrição</button>
          ${recordTrashButton("championships", c.id)}
        </div>
      </section>`;
    }).join("");

    return `<article class="card championship-card">
      <h3>${esc(edition.name)}</h3>
      <p>${esc(edition.season)}</p>
      ${C.demo ? "" : shareEditionControls(championshipTitle(edition))}
      <div class="grid">${categories}</div>
      <button type="button" data-add-championship-category="${esc(edition.id)}">Adicionar modalidade ou categoria</button>
    </article>`;
  }).join("") || empty((state.championships || []).length
    ? "Nenhum campeonato corresponde aos filtros."
    : "Cadastre seu primeiro campeonato acima.");
}
function shareEditionControls(edition = "") {
  const url = new URL("./index.html", location.href);
  if (edition) url.searchParams.set("campeonato", edition);
  return `<details class="arena-share-action"><summary class="arena-icon-action">${arenaIcon("shareAction")}<span>Compartilhar</span></summary>
    <div class="toolbar">
      <a href="${esc(url.href)}" target="_blank" rel="noopener">Abrir página pública</a>
      <button type="button" data-share-copy="${esc(url.href)}">Copiar link</button>
      <button type="button" data-share-qr="${esc(url.href)}">Baixar QR Code</button>
      ${state.settings.logo ? `<button type="button" data-share-qr="${esc(url.href)}" data-qr-logo>Baixar QR Code com logo</button>` : ""}
    </div>
  </details>`;
}

const registrationStyleKey = "arena-ficha-identidade-v1";
const registrationFonts = {
  "Sem serifa": "system-ui, sans-serif",
  "Com serifa": "Georgia, serif",
  "Monoespaçada": "monospace"
};
const registrationLogoGroups = ["Organizadores", "Patrocinadores", "Colaboradores"];

function registrationStyle() {
  try {
    return JSON.parse(localStorage.getItem(registrationStyleKey)) || {};
  } catch {
    return {};
  }
}

// A logo draft belongs to the published images that were visible when it was saved.
function publishedLogoVersion(branding) {
  if (!branding) return null;
  const images = [branding.schoolLogo || "", ...registrationLogoGroups.map((_, index) => branding.groups?.[index] || [])];
  const text = JSON.stringify(images);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  return text.length + ":" + (hash >>> 0);
}
function registrationStyleWithCurrentLogos() {
  const local = registrationStyle();
  const published = state.partners;
  if (!published || local.logoBaseVersion === publishedLogoVersion(published)) return local;
  const schoolLogo = safePartnerLogo(published.schoolLogo) ? published.schoolLogo : "";
  const logos = registrationLogoGroups.map((_, index) => {
    const group = published.groups?.[index];
    return Array.isArray(group) ? group.filter(safePartnerLogo).slice(0, 6) : [];
  });
  return { ...local, schoolLogo, logos };
}
function registrationLogoPreview(urls, group) {
  return urls.map((url,index) => `<div class="registration-logo-item"><img src="${esc(url)}" alt="${group === "school" ? "Logo da escola" : registrationLogoGroups[Number(group)]}">
    <button type="button" data-registration-logo-remove="${group}" data-logo-index="${index}">Remover imagem</button></div>`).join("");
}
function schoolLogoForDocumentBranding() {
  const form=$("#registration-style");
  if (!form) return registrationStyleWithCurrentLogos().schoolLogo || "";
  return form.elements.schoolLogoURL.value.trim() || form.elements.schoolLogo.value;
}
const partnerSurfaces = {imageAuthorization:"Termo de uso de imagem",registration:"Ficha de inscrição",credentials:"Credenciais",certificates:"Certificados",matchSheets:"Súmulas (impressão e PDF)",reports:"Relatórios esportivos",auditReports:"Relatório geral de alterações",publicPanel:"Painel público"};
function safePartnerLogo(url) {
  return typeof url === "string" && ((url.length <= 1500 && /^https:\/\/[^\s]+$/i.test(url)) ||
    (url.length <= 40000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)));
}
function documentBrandingActive(surface){return window.ArenaDocuments?.active(state.partners,surface)||false;}
function documentBrandingMarkup(surface,position){return window.ArenaDocuments?.render(state.partners,surface,position,state.settings.logo||"",registrationStyleWithCurrentLogos().schoolLogo||"")||"";}
function partnerGroups(surface) {
  if(surface !== "preview") return [];
  const published=state.partners;
  // Sem publicação, a ficha conserva as imagens locais já utilizadas anteriormente.
  const groups=published ? ((surface === "preview" || published.surfaces?.includes(surface)) ? published.groups : []) :
    (surface === "registration" ? registrationStyleWithCurrentLogos().logos : []);
  return registrationLogoGroups.map((label,i)=>({label,logos:(Array.isArray(groups?.[i]) ? groups[i] : []).filter(safePartnerLogo).slice(0,6)})).filter(g=>g.logos.length);
}
function partnerMarkup(surface) {
  if(documentBrandingActive(surface))return documentBrandingMarkup(surface,"footer")+documentBrandingMarkup(surface,"background");
  const groups=partnerGroups(surface);
  return groups.length ? `<aside class="arena-partners" aria-label="Organização e apoio">${groups.map(g=>`<section><strong>${esc(g.label)}</strong><div>${g.logos.map(url=>`<img src="${esc(url)}" alt="${esc(g.label)}" referrerpolicy="no-referrer">`).join("")}</div></section>`).join("")}</aside>` : "";
}
const partnerPrintCSS = `.arena-partners{margin-top:16px;padding-top:10px;border-top:1px solid #bac5cc;display:flex;flex-wrap:wrap;gap:12px;font:10px Arial,sans-serif;text-align:left}.arena-partners section{break-inside:avoid;max-width:100%}.arena-partners strong{display:block;margin-bottom:5px}.arena-partners section>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.arena-partners img{display:block;width:58px;height:38px;object-fit:contain;background:#fff;border-radius:4px;padding:3px}.badge .arena-partners img{width:44px;height:30px}.frame .arena-partners{width:100%;margin-top:5mm;gap:8px}.frame .arena-partners img{width:40px;height:26px}.frame:has(.arena-partners) .bottom{margin-top:6mm}.frame:has(.arena-partners) .title{margin-bottom:4mm}.frame:has(.arena-partners) .recipient{margin:3mm 0;padding-bottom:2mm}.frame:has(.arena-partners) .mark{margin:1mm 0}`+(window.ArenaDocuments?.css||"");
// Keep the saved-logo display styled even on installations with older CSS.
const savedPartnerLogoStyles = document.createElement("style");
savedPartnerLogoStyles.textContent = `
  .arena-partners { display:flex; flex-wrap:wrap; justify-content:flex-start; align-items:flex-start; gap:20px; }
  .arena-partners > section { text-align:left; max-width:100%; }
  .arena-partners > section > div { display:flex; flex-wrap:wrap; justify-content:flex-start; gap:8px; }
  .arena-partners img { display:block; width:80px; height:56px; object-fit:contain; }
`;
document.head.append(savedPartnerLogoStyles);

function partnerPublicationForm() {
  const published=state.partners;
  if(window.ArenaDocuments)return `<section class="card"><h2>Logotipos e marcas d’água por documento</h2><p>Salve os arquivos e logos na área Identidade da ficha acima. Aqui, escolha os documentos e a posição de cada grupo. O logo do sistema vem de Aparência; o da escola vem das preferências da ficha.</p><p>As escolhas são compartilhadas com a organização. Os logos, a marca d’água e suas configurações ficam públicos; o conteúdo de relatórios privados não é publicado. PDF e impressão usam esta identidade; JSON e Excel mantêm seus dados estruturados.</p><form id="partner-publication">${window.ArenaDocuments.fields(published)}<p>Desmarcar um documento conserva sua identidade básica e desativa a personalização. Arquivos já emitidos não mudam.</p><button type="submit" class="primary">Salvar identidade dos documentos</button></form><div id="document-brand-preview" aria-live="polite"></div><h3>Logos de apoio salvos</h3>${partnerMarkup("preview")||"<p>Nenhum logo de apoio salvo.</p>"}</section>`;
  return `<section class="card"><h2>Organização e apoio nos materiais públicos</h2><p>Use os logos de organizadores, patrocinadores e colaboradores salvos na ficha acima. Esta publicação é compartilhada com todos os navegadores e vale para todos os eventos. O logo principal e o logo da escola permanecem separados.</p>
  <p>Marque onde os logos devem aparecer. Desmarcar um material remove os logos das próximas visualizações e emissões; arquivos já baixados ou impressos permanecem como estavam. Não inclui relatórios administrativos privados, JSON ou planilhas.</p>
  <form id="partner-publication"><fieldset><legend>Onde exibir</legend>${Object.entries(partnerSurfaces).map(([id,label])=>`<label class="partner-option"><input type="checkbox" name="surface" value="${id}" ${published?.surfaces?.includes(id)?"checked":""}> ${esc(label)}</label>`).join("")}</fieldset>
  <p class="muted">Primeiro salve as preferências da ficha acima. Depois publique para copiar esses logos e as opções marcadas. As imagens publicadas ficam acessíveis ao público.</p><button type="submit" class="primary">Publicar logos e locais de exibição</button></form><h3>Logos publicados atualmente</h3>${partnerMarkup("preview") || '<p>Nenhum logo de apoio publicado.</p>'}
  ${published ? `<p>${esc(published.surfaces.map(id=>partnerSurfaces[id]).filter(Boolean).join(" • ") || "Exibição desativada em todos os materiais.")}</p>` : ""}</section>`;
}
document.addEventListener("submit",async event=>{
  if(event.target.id!=="partner-publication")return;
  event.preventDefault();
  if(!admin || role!=="admin")return;
  const button=event.target.querySelector('button[type="submit"]');
  if(button.disabled)return;
  try {
    if(registrationImageBusy)throw Error("Aguarde as imagens e salve as preferências da ficha antes de publicar.");
    const groups=registrationLogoGroups.map((_,i)=>registrationStyleWithCurrentLogos().logos?.[i] ?? state.partners?.groups?.[String(i)] ?? []);
    if(groups.some(g=>!Array.isArray(g)||g.length>6||g.some(url=>!safePartnerLogo(url))))throw Error("Confira os logos salvos na ficha: até seis imagens PNG, JPG, WebP ou HTTPS por grupo.");
    const schoolLogo=schoolLogoForDocumentBranding();
    if(schoolLogo&&!safePartnerLogo(schoolLogo))throw Error("Confira o arquivo ou a URL HTTPS do logo da escola.");
    const surfaces=new FormData(event.target).getAll("surface").filter(id=>Object.hasOwn(partnerSurfaces,id));
    button.disabled=true;
    const partners={groups:Object.fromEntries(groups.map((g,i)=>[String(i),g])),surfaces,...(window.ArenaDocuments?{schoolLogo,layouts:window.ArenaDocuments.fromForm(event.target)}:{})};
    if(C.demo){state.partners=partners;localStorage.setItem(key,JSON.stringify(state));render();}
    else await cloud.savePartners(partners);
    toast(C.demo?"Prévia salva apenas na demonstração.":"Logos e locais de exibição publicados.");
  }catch(error){
    const code=error?.code || "sem código";
    const account=!cloud?.mainUID || !user?.uid ? "não confirmada" : user.uid===cloud.mainUID ? "principal" : "diferente da principal";
    const detail=String(error?.message || "Sem detalhes retornados.").replace(/https?:\/\/\S+|[A-Za-z0-9+/_=-]{32,}/gi,"[omitido]").slice(0,240);
    toast(`Identidade dos documentos: ${code}. Conta no painel: ${account}. ${detail}`,true);
  }
  finally{button.disabled=false;}
});
document.addEventListener("click",async event=>{
  const button=event.target.closest("[data-brand-preview]");
  if(!button||role!=="admin"||!window.ArenaDocuments)return;
  const form=button.closest("form"), surface=button.dataset.brandPreview;
  const groups=Object.fromEntries(registrationLogoGroups.map((_,i)=>[String(i),registrationStyleWithCurrentLogos().logos?.[i]??state.partners?.groups?.[String(i)]??[]]));
  const branding={groups,surfaces:new FormData(form).getAll("surface"),schoolLogo:surface==="imageAuthorization"?schoolLogoForDocumentBranding():registrationStyleWithCurrentLogos().schoolLogo??state.partners?.schoolLogo??"",layouts:window.ArenaDocuments.fromForm(form)};
  const out=$("#document-brand-preview");
  const heading=document.createElement("h3");
  heading.textContent="Prévia • "+partnerSurfaces[surface];
  if(out.dataset.pdfPreview){URL.revokeObjectURL(out.dataset.pdfPreview);delete out.dataset.pdfPreview;}
  out.replaceChildren(heading);
  const message=document.createElement("p");
  message.textContent="A prévia usa as opções atuais do formulário. Salve para usá-las na emissão.";
  out.append(message);
  const preview=document.createElement("iframe");
  preview.title=heading.textContent;
  preview.style.cssText="width:100%;height:720px;border:1px solid #bac5cc;background:white";
  preview.setAttribute("sandbox","");
  out.append(preview);
  out.scrollIntoView({block:"start"});
  const championship=state.championships[0] || {name:"Campeonato de exemplo",season:"2026",sport:"Futebol",category:"Livre"};
  try {
    if(surface==="imageAuthorization"){
      preview.srcdoc=imageAuthorizationHTML({...branding,surfaces:[...new Set([...branding.surfaces,surface])]},true);
      const notes=[];
      if(!branding.surfaces.includes(surface))notes.push("Marque Aplicar identidade personalizada neste material para usar este layout no termo emitido.");
      if(!safePartnerLogo(branding.schoolLogo))notes.push("Adicione o logo da escola em Identidade da ficha para vê-lo no termo.");
      if(notes.length)message.textContent+=" "+notes.join(" ");
    }else if(surface==="registration"){
      preview.srcdoc=registrationSheetHTML(championship,20,branding,true);
    }else if(surface==="credentials"){
      preview.srcdoc=credentialHTML({name:"Nome de exemplo",function:"Organização",organization:"Organização do evento",validUntil:"",status:"ativa",id:"EXEMPLO"},championship,branding,true);
    }else if(surface==="certificates"){
      preview.srcdoc=certificateHTML({name:"Nome de exemplo",role:"Atleta",event:championship.name,sport:championship.sport},branding,true);
    }else if(surface==="matchSheets"){
      const { createReportPDF }=await import("./report-pdf.js?v=logos-esquerda-1");
      const match=documentMatches(false)[0];
      const games=match?[reportPDFData(match,branding)]:[{
        title:"Partida de exemplo",sport:"Futebol",home:"Equipe A",away:"Equipe B",score:"2 x 1",
        date:"Data do evento",place:"Local do evento",status:"Encerrada",stage:"Final",
        roster:[],events:[],badges:[],organizationLogo:state.settings.logo,
        documentBranding:window.ArenaDocuments.model(branding,surface,state.settings.logo||"",registrationStyleWithCurrentLogos().schoolLogo||"")
      }];
      const pdf=await createReportPDF(games);
      if(!preview.isConnected)return;
      const url=URL.createObjectURL(pdf.output("blob"));
      out.dataset.pdfPreview=url;
      const link=document.createElement("a");
      link.className="button";
      link.href=url;
      link.download="previa-sumula.pdf";
      link.textContent="Baixar prévia da súmula em PDF";
      message.textContent="Confira o PDF abaixo ou baixe o arquivo se o navegador não mostrar a prévia.";
      preview.before(link);
      // O visualizador nativo de PDF precisa de um iframe sem sandbox.
      // O endereço aponta apenas para o PDF gerado nesta página.
      preview.removeAttribute("sandbox");
      preview.src=url;
    }else{
      const previous=state;
      let content;
      try{
        state={...state,partners:branding};
        if(surface==="reports")content='<div id="reportOutput">'+sportsReportPreview()+'</div>';
        if(surface==="auditReports")content='<div id="generalAuditOutput">'+auditReportPreview(generalAuditLoaded?undefined:[{entity:"teams",target:"Exemplo",detail:{type:"Atualização"},before:{name:"Equipe A"},after:{name:"Equipe Azul"}}])+'</div>';
        if(surface==="publicPanel")content='<main id="app">'+publicPageHTML()+'</main>';
      }finally{state=previous;}
      preview.srcdoc=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="arena-extras.css"><style>${partnerPrintCSS}${surface==="publicPanel"?"":"body{background:#fff;color:#111;padding:12px}.card{background:white;color:#111}.audit-screen-only{display:none}.audit-print-only{display:block}"}</style><body>${content||""}</body></html>`;
    }
  }catch(error){if(preview.isConnected){preview.remove();message.textContent=error.message||"Não foi possível montar a prévia.";}}
});
function registrationStyleForm() {
  const local = registrationStyleWithCurrentLogos();
  const published = state.partners;
  const publishedSchool = published?.schoolLogo;
  const style = {
    ...local,
    schoolLogo: local.schoolLogo ?? (safePartnerLogo(publishedSchool) ? publishedSchool : ""),
    logos: registrationLogoGroups.map((_, index) => {
      const draft = local.logos?.[index];
      if (Array.isArray(draft)) return draft;
      const saved = published?.groups?.[index];
      return Array.isArray(saved) ? saved.filter(safePartnerLogo).slice(0, 6) : [];
    }),
  };
  return `<section class="card"><h2>Identidade da ficha de inscrição</h2>
    <p>O logo da escola aparece no cabeçalho da ficha, ao lado do logo principal da Arena.
    Organizadores, patrocinadores e colaboradores aparecem após a lista de participantes.
    A marca d’água fica ao fundo das páginas.</p>
    <p>Se os logos forem publicados em outro aparelho, esta tela carrega a nova versão. Para sincronizar uma remoção, salve as preferências e depois salve a identidade dos documentos. As preferências da ficha ficam salvas neste navegador.
    O logo principal do sistema é configurado acima e também é usado nos painéis, documentos e QR codes que o incluem.</p>
    <form id="registration-style"><div class="formgrid">
      ${field("Nome da escola", "school", "text", `maxlength="150" value="${esc(style.school || "")}"`)}
      <div><label>Logo da escola · arquivo do computador<input type="file" data-registration-logo-file="school" accept="image/png,image/jpeg,image/webp"></label>
        ${field("Ou URL HTTPS do logo da escola", "schoolLogoURL", "url", `maxlength="1500" value="${esc(style.schoolLogo?.startsWith("https://") ? style.schoolLogo : "")}"`)}
        <input type="hidden" name="schoolLogo" value="${esc(style.schoolLogo || "")}">
        <div data-registration-logo-preview="school" class="registration-logo-preview">${registrationLogoPreview(style.schoolLogo ? [style.schoolLogo] : [],"school")}</div></div>
      <label>Fonte<select name="font">${Object.keys(registrationFonts).map(font =>
        `<option ${style.font === font ? "selected" : ""}>${esc(font)}</option>`).join("")}</select></label>
      ${field("Tamanho do texto (pt)", "size", "number", `min="9" max="16" required value="${esc(style.size || 11)}"`)}
      ${field("Texto da marca d’água", "watermark", "text", `maxlength="60" value="${esc(style.watermark || "")}"`)}
      ${registrationLogoGroups.map((group,i) => {
        const logos = Array.isArray(style.logos?.[i]) ? style.logos[i] : [];
        return `<div><label>Logos de ${group.toLowerCase()} · arquivos do computador<input type="file" data-registration-logo-file="${i}" accept="image/png,image/jpeg,image/webp" multiple></label>
          <label>Ou links HTTPS · um por linha<textarea name="logos${i}" maxlength="9070">${esc(logos.filter(url=>url.startsWith("https://")).join("\n"))}</textarea></label>
          <input type="hidden" name="logoFiles${i}" value="${esc(JSON.stringify(logos.filter(url=>url.startsWith("data:image/"))))}">
          <div data-registration-logo-preview="${i}" class="registration-logo-preview">${registrationLogoPreview(logos,String(i))}</div></div>`;
      }).join("")}
    </div><p class="muted">PNG, JPG ou WebP, até 5 MB por arquivo. As imagens são reduzidas automaticamente. Até seis logos por grupo.</p>
    <button type="submit">Salvar preferências da ficha</button></form></section>`;
}
let registrationImageBusy = false;
function registrationGroupLogos(form,group) {
  const files = JSON.parse(form.elements["logoFiles"+group].value || "[]");
  return [...form.elements["logos"+group].value.split(/\r?\n/).map(url=>url.trim()).filter(Boolean),...files];
}
function setRegistrationGroup(form,group,urls) {
  form.elements["logos"+group].value = urls.filter(url=>url.startsWith("https://")).join("\n");
  form.elements["logoFiles"+group].value = JSON.stringify(urls.filter(url=>url.startsWith("data:image/")));
  form.querySelector(`[data-registration-logo-preview="${group}"]`).innerHTML = registrationLogoPreview(registrationGroupLogos(form,group),group);
}
document.addEventListener("change", async event => {
  const input = event.target;
  if (!input.hasAttribute("data-registration-logo-file")) return;
  let form = input.closest("#registration-style");
  if (!form || role !== "admin" || !input.files?.length) return;
  if (registrationImageBusy) {toast("Aguarde a preparação das imagens.",true);return;}
  registrationImageBusy = true;
  try {
    const group = input.dataset.registrationLogoFile;
    const files = [...input.files];
    if (group !== "school" && registrationGroupLogos(form,group).length+files.length > 6)
      throw Error("Use até seis logos por grupo. Remova uma imagem antes de adicionar outra.");
    const images = [];
    for (const file of files) images.push(await compactLogo(file));
    if (role !== "admin") return;
    form = document.getElementById("registration-style");
    if (!form) return;
    if (group !== "school" && registrationGroupLogos(form,group).length+images.length > 6)
      throw Error("O grupo já possui seis logos. Remova uma imagem para continuar.");
    if (group === "school") {
      form.elements.schoolLogo.value = images[0];
      form.elements.schoolLogoURL.value = "";
      form.querySelector('[data-registration-logo-preview="school"]').innerHTML = registrationLogoPreview([images[0]],"school");
    } else setRegistrationGroup(form,group,[...registrationGroupLogos(form,group),...images]);
    toast("Prévia preparada. Clique em Salvar preferências da ficha para guardar.");
  } catch (error) {toast(error.message,true);}
  finally {registrationImageBusy=false;input.value="";}
});
document.addEventListener("input", event => {
  const input = event.target, form = input.closest("#registration-style");
  if (!form) return;
  if (input.name === "schoolLogoURL") {
    form.elements.schoolLogo.value = input.value.trim();
    form.querySelector('[data-registration-logo-preview="school"]').innerHTML =
      registrationLogoPreview(input.value.trim() ? [input.value.trim()] : [],"school");
  }
  if (/^logos[0-2]$/.test(input.name)) {
    const group=input.name.slice(-1);
    form.querySelector(`[data-registration-logo-preview="${group}"]`).innerHTML = registrationLogoPreview(registrationGroupLogos(form,group),group);
  }
});
document.addEventListener("click", event => {
  const button = event.target.closest("[data-registration-logo-remove]");
  if (!button || registrationImageBusy || role !== "admin") return;
  const form = button.closest("#registration-style"),group=button.dataset.registrationLogoRemove;
  if (group === "school") {
    form.elements.schoolLogo.value="";
    form.elements.schoolLogoURL.value="";
    form.querySelector('[data-registration-logo-preview="school"]').innerHTML="";
  } else {
    const urls=registrationGroupLogos(form,group);
    urls.splice(Number(button.dataset.logoIndex),1);
    setRegistrationGroup(form,group,urls);
  }
});
document.addEventListener("submit", event => {
  const form=event.target;
  if (form.id !== "registration-style") return;
  event.preventDefault();
  if (!admin || role !== "admin") return;
  if (registrationImageBusy) {toast("Aguarde a preparação das imagens.",true);return;}
  try {
    const data=new FormData(form),get=key=>String(data.get(key)||"").trim();
    const schoolLogo=get("schoolLogo"),logos=registrationLogoGroups.map((_,i)=>registrationGroupLogos(form,String(i)));
    const validLogo=url=>(url.length<=1500 && /^https:\/\/[^\s]+$/i.test(url)) ||
      (url.length<=40000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url));
    if ((schoolLogo && !validLogo(schoolLogo)) || logos.some(group=>group.length>6 || group.some(url=>!validLogo(url))))
      throw Error("Use arquivos PNG, JPG ou WebP ou links HTTPS válidos, até seis logos por grupo.");
    localStorage.setItem(registrationStyleKey,JSON.stringify({
      school:get("school"),schoolLogo,font:get("font"),size:Number(get("size")),watermark:get("watermark"),logos,
      logoBaseVersion:publishedLogoVersion(state.partners)
    }));
    toast("Preferências da ficha salvas neste navegador.");
  } catch (error) {toast(error.message || "Não foi possível salvar as preferências.",true);}
});

// arena-autorizacao-imagem-v1
function imageAuthorizationHTML(branding=state.partners,preview=false) {
 const logo=state.settings.logo||"";
 const brand=position=>window.ArenaDocuments?.active(branding,"imageAuthorization")
  ? window.ArenaDocuments.render(branding,"imageAuthorization",position,logo,registrationStyleWithCurrentLogos().schoolLogo||"")
  : position==="header"&&safePartnerLogo(logo)?`<img class="arena-term-logo" alt="Logo da Arena" src="${esc(logo)}">`:"";
 return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
 <title>Autorização de uso de imagem</title><style>
 body{font:15px/1.5 system-ui,sans-serif;max-width:740px;margin:30px auto;padding:0 18px}
 label{display:block;margin-block:10px}input:not([type=radio]){width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #333;font:inherit}
 button{margin-top:16px}@media print{button{display:none}body{margin:0}}
 ${window.ArenaDocuments?.css||""} .arena-term-logo{display:block;max-height:65px;max-width:185px;object-fit:contain;margin-bottom:12px}</style>${brand("background")}${brand("header")}<h1>Termo de autorização de uso de imagem</h1>
 <p><strong>Evento:</strong> <input aria-label="Evento ou campeonato"></p>
 <label>Escola ou organização responsável <input></label>
 <label>Nome do participante <input></label>
 <label>Nome do responsável legal, quando aplicável <input></label>
 <p>A escolha abaixo refere-se à divulgação de fotos do participante na galeria pública da Arena Esportiva pela organização identificada acima, para registrar e divulgar as atividades deste evento.</p>
 <fieldset><legend>Minha escolha</legend>
 <label><input type="radio" name="decisao"> Autorizo a divulgação no painel público da Arena Esportiva.</label>
 <label><input type="radio" name="decisao"> Não autorizo a divulgação.</label>
 </fieldset>
 <p>A escolha é opcional e independente da inscrição no evento. A autorização pode ser revogada pelo contato abaixo.</p>
 <label>Período de exibição autorizado <input></label>
 <label>Contato para dúvidas, retirada de fotos ou revogação <input></label>
 <label>Local e data <input></label>
 <p>Assinatura do participante adulto ou do responsável legal: ___________________________</p>
 ${brand("footer")}${preview?"":'<button type="button" id="print-image-authorization">Imprimir ou salvar PDF</button>'}</html>`;
}
function printImageAuthorization() {
 const sheet = window.open("","_blank");
 if (!sheet) throw Error("Permita a abertura do termo em uma nova aba.");
 sheet.opener = null;
 sheet.document.open();
 sheet.document.write(imageAuthorizationHTML());
 sheet.document.close();
 sheet.document.getElementById("print-image-authorization").onclick=async()=>{
  await Promise.all([...sheet.document.images].map(img=>img.decode().catch(()=>{})));
  sheet.print();
 };
}

async function editImageAuthorization(id) {
 if (!admin || role !== "admin" || !cloud || C.demo || document.getElementById("arenaImageAuthorization")) return;
 const player = state.players.find(item => item.id === id && !item.testData);
 if (!player) return;
 const session = user?.uid;
 const service = cloud;
 const {F,database} = service;
 const ref = F.doc(database,"participantImageAuthorizations",id);
 const dialog = document.createElement("dialog");
 dialog.id = "arenaImageAuthorization";
 dialog.className = "card";
 dialog.setAttribute("aria-labelledby","arenaImageAuthorizationTitle");
 dialog.innerHTML = `<form><h2 id="arenaImageAuthorizationTitle">Uso de imagem</h2><p>${esc(player.name)}</p>
 <label>Situação <select name="status"><option value="pending">Pendente</option><option value="authorized">Autorizado</option><option value="denied">Não autorizado</option><option value="revoked">Revogado</option></select></label>
 <label>Data do registro <input name="date" type="date"></label>
 <label>Referência do termo <input name="reference" maxlength="120"></label>
 <p class="muted">Informe o protocolo ou a referência interna. Guarde o documento assinado no arquivo restrito da escola.</p>
 <div class="toolbar"><button type="submit" class="primary" disabled>Salvar registro</button><button type="button" data-close>Fechar</button></div>
 <p role="status">Carregando registro…</p></form>`;
 const form = dialog.querySelector("form");
 const message = dialog.querySelector("[role=status]");
 const save = form.querySelector("[type=submit]");
 const validSession = () => dialog.open && role === "admin" && user?.uid === session && cloud === service;
 dialog.querySelector("[data-close]").onclick = () => dialog.close();
 dialog.addEventListener("close",() => dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 try {
  const saved = (await F.getDocFromServer(ref)).data();
  if (!validSession()) { dialog.close(); return; }
  form.elements.status.value = saved?.status || "pending";
  form.elements.date.value = saved?.date || "";
  form.elements.reference.value = saved?.reference || "";
  message.textContent = "";
  save.disabled = false;
 } catch {
  message.textContent = "Não foi possível ler o registro. Confira a conexão e as regras.";
  return;
 }
 form.onsubmit = async event => {
  event.preventDefault();
  if (!validSession() || save.disabled) return;
  const {status,date,reference} = Object.fromEntries(new FormData(form));
  const protocolo = reference.trim();
  if (status !== "pending" && (!date || !protocolo)) {
   message.textContent = "Informe a data e a referência do registro.";
   return;
  }
  save.disabled = true;
  try {
   await F.setDoc(ref,{status,date,reference:protocolo,updatedAt:F.serverTimestamp()});
   message.textContent = "Registro salvo.";
  } catch {
   message.textContent = "Não foi possível salvar o registro.";
  } finally { save.disabled = false; }
 };
}

document.addEventListener("click", event => {
 const term = event.target.closest("[data-image-term]");
 if (term && canPrepareRegistrationSheets()) {
  try { printImageAuthorization(); } catch (error) { toast(error.message,true); }
 }
 const record = event.target.closest("[data-image-record]");
 if (record) void editImageAuthorization(record.dataset.imageRecord);
});
function printRegistrationSheet(championship) {
  const rows = prompt("Quantas linhas de inscrição? (1 a 60)", "26");
  if (rows === null) return;
  const count = Number(rows);
  if (!Number.isInteger(count) || count < 1 || count > 60) {
    throw Error("Informe um número inteiro de 1 a 60.");
  }

  const sheet = window.open("", "_blank");
  if (!sheet) throw Error("Permita que o Arena abra a ficha em uma nova aba.");
  sheet.opener = null;
  sheet.document.open();
  sheet.document.write(registrationSheetHTML(championship,count));
  sheet.document.close();
  const playersTable = sheet.document.querySelector(".registration-players tbody");
  playersTable.addEventListener("change", event => {
    const select = event.target;
    if (select.matches(".registration-lineup")) select.nextElementSibling.textContent = select.value;
  });
  if (canManageRosters()) setupRegistrationRoster(sheet, playersTable);
  sheet.document.getElementById("registration-back").onclick = () => sheet.close();
  sheet.document.getElementById("print").onclick = async () => {
    await Promise.all([...sheet.document.images].map(img => img.decode().catch(() => {})));
    sheet.print();
  };
}

function setupRegistrationRoster(sheet, playersTable) {
  const doc = sheet.document;
  const chooser = doc.getElementById("registration-team");
  const fill = doc.getElementById("registration-fill");
  const status = doc.getElementById("registration-fill-status");
  const teams = state.teams.filter(team => !team.archived && team.testData !== true).slice().sort(alphabetical);
  for (const team of teams) {
    const option = doc.createElement("option");
    option.value = team.id;
    option.textContent = team.name;
    chooser.append(option);
  }
  fill.disabled = true;
  chooser.addEventListener("change", () => { fill.disabled = !chooser.value; });
  fill.onclick = () => {
    if (!canManageRosters()) return;
    const team = teams.find(item => item.id === chooser.value);
    if (!team) return;
    const players = state.players.filter(player => player.team === team.id && player.testData !== true)
      .sort((a, b) => Number(a.reserve === true) - Number(b.reserve === true) || alphabetical(a, b));
    if (players.length > 60) {
      status.textContent = "O elenco tem mais de 60 jogadores. Preencha a ficha manualmente em partes.";
      return;
    }
    const fields = [...doc.querySelectorAll(".registration-line,.registration-entry")];
    if ((fields.some(field => field.textContent.trim()) ||
        [...playersTable.querySelectorAll(".registration-lineup")].some(select => select.value)) &&
        !sheet.confirm("Substituir os dados preenchidos nesta ficha pelos dados da equipe selecionada?")) return;

    while (playersTable.rows.length < players.length) {
      const row = playersTable.rows[0].cloneNode(true);
      const index = playersTable.rows.length + 1;
      row.cells[0].textContent = index;
      for (const field of row.querySelectorAll("[aria-label]")) {
        field.setAttribute("aria-label", field.getAttribute("aria-label").replace(/\d+$/, String(index)));
      }
      playersTable.append(row);
    }
    const teamValues = [team.name, team.short, team.manager, team.coach];
    doc.querySelectorAll(".registration-line").forEach((field, index) => {
      field.textContent = teamValues[index] || "";
    });
    [...playersTable.rows].forEach((row, index) => {
      const player = players[index];
      const values = player ? [player.name, player.className || team.className, player.number, player.position] : [];
      row.querySelectorAll(".registration-entry").forEach((field, column) => {
        field.textContent = values[column] || "";
      });
      const lineup = row.querySelector(".registration-lineup");
      lineup.value = !player ? "" : player.reserve === true ? "Reserva/Banco" : player.reserve === false ? "Titular" : "";
      lineup.nextElementSibling.textContent = lineup.value;
    });
    status.textContent = players.length ? `${players.length} jogador(es) inserido(s). Revise a ficha antes de imprimir.`
      : "Dados da equipe inseridos. O elenco ainda está vazio.";
  };
}

function registrationSheetHTML(championship,count,branding=state.partners,preview=false) {
  const style = registrationStyleWithCurrentLogos();
  const custom=window.ArenaDocuments?.active(branding,"registration");
  const brand=position=>window.ArenaDocuments?.render(branding,"registration",position,state.settings.logo||"",style.schoolLogo||"")||"";
  const font = Object.hasOwn(registrationFonts, style.font) ? registrationFonts[style.font] : registrationFonts["Sem serifa"];
  const size = Number.isInteger(style.size) && style.size >= 9 && style.size <= 16 ? style.size : 11;
  const partners = registrationLogoGroups.map((group, i) => {
    const urls = style.logos?.[i];
    if (!Array.isArray(urls) || !urls.length) return "";
    return `<section><strong>${group}</strong><div class="partner-logos">${urls.map((url) =>
      `<img src="${esc(url)}" alt="${group}">`).join("")}</div></section>`;
  }).join("");
  const logo = state.settings.logo || "";
  const hasLogo = /^https:\/\//i.test(logo) || /^data:image\/(png|jpeg|webp);base64,/i.test(logo);
  const editField = label => preview ? "" : ` contenteditable="plaintext-only" role="textbox" aria-label="${esc(label)}"`;
  const teamField = label => `<div class="registration-field"><span>${label}:</span><span class="registration-line"${editField(label)}></span></div>`;
  const playerFields = ["Nome do participante", "Turma", "Número da camisa", "Posição"];
  const lineup = index => preview ? "" : `<select class="registration-lineup" aria-label="Escalação, linha ${index}"><option value="">—</option><option value="Titular">Titular</option><option value="Reserva/Banco">Reserva/Banco</option></select><span class="registration-lineup-print"></span>`;
  const participants = Array.from({length:count}, (_, i) =>
    `<tr><td>${i + 1}</td>${playerFields.map(label => `<td><span class="registration-entry"${editField(label + ", linha " + (i + 1))}></span></td>`).join("")}<td>${lineup(i + 1)}</td><td></td></tr>`).join("");
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <title>Ficha de inscrição — ${esc(championship.name)}</title>
    <style>
      @page{size:A4;margin:15mm} body{font:${size}pt ${font};color:#111;margin:24px}
      header>.arena-doc-header{width:auto;margin:0;flex-shrink:0;max-width:55%} body{background:white}
      header{display:flex;align-items:center;gap:16px} img{max-width:96px;max-height:64px}
      table{border-collapse:collapse;width:100%;margin-top:16px}
      th,td{border:1px solid #777;padding:6px;text-align:left;height:22px}
      h1{font-size:20pt;line-height:1.15;margin:6px 0}
      h2{font-size:14pt;line-height:1.2;margin:12px 0 8px}
      body>p{margin:8px 0}
      .registration-meta{display:flex;flex-wrap:wrap;gap:2mm 5mm;margin:2mm 0}
      .registration-field{display:flex;align-items:baseline;flex:1 1 40%;gap:2mm;min-width:0}
      .registration-line{display:block;flex:1;min-width:0;min-height:1.2em;border-bottom:1px solid #777;overflow-wrap:anywhere;white-space:pre-wrap}
      .registration-entry{display:block;min-height:1.2em;overflow-wrap:anywhere;white-space:pre-wrap}
      [contenteditable]:focus{outline:2px solid #08799e;outline-offset:1px}
      .registration-tools{margin-bottom:10px;font-size:10pt}
      .registration-tools button{margin:0 0 4px}
      .registration-players{table-layout:fixed;font-size:${Math.min(size,11)}pt;margin-top:3mm}
      .registration-players th,.registration-players td{
        box-sizing:border-box;padding:.55mm 1.25mm;overflow-wrap:break-word;line-height:1.15;height:6mm}
      .registration-lineup{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:9pt}
      .registration-lineup-print{display:none;font-size:9pt}
      .registration-players th{vertical-align:middle;font-size:10pt}
      .registration-players th:first-child,.registration-players td:first-child{
        white-space:nowrap;overflow-wrap:normal;text-align:center;padding:.55mm}
      .registration-players td:nth-child(3),.registration-players td:nth-child(4){
        white-space:nowrap;text-align:center}
      tr{break-inside:avoid} thead{display:table-header-group} button{margin-top:16px}
      .watermark{position:fixed;inset:42% 8% auto;text-align:center;transform:rotate(-25deg);
        font-size:32pt;font-weight:bold;color:rgba(20,20,20,.12);pointer-events:none;overflow-wrap:anywhere}
      .partner-logos{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin:5px 0 12px}
      .partners{margin-top:18px;break-inside:avoid;display:flex;flex-wrap:wrap;justify-content:flex-start;align-items:flex-start;gap:12px 22px}
      .partners>section{text-align:left;max-width:100%;break-inside:avoid}
      .partners .partner-logos{justify-content:flex-start}
      .partners img{width:80px;height:56px;object-fit:contain}
      @media screen and (max-width:600px){.registration-field{flex-basis:100%}}
      @media print{button,.registration-tools{display:none}body{margin:0}.registration-lineup{display:none}.registration-lineup-print{display:block}[contenteditable]:focus{outline:none}}
    ${partnerPrintCSS}</style>
    ${!custom&&style.watermark ? `<div class="watermark" aria-hidden="true">${esc(style.watermark)}</div>` : ""}
    ${preview ? "" : `<div class="registration-tools">
      <button type="button" id="print">Imprimir ou salvar PDF</button>
      <button type="button" id="registration-back">Voltar</button>
      ${canManageRosters() ? `<div><label>Equipe cadastrada <select id="registration-team"><option value="">Selecione uma equipe</option></select></label>
        <button type="button" id="registration-fill">Preencher com o cadastro</button>
        <span id="registration-fill-status" role="status"></span></div>` : ""}
      <div>Clique nos campos para digitar. Escolha Titular ou Reserva/Banco na coluna Escalação. Deixe em branco o que quiser preencher à mão.</div>
    </div>`}
    <header>${brand("header")}${!custom&&style.schoolLogo ? `<img src="${esc(style.schoolLogo)}" alt="Logo da escola">` : ""}${!custom&&hasLogo ? `<img src="${esc(logo)}" alt="Logo da organização">` : ""}
      <div><strong>${esc(style.school || systemDisplayName())}</strong><h1>Ficha de inscrição</h1></div>
    </header>
    <h2>${esc(championshipTitle(championship))}</h2>
    <p>${esc(championship.sport)} · ${esc(championship.category || "Sem categoria")}</p>
    <div class="registration-meta">
      ${teamField("Equipe (Time)")}${teamField("Sigla do time")}
      ${teamField("Responsável")}${teamField("Responsável técnico")}
    </div>
    <table class="registration-players"><colgroup><col style="width:5%"><col style="width:28%"><col style="width:8%"><col style="width:10%"><col style="width:13%"><col style="width:14%"><col style="width:22%"></colgroup><thead><tr><th>Nº</th><th>Nome do participante</th><th>Turma</th><th>Nº da camisa</th><th>Posição</th><th>Escalação</th><th>Assinatura</th></tr></thead>
    <tbody>${participants}</tbody></table>${custom?brand("footer")+brand("background"):partners ? `<aside class="partners">${partners}</aside>` : ""}</html>`;
}

async function qrLogoData(source) {
  const logo = new Image();
  logo.crossOrigin = "anonymous";
  logo.src = source;
  try {
    await logo.decode();
  } catch {
    throw Error("O logo não pôde ser incorporado. Na aparência do Arena, envie o logo como arquivo ou use um endereço que permita o acesso à imagem.");
  }
  const canvas = document.createElement("canvas");
  const scale = 128 / Math.max(logo.naturalWidth, logo.naturalHeight);
  canvas.width = Math.max(1, Math.round(logo.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(logo.naturalHeight * scale));
  canvas.getContext("2d").drawImage(logo, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-share-copy],[data-share-qr],[data-registration-sheet]");
  if (!button) return;
  let preview;
  try {
    if (button.dataset.shareCopy) {
      try {
        await navigator.clipboard.writeText(button.dataset.shareCopy);
        toast("Link público copiado.");
      } catch {
        prompt("Copie o link público", button.dataset.shareCopy);
      }
    } else if (button.dataset.shareQr) {
      const form = button.hasAttribute("data-qr-pdf")
        ? button.closest("article").querySelector("[data-qr-print-options]")
        : null;
      if (form && !form.reportValidity()) return;
      const options = form ? Object.fromEntries(new FormData(form)) : null;
      if (button.hasAttribute("data-qr-pdf-preview")) {
        preview = window.open("", "_blank");
        if (!preview) throw Error("Permita abrir uma nova aba para visualizar o PDF.");
        preview.opener = null;
        preview.document.title = "Prévia do QR Code";
        preview.document.body.textContent = "Preparando a prévia do PDF…";
      }
      const {qrSvg} = await import("./vendor/arena-qrcode.js");
      const logo = button.hasAttribute("data-qr-logo") ? await qrLogoData(state.settings.logo) : "";
      const filename = logo ? "arena-qr-code-com-logo.svg" : "arena-qr-code.svg";
      const svg = qrSvg(button.dataset.shareQr, logo);
      if (options) {
        const { createCenteredQrPDF } = await import("./report-pdf.js?v=logos-esquerda-1");
        const pdf = await createCenteredQrPDF(svg, options);
        if (!preview) {
          pdf.save(filename.replace(/\.svg$/, ".pdf"));
        } else if (!preview.closed) {
          const url = URL.createObjectURL(pdf.output("blob"));
          try {
            preview.location.replace(url);
          } catch (error) {
            URL.revokeObjectURL(url);
            throw error;
          }
          const checkClosed = window.setInterval(() => {
            if (!preview.closed) return;
            window.clearInterval(checkClosed);
            URL.revokeObjectURL(url);
          }, 1000);
        }
      } else {
        download(filename, svg, "image/svg+xml");
      }
    } else if (admin && canPrepareRegistrationSheets()) {
      const championship = (state.championships || []).find((c) => c.id === button.dataset.registrationSheet);
      if (championship) printRegistrationSheet(championship);
    }
  } catch (error) {
    preview?.close();
    toast(error.message, true);
  }
});

function updateChampionshipList() {
  if ($("#championship-results")) $("#championship-results").innerHTML = championshipCards();
  if ($("#championship-count")) $("#championship-count").textContent = championshipCount();
}
const canChangeChampionshipSport = () => !C.demo && role === "admin" && user?.uid === cloud?.mainUID;
const canCorrectMatchSport = id => !C.demo && (role === "admin" || (role === "operator" && cloud?.canCorrectSport(id)));
function eligibleSportCorrection(m) {
  return !m.testData && m.status === "Encerrada" && m.sport === "Futebol" &&
    !m.clock?.running && canCorrectMatchSport(m.id);
}
function championshipMatchSportForm(edition) {
  if (edition.testData || C.demo) return "";
  const matches = state.matches.filter(m => m.championshipId === edition.id && eligibleSportCorrection(m));
  return matches.length ? correctMatchSportForm(matches, edition.id) : "";
}
function correctMatchSportForm(matches, sourceEdition = "") {
  const eligible = matches.filter(eligibleSportCorrection);
  if (!eligible.length) return "";
  const m = eligible[0];
  const linked = Boolean(m.championshipId);
  const editions = (state.championships || []).filter(item => item.sport === "Futsal" && !item.testData).sort(alphabetical);
  return `<details><summary>${sourceEdition ? "Corrigir modalidade de uma partida" : "Corrigir modalidade para Futsal"}</summary>
    <p>A correção mantém placar, lances e escalações. Se o jogo está vinculado a um campeonato, selecione sua edição de Futsal.</p>
    <form id="arena-correct-match-sport" data-match-id="${sourceEdition ? "" : esc(m.id)}" data-source-edition="${esc(sourceEdition)}">
      ${sourceEdition ? `<label>Partida<select name="matchId" required><option value="">Selecione a partida</option>
        ${options(eligible,item=>item.id,item=>name(item.home)+" × "+name(item.away)+" · "+format(item.date))}
      </select></label>` : ""}
      <label>Edição de Futsal<select name="championshipId" ${linked ? "required" : ""}>
        <option value="">${linked ? "Escolha a edição correta" : "Manter sem vínculo"}</option>
        ${options(editions,item=>item.id,item=>championshipTitle(item)+(item.category ? " · "+item.category : ""))}
      </select></label>
      ${linked && !editions.length ? '<p>Cadastre ou solicite acesso a uma edição de Futsal antes de corrigir.</p>' : ""}
      ${field("Motivo da correção","reason","text",'required minlength="5" maxlength="300"')}
      <button type="submit" ${linked && !editions.length ? "disabled" : ""}>Corrigir para Futsal</button>
    </form></details>`;
}
function championshipLinkForm(m) {
  const correction = correctMatchSportForm([m]);
  if (role !== "admin") return correction ? `<div class="card">${correction}</div>` : "";
  const rows = (state.championships || []).filter((c) => c.sport === m.sport).sort(alphabetical);
  return `<div class="card"><details><summary>Campeonato / temporada desta partida</summary><p class="muted">Vínculo atual: ${esc(m.championshipId ? ((state.championships || []).find((c) => c.id === m.championshipId) ? championshipTitle(state.championships.find((c) => c.id === m.championshipId)) : m.competition) : "Sem vínculo")}. O vínculo não altera placar, elenco ou cronômetro. Remover mantém o nome histórico da competição.</p><form id="championship-link"><label>Campeonato de ${esc(m.sport)}<select name="championshipId"><option value="">Sem vínculo</option>${rows.map((c) => `<option value="${esc(c.id)}" ${m.championshipId === c.id ? "selected" : ""}>${esc(championshipTitle(c) + (c.category ? " • " + c.category : "") + " — " + c.status)}</option>`).join("")}</select></label>${field("Justificativa (registrada no histórico)", "reason", "text", 'required maxlength="500"')}<p><button>Salvar vínculo com justificativa</button></p></form></details>${correction}</div>`;
}
function rememberChampionshipDraft(event) {
  const form=event.target.closest?.("#championship");
  if(!form || busy)return;
  const values=data(form);
  championshipDraft={...values,id:values.recordId || ""};
  delete championshipDraft.recordId;
}
document.addEventListener("input",rememberChampionshipDraft);
document.addEventListener("change",rememberChampionshipDraft);
document.addEventListener("input", (e) => {
  if (e.target.dataset.championshipFilter === "query") { championshipQuery = e.target.value; updateChampionshipList(); }
});


// 2.3 — IDENTIDADE VISUAL E CONTA. Dados da sessão aparecem apenas na central.
// O logo é compactado e gravado nas configurações existentes, sem Firebase Storage.
let systemLogoBusy = false, systemLogoVersion = 0;
const canManageRosters = () => role === "admin" || (role === "operator" && operatorPermissions.includes("rosters"));
const canCreateMatches = () => role === "admin" || (role === "operator" && operatorPermissions.includes("matchesCreate"));
const canManageChampionships = () => role === "admin" || (role === "operator" && operatorPermissions.includes("championships"));
const canPrepareRegistrationSheets = () => canManageChampionships() || (role === "operator" && operatorChampionships.length > 0);
const canViewAllGames = () => role === "admin" || (role === "operator" && operatorPermissions.includes("gamesView"));
async function sairParaApresentacao() {
  if (!cloud || !window.confirm("Deseja sair da sua conta no Arena?")) return;
  await cloud.auth.signOut(cloud.authentication);
  window.location.replace("apresentacao.html");
}
const accountRole = () => C.demo ? "Demonstração local" : role === "admin" ? "Administrador" : role === "operator" ? "Operador" : "Aguardando autorização";
const accountLabels = {
  mwYVHBGiEJSYfKimTiBUMzcWHhn1: { name: "Wagner Bizza", email: "wagnerbizza@gmail.com" },
  WLMZmXFVXFS8lJUG1KSN2sfEtq13: { name: "Wagner Santiago", email: "wagnersantiago@prof.educacao.sp.gov.br" },
};
const activeAccountLabel = () => !C.demo && role === "admin" ? accountLabels[user?.uid] : null;
const accountName = () => activeAccountLabel()?.name || user?.displayName || (state.users || []).find((p) => p.id === user?.uid)?.name || user?.email?.split("@")[0] || "Conta conectada";
// Títulos por contexto, sem alterar a identidade personalizada salva.
function trainingBrand() {
 const fallback={title:"Arena • Central Esporte",logo:"",color:"#15c3ed"};
 try {
  const saved=JSON.parse(localStorage.getItem("arena-marca-publica-v1")) || {};
  return {
   title:typeof saved.title==="string" && saved.title.trim() ? saved.title : fallback.title,
   logo:/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(saved.logo || "") ? saved.logo : fallback.logo,
   color:/^#[0-9a-f]{6}$/i.test(saved.color || "") ? saved.color : fallback.color
  };
 } catch { return fallback; }
}
function systemDisplayName(){
 const title=String((trainingMode?trainingBrand().title:state.settings.title)||'').trim();
 return !title || /^(arena|arena esportiva)\s*[•—–-]?\s*(esporte|esportes) ao vivo$/i.test(title) ? 'Arena Esportiva' : title;
}
function panelDisplayName(){return trainingMode?'Treinamento — dados fictícios':role==='admin'?'Painel do Administrador':role==='operator'?'Painel do Operador':'Acesso à organização';}
function renderBrandAndIdentity() {
  updateArenaFavicon();
  renderConnectionStatus();
  const brand = $("#systemBrand");
  const logo=trainingMode ? trainingBrand().logo : state.settings.logo;
  if (brand) brand.innerHTML = `<span class="system-logo">${logo ? `<img src="${esc(logo)}" alt="Logo da organização" onerror="this.hidden=true">` : '<span aria-hidden="true">◈</span>'}</span><span class="brand-copy"><b>${esc(systemDisplayName())}</b><small>CENTRAL ESPORTIVA</small></span>`;
  const trainingIdentity=$("#trainingBrand");
  if(trainingIdentity && brand) trainingIdentity.innerHTML=brand.innerHTML;
  const identity = $("#sessionIdentity");
  if (!identity) return;
  identity.hidden = !admin || (!user && !C.demo);
  document.body.classList.toggle("has-account-menu",!identity.hidden);
  const signature=JSON.stringify([identity.hidden,user?.uid,user?.email,accountName(),accountRole(),role,C.demo]);
  if(identity.dataset.signature!==signature){identity.dataset.signature=signature;identity.innerHTML=identity.hidden?"":accountMenuMarkup();}
  if(admin){
    let brief=$("#arenaHeaderBrief");
    if(!brief){
      brief=document.createElement("div");brief.id="arenaHeaderBrief";brief.className="arena-header-brief";
      document.querySelector("header")?.prepend(brief);
    }
    const actions = identity.closest(".header-actions");
    const publicLink=actions?.querySelector('a[href="index.html"]');
    if(publicLink&&!publicLink.classList.contains("arena-admin-public-link")){
      publicLink.classList.add("arena-admin-public-link");
      publicLink.title="Abrir painel público";
      publicLink.innerHTML=`<span class="arena-compact-action-icon">${arenaIcon("games")}</span><span class="arena-compact-action-label">Abrir painel público ↗</span>`;
    }
    if (!identity.hidden && !C.demo && actions) {
      const share = actions.querySelector("[data-admin-header-share]");
      if (!share || (!share.open && Boolean(share.querySelector("[data-qr-logo]")) !== Boolean(state.settings.logo))) {
        const markup = shareEditionControls().replace("<details ", "<details data-admin-header-share ");
        if (share) share.outerHTML = markup;
        else actions.insertAdjacentHTML("beforeend", markup);
      }
    } else actions?.querySelector("[data-admin-header-share]")?.remove();
    const summary=identity.querySelector(".account-summary");
    brief.hidden=identity.hidden;
    if(summary && (brief.dataset.signature!==signature||!brief.firstChild)){
      brief.dataset.signature=signature;
      brief.replaceChildren(summary.cloneNode(true));
    }
  }
  renderConnectionStatus();
}
function settingsView() {
  const s = state.settings;
  return `<div class="card"><h2>Identidade visual e configurações</h2><p class="muted">A aparência é compartilhada pelo painel público e pela central. Somente o administrador principal pode alterá-la.</p><form id="settings"><div class="formgrid">${field("Título do sistema", "title", "text", `value="${esc(s.title)}" required maxlength="100"`)}${field("Subtítulo", "subtitle", "text", `value="${esc(s.subtitle)}" maxlength="200"`)}${field("Cor de destaque", "color", "color", `value="${esc(s.color)}"`)}${field("Lances no resumo do placar (1 a 5)", "summaryLimit", "number", `required min="1" max="5" step="1" value="${esc(s.summaryLimit ?? 5)}"`)}<p class="muted">Quantidade de lances recentes no card do administrador, operador e público. Os demais continuam disponíveis em Ver lances anteriores.</p>${field("Lances por carregamento do histórico (1 a 50)", "historyPageSize", "number", `required min="1" max="50" step="1" value="${esc(s.historyPageSize ?? 20)}"`)}<p class="muted">Quantidade inicial ao abrir Ver lances anteriores. O botão Carregar lances mais antigos traz o próximo grupo.</p>${field("Endereço HTTPS da imagem de capa", "banner", "url", `value="${esc(s.banner)}" maxlength="1500"`)}<label>Logo do sistema (PNG, JPG ou WebP)<input id="systemLogoFile" type="file" accept="image/png,image/jpeg,image/webp"><small>Escolha uma imagem de até 5 MB. Ela será reduzida automaticamente.</small></label><label>Ou endereço HTTPS do logo<input name="logoURL" type="url" maxlength="1500" placeholder="https://..." value="${esc(s.logo?.startsWith("https://") ? s.logo : "")}"></label><input type="hidden" name="logo" value="${esc(s.logo || "")}"><div class="system-logo-preview" id="systemLogoPreview">${systemLogoPreview(s.logo || "")}</div></div><p><button class="primary">Salvar aparência</button></p></form><p class="muted">Escolher ou remover uma imagem só muda a prévia. Clique em Salvar aparência para publicar. O logo salvo também será usado como ícone da aba do navegador. Os escudos dos times são alterados na aba Equipes. A assinatura WagnerBIZZA é preservada.</p></div>`;
}
function systemLogoPreview(value) {
  return `<div class="system-logo-sample">${value ? `<img src="${esc(value)}" alt="Prévia do logo do sistema" onerror="this.hidden=true">` : '<span class="muted">Sem logo personalizado</span>'}</div><button type="button" data-remove-system-logo>Remover logo</button>`;
}
function setSystemLogoDraft(value) {
  const f = $("#settings"); if (!f) return;
  f.elements.logo.value = value;
  f.elements.logoURL.value = value.startsWith("https://") ? value : "";
  $("#systemLogoPreview").innerHTML = systemLogoPreview(value);
}
function googleLinkPanel() {
  if (!user || C.demo) return "";
  const linked = (user.providerData || []).find((p) => p.providerId === "google.com");
  return `<section class="google-account"><h3>Entrada com Google</h3>${linked ? `<p><strong>Google vinculado</strong>${linked.email ? "<br>" + esc(linked.email) : ""}</p><p class="muted">Você pode entrar pelo Google usando esta identidade. Suas permissões continuam as mesmas.</p>` : `<p>Conta atual: <strong>${esc(user.email || accountName())}</strong>. Adicione o Google mantendo esta conta e seus acessos.</p><p class="muted">Na janela do Google, selecione preferencialmente o mesmo e-mail desta conta. Se já existir outra conta cadastrada com essa identidade Google, a vinculação será recusada.</p><button type="button" class="google-button" data-google-link ${accessBusy ? "disabled" : ""}>${googleSymbol()}<span>Vincular Google à minha conta atual</span></button>`}</section>`;
}
function googleEntryButton(registerIntent = false) {
  return `<div class="google-entry"><button type="button" class="google-button" data-google-entry="${registerIntent ? "register" : "login"}" ${!cloud || accessBusy ? "disabled" : ""}>${googleSymbol()}<span>${registerIntent ? "Cadastrar com Google" : "Entrar com Google"}</span></button><p class="muted">${registerIntent ? "Escolha uma conta Google para enviar a solicitação de acesso. Se você já tem conta com senha, entre nela e use Minha conta → Vincular Google." : "Já tem conta por e-mail e senha? Entre por ela primeiro e vincule o Google em Minha conta."}</p></div>`;
}
function ownContactForm() {
  if (C.demo || !user || role === "admin") return "";
  const contact = cloud?.ownContact?.();
  if (!contact || ["removal-requested", "loading"].includes(accessStatus)) return "";
  return `<section class="card"><h3>Atualizar meus dados</h3>
    <p>Complete seu nome e telefone para contato com a organização.</p>
    <form id="own-contact">
    ${field("Nome completo", "name", "text", `required maxlength="100" autocomplete="name" value="${esc(contact.name)}"`)}
    ${field("E-mail da conta", "email", "email", `readonly value="${esc(user.email || "")}"`)}
    ${field("Telefone com DDD", "phone", "tel", `required maxlength="25" autocomplete="tel" placeholder="(11) 99999-9999" value="${esc(contact.phone)}"`)}
    <p><button class="primary">Salvar meus dados</button></p></form></section>`;
}
function ownRemovalForm() {
  if (C.demo || !user || role === "admin" || accessStatus === "removal-requested" || accessStatus === "incomplete" || accessStatus === "loading") return "";
  return `<section class="card"><h3>Solicitar exclusão do meu acesso</h3>
    <p>Ao enviar, suas permissões serão revogadas e o administrador receberá a solicitação no painel.
    O administrador conclui a remoção do acesso. O login do Firebase Authentication é tratado pelo console do Firebase.</p>
    <form id="request-own-removal"><label>Motivo<textarea name="reason" required minlength="5" maxlength="500"></textarea></label>
    <label>Digite EXCLUIR para confirmar<input name="confirmation" required autocomplete="off"></label>
    <p><button type="submit">Solicitar exclusão do meu acesso</button></p></form></section>`;
}
function accountPendingBanner() {
  if (role !== "admin" || C.demo) return "";
  const pending = (state.users || []).filter(u => !u.deleted && u.role === "pending" && !u.removalRequested).length;
  const removals = (state.users || []).filter(u => !u.deleted && u.removalRequested).length;
  if (!pending && !removals) return "";
  return `<section class="card public-notice" role="status" aria-live="polite"><h3>Solicitações aguardando você</h3>
    <div class="toolbar team-card-counts">
      ${pending ? `<button type="button" data-review-account-requests>${pending} ${pending===1?"pedido de acesso":"pedidos de acesso"}</button>` : ""}
      ${removals ? `<button type="button" data-review-account-requests>${removals} ${removals===1?"pedido de exclusão":"pedidos de exclusão"}</button>` : ""}
    </div></section>`;
}
function accountView() {
  if (C.demo) return `<section class="card"><h2>Minha conta</h2><p>Você está na demonstração local. Nome, e-mail e recuperação de senha aparecem ao entrar com uma conta do Firebase.</p></section>`;
  if (!user) return "";
  const providers = [...new Set((user.providerData || []).map((p) => ({password:"E-mail e senha", "google.com":"Google", "microsoft.com":"Microsoft"})[p.providerId] || p.providerId))];
  return `<section class="card"><h2>Minha conta</h2><p class="muted">Confira a conta que está usando nesta sessão.</p><dl class="account-details"><div><dt>Nome</dt><dd>${esc(accountName())}</dd></div><div><dt>Conectado como</dt><dd>${esc(user.email || "Não informado")}</dd></div>${activeAccountLabel() ? `<div><dt>Identificação da sessão</dt><dd>Conta ativa</dd></div><div><dt>Conta principal</dt><dd>Wagner Bizza · wagnerbizza@gmail.com</dd></div><div><dt>Conta secundária</dt><dd>Wagner Santiago · wagnersantiago@prof.educacao.sp.gov.br</dd></div>` : ""}<div><dt>Perfil de acesso</dt><dd>${esc(accountRole())}</dd></div><div><dt>Permissão de cadastros</dt><dd>${canManageRosters()?"Autorizado a gerenciar equipes e jogadores":"Não concedida"}</dd></div><div><dt>Confirmação do e-mail</dt><dd>${user.emailVerified ? "Confirmado" : "Ainda não confirmado"}</dd></div><div><dt>Formas de entrada já vinculadas</dt><dd>${esc(providers.join(", ") || "Não informado")}</dd></div></dl>${role === "admin" ? '<p class="public-notice">Sua conta continua como administrador principal. Nenhuma opção desta tela altera suas permissões.</p>' : '<p class="muted">Seu acesso às partidas é definido pelo administrador principal.</p>'}<div class="toolbar"><button type="button" data-account-recover ${!user.email ? "disabled" : ""}>Alterar minha senha</button><button type="button" data-account-exit>Sair desta conta</button></div><p class="muted">Para quem entra com e-mail e senha: clique em Alterar minha senha para receber um link em <strong>${esc(user.email)}</strong>. Abra esse e-mail para escolher a nova senha; confira também o spam. Não é necessário vincular o Google. O administrador não vê sua senha.</p>${googleLinkPanel()}</section>${ownContactForm()}${ownRemovalForm()}`;
}

// Atualizações ao vivo preservam o formulário ainda não enviado.
function refresh() {
  const focused = document.activeElement;
  const championshipFocus = focused?.dataset?.championshipFilter ? { key: focused.dataset.championshipFilter, start: focused.selectionStart, end: focused.selectionEnd } : null;
  const filterFocus = focused?.dataset?.listFilter ? {
    kind: focused.dataset.listFilter, key: focused.dataset.filterKey,
    start: focused.selectionStart, end: focused.selectionEnd,
  } : null;
  const importDraft =
    section === "imports" && $("#preview")
      ? {
          preview: $("#preview").innerHTML,
          kind: $("[name=importKind]").value,
          paste: $("#paste").value,
        }
      : null;
  const forms = [...app.querySelectorAll("form")].map((f) => ({
    id: f.id,
    checks: [...f.elements].filter(e=>e.name&&["checkbox","radio"].includes(e.type)).map(e=>({name:e.name,value:e.value,checked:e.checked})),
    multi: [...f.querySelectorAll("select[multiple]")].map((e) => [e.name, [...e.selectedOptions].map((o) => o.value)]),
    values: [...f.elements]
      .filter((e) => e.name && e.type !== "password" && !e.hasAttribute("data-private-password"))
      .map((e) => [e.name, e.value]),
  }));
  render();
  for (const f of forms) {
    const target = document.getElementById(f.id);
    if (target)
      for (const [name, value] of f.values)
        if (target.elements[name]) target.elements[name].value = value;
    if(target)for(const check of f.checks)for(const el of target.elements)if(el.name===check.name&&el.value===check.value&&["checkbox","radio"].includes(el.type))el.checked=check.checked;
    if (target) for (const [name, values] of f.multi) {
      const select = target.elements[name];
      if (select) for (const option of select.options) option.selected = values.includes(option.value);
    }
  }
  const match = state.matches.find(item => item.id === selected);
  if (match) {
    for (const [selector, fields] of [
      ["#event", [["player", "Sem atleta"]]],
      ["#match-substitution", [["outgoing", "Selecione quem sai"], ["incoming", "Selecione quem entra"]]],
    ]) {
      const form = $(selector);
      if (!form) continue;
      for (const [fieldName, placeholder] of fields) {
        const input = form.elements[fieldName];
        const saved = forms.find(item => item.id === form.id)?.values.find(([key]) => key === fieldName)?.[1] || "";
        input.innerHTML = matchPlayerOptions(match, Number(form.elements.side.value), placeholder);
        input.value = saved;
      }
    }
  }
  if (importDraft && $("#preview")) {
    $("[name=importKind]").value = importDraft.kind;
    $("#paste").value = importDraft.paste;
    $("#preview").innerHTML = importDraft.preview;
  }
  if ($("#settings")?.elements.logo) setSystemLogoDraft($("#settings").elements.logo.value);
  const registrationForm = $("#registration-style");
  if (registrationForm) {
    const schoolLogo=registrationForm.elements.schoolLogo.value;
    registrationForm.querySelector('[data-registration-logo-preview="school"]').innerHTML=registrationLogoPreview(schoolLogo ? [schoolLogo] : [],"school");
    for (let i=0;i<registrationLogoGroups.length;i++)
      registrationForm.querySelector(`[data-registration-logo-preview="${i}"]`).innerHTML=registrationLogoPreview(registrationGroupLogos(registrationForm,String(i)),String(i));
  }
  if (championshipFocus) {
    const el = document.querySelector(`[data-championship-filter="${championshipFocus.key}"]`);
    if (el) { el.focus({preventScroll:true}); if (el.type === "search") el.setSelectionRange(championshipFocus.start, championshipFocus.end); }
  }
  if (filterFocus) {
    const el = document.querySelector(`[data-list-filter="${filterFocus.kind}"][data-filter-key="${filterFocus.key}"]`);
    if (el) {
      el.focus({ preventScroll: true });
      if (el.type === "search") el.setSelectionRange(filterFocus.start, filterFocus.end);
    }
  }
}
function toast(t, error = false) {
  const feedback = $(".arena-op-quick-dialog[open] [data-op-quick-feedback]");
  if (feedback) {
    feedback.textContent=t;
    feedback.hidden=false;
    feedback.classList.toggle("error",error);
  }
  const n = $("#notice");
  n.textContent = t;
  n.className = error ? "error" : "";
  n.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (n.hidden = true), 6500);
}
const team = (id) =>
  state.teams.find((t) => t.id === id) || {
    name: "Equipe",
    short: "?",
    badge: "",
  };
const name = (id) => team(id).name;
function matchTeamIdentity(match, id, standby = false) {
  const {name: teamName, short} = standby ? {name:"Sem equipe"} : team(id);
  const teamClass = standby ? "" : reportTeamClass(match, id);
  const label = teamClass === "Não informada"
    ? (short && short !== "?" && short !== teamName ? "Sigla " + short : "Turma não informada")
    : teamClass && "Turma " + teamClass;
  return `<div class="arena-team-identity"><strong class="name">${esc(teamName)}</strong>${label ? `<span>${esc(label)}</span>` : ""}</div>`;
}
function matchTeamReportLabel(match, id) {
  return name(id) + " (Turma: " + reportTeamClass(match, id) + ")";
}
const format = (d) => new Date(d).toLocaleString("pt-BR");
const options = (arr, value, label) =>
  arr
    .map((x) => `<option value="${esc(value(x))}">${esc(label(x))}</option>`)
    .join("");
const teamOptions = () =>
  options(
    state.teams.filter(t=>!t.archived),
    (x) => x.id,
    (x) => x.name,
  );
function badge(t) {
  const fallback = esc(t.short || t.name.slice(0, 2).toUpperCase());
  return `<span class="crest"><span class="crest-fallback">${fallback}</span>${t.badge ? `<img src="${esc(t.badge)}" alt="Escudo de ${esc(t.name)}" loading="lazy" onerror="this.remove()">` : ""}</span>`;
}
let quickPlayers = ["", ""];
const gameResult = (m) =>
  m.sport.startsWith("Vôlei")
    ? [
        m.sets.filter((s) => s.score[0] > s.score[1]).length,
        m.sets.filter((s) => s.score[1] > s.score[0]).length,
      ]
    : D.score(m);
function prettyTime(ms) {
  return M.clockText({ clock: { ...M.emptyClock(), baseMs: ms || 0 } });
}
function clockStatus(m, now = Date.now()) {
  if (!m.clock) return "Aguardando ativação do cronômetro";
  if (m.clock.mode === "down" && M.elapsed(m, now) >= m.clock.durationMs) return "TEMPO ESGOTADO";
  return m.clock.running ? "EM CONTAGEM" : "PARADO";
}
function addedClock(m, now = Date.now()) {
  const minutes = m.addedTime?.stage === m.stage ? m.addedTime.minutes : 0;
  const started = m.addedTime?.stage === m.stage &&
    (m.addedTime.phase === "started" || Object.hasOwn(m.clock?.segments || {}, "acrescimos"));
  const waiting = m.status === "Ao vivo" && minutes > 0 && !started &&
    m.addedTime.phase === "announced" &&
    (!m.clock?.running || clockStatus(m, now) === "TEMPO ESGOTADO");
  return {
    caption: started || waiting ? "Acréscimos" : m.clock?.mode === "down" ? "Tempo restante" : "Tempo de jogo",
    time: waiting ? prettyTime(minutes * 60000) : m.clock ? M.clockText(m, now) : "—",
    status: waiting ? "AGUARDANDO INÍCIO" : clockStatus(m, now),
    waiting,
  };
}
const followedGameClocks = new Map();
function followedClockKey() {
  return C.demo ? "treino:" + role : user?.uid;
}
function followedGameClock() {
  const id = followedGameClocks.get(followedClockKey());
  const match = state.matches.find(item => item.id === id);
  return canUseCabin(match) ? match : null;
}
function monitorLastEvent(match) {
  const events = match.publicEvents?.length ? match.publicEvents : match.events;
  const event = events?.at(-1);
  if (!event) return "";
  const team = [0,1].includes(event.side) ? name([match.home,match.away][event.side]) : "";
  const athlete = event.playerName || match.roster?.find(player => player.id === event.player)?.name;
  return [eventLabel(event,match),team,athlete].filter(Boolean).join(" · ");
}
const unpinnedGameBars = new Set();
function gameBarPinLabel(pinned) {
  return pinned ? "Desafixar barra" : "Fixar barra";
}
function gameBarPinButton(pinned) {
  const label = gameBarPinLabel(pinned);
  return `<button type="button" class="arena-game-bar-pin" data-game-bar-pin aria-pressed="${pinned}" aria-label="${label}" title="${label}">${arenaIcon(pinned ? "pin" : "unpin")}</button>`;
}
let sharedWeatherAppearance=null;
const canAdjustBars=()=>Boolean(admin&&(role==="admin"||(role==="operator"&&operatorPermissions.includes("adjustBars"))));
function gameBarSettingsButton(key="games") {
  if(!canAdjustBars())return "";
  return `<button type="button" class="arena-game-bar-settings" data-game-bar-settings="${esc(key)}" aria-label="Personalizar esta área" title="Personalizar esta área">${arenaIcon("gear")}</button>`;
}
function applyGameBarPreferences(prefs, bar=$("#arenaTopMatchMonitor")) {
  if(!bar)return;
  if(bar.dataset.customArea==="weather"){
    const weather=sharedWeatherAppearance||prefs;
    const size=Number(weather.iconSize),seconds=Number(weather.iconSeconds);
    if(size>=16&&size<=56)bar.style.setProperty("--arena-weather-icon-size",size+"px");
    else bar.style.removeProperty("--arena-weather-icon-size");
    bar.style.setProperty("--arena-weather-icon-seconds",(seconds>=1&&seconds<=12?seconds:3)+"s");
    bar.dataset.weatherMotion=["drift","pulse","off"].includes(weather.weatherMotion)?weather.weatherMotion:"drift";
  }
  bar.classList.toggle("arena-game-bar-compact",prefs.compact===true);
  bar.style.setProperty("--game-bar-border",/^#[0-9a-f]{6}$/i.test(prefs.color||"")?prefs.color:"var(--accent)");
  bar.classList.toggle("arena-custom-large-buttons",prefs.large===true);
  for(const [field,variable] of [["background","--game-bar-background"],["buttons","--game-bar-buttons"]]){
    const value=prefs[field];
    if(/^#[0-9a-f]{6}$/i.test(value||""))bar.style.setProperty(variable,value);
    else bar.style.removeProperty(variable);
  }
  const tint=/^#[0-9a-f]{6}$/i.test(prefs.buttons||"");
  bar.toggleAttribute("data-area-colored-buttons",tint);
  if(tint){
    const rgb=[1,3,5].map(i=>parseInt(prefs.buttons.slice(i,i+2),16));
    bar.style.setProperty("--game-bar-button-text",(rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000>150?"#101820":"#fff");
  }else bar.style.removeProperty("--game-bar-button-text");
  bar.toggleAttribute("data-area-colored-background",/^#[0-9a-f]{6}$/i.test(prefs.background||""));
  const last=bar.querySelector(".arena-op-monitor-event");
  if(last)last.hidden=prefs.hideLast===true;
}
function colorSwatch(value,fallback){
  if(/^#[0-9a-f]{6}$/i.test(value||""))return value;
  const rgb=value?.match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)/i);
  return rgb ? "#"+rgb.slice(1,4).map(n=>Number(n).toString(16).padStart(2,"0")).join("") : fallback;
}
function showGameBarSettings(key="games") {
  if(!admin||!["admin","operator"].includes(role))return;
  if($("#arenaGameBarSettings")?.open)return;
  const dialog=document.createElement("dialog");
  dialog.id="arenaGameBarSettings";dialog.className="card";
  dialog.setAttribute("aria-labelledby","arenaGameBarSettingsTitle");
  const personal=readPersonalTools();
  const local=key==="games"?personal.gameBar:personal.customAreas[key]||{};
  const prefs=key==="weather"?{...local,...sharedWeatherAppearance}:local;
  const names={"external-games":"Jogos externos","mural-quick":"Edição rápida",games:"Barra de jogos",weather:"Previsão do tempo","audience-monitor":"Audiência do painel público",navigation:"Atalhos e personalização",location:"Você está em",search:"Busca de funções","record-trash":"Lixeira de registros"};
  const title=names[key]||(key.startsWith("title:")?"Título da tela":"Seção de cadastros");
  const area=key==="games"?$("#arenaTopMatchMonitor"):
    [...document.querySelectorAll("[data-custom-area]")].find(el=>el.dataset.customArea===key);
  const computed=area?getComputedStyle(area):null;
  const sample=area?.querySelector(".toolbar > button,.navigation-search-row > button,.arena-toolbar > button");
  const border=colorSwatch(prefs.color||computed?.borderTopColor,"#16c4eb");
  const background=colorSwatch(prefs.background||computed?.backgroundColor,"#14202b");
  const buttons=colorSwatch(prefs.buttons||(sample&&getComputedStyle(sample).backgroundColor),"#203442");
  const opener=document.activeElement;
  const appearance=canAdjustBars();
  const pinEnabled=Boolean(area)&&!key.startsWith("title:");
  dialog.innerHTML=`<div class="arena-dialog-heading"><h2 id="arenaGameBarSettingsTitle">${title}</h2><button type="button" class="arena-close-x" aria-label="Fechar" title="Fechar">×</button></div>
  <form>
  ${pinEnabled?`<label><input name="pinBar" type="checkbox" ${area.hasAttribute("data-arena-pinned-bar")?"checked":""}> Fixar esta barra no topo</label><p class="muted">${key==="weather"?"Vale em todas as telas do painel e tem prioridade sobre as outras barras fixadas.":"Vale nesta tela. Se a previsão estiver fixada, ela tem prioridade."}</p>`:""}
  <fieldset ${appearance?"":"hidden disabled"}><legend>Aparência e conteúdo</legend><div class="arena-settings-colors">
  <div class="arena-settings-color-row"><label for="arenaSettingsBorder">Cor da borda</label><input id="arenaSettingsBorder" name="color" type="color" value="${border}"></div>
  <div class="arena-settings-color-row"><label><input name="useBackground" type="checkbox" ${prefs.background?"checked":""}> <span>Personalizar fundo</span></label><input name="background" type="color" aria-label="Cor de fundo" value="${background}"></div>
  <div class="arena-settings-color-row"><label><input name="useButtons" type="checkbox" ${prefs.buttons?"checked":""}> <span>Personalizar botões</span></label><input name="buttons" type="color" aria-label="Cor dos botões" value="${buttons}"></div>
  </div>
  <label><input name="compact" type="checkbox" ${prefs.compact?"checked":""}> Espaçamento compacto</label>
  <label><input name="large" type="checkbox" ${prefs.large?"checked":""}> Botões maiores</label>
  ${key==="audience-monitor"?`<fieldset><legend>Olho no painel público</legend>
  <label>Tamanho (px)<input name="eyeSize" type="number" min="16" max="56" value="${audienceAppearance.size}" required></label>
  <label>Intervalo entre piscadas (segundos)<input name="eyeSeconds" type="number" min="1" max="20" value="${audienceAppearance.seconds}" required></label>
  <label><input name="eyeMotion" type="checkbox" ${audienceAppearance.motion?"checked":""}> Animar o olho</label>
  </fieldset>`:""}
  ${key==="weather"?`<fieldset><legend>Ícone da previsão</legend>
  <label>Tamanho (px)<input name="iconSize" type="number" min="16" max="56" value="${Number(prefs.iconSize)||30}" required></label>
  <label>Segundos por ciclo<input name="iconSeconds" type="number" min="1" max="12" value="${Number(prefs.iconSeconds)||3}" required></label>
  <label>Movimento<select name="weatherMotion">${[["drift","Deslizar"],["pulse","Pulsar"],["off","Parado"]].map(([value,label])=>`<option value="${value}" ${(prefs.weatherMotion||"drift")===value?"selected":""}>${label}</option>`).join("")}</select></label>
  </fieldset>`:""}
  ${key==="games"?`<label><input name="hideLast" type="checkbox" ${prefs.hideLast?"checked":""}> Ocultar último lance</label>`:""}
  </fieldset><div class="toolbar"><button type="submit" class="primary">Salvar ajustes</button><button type="button" data-game-bar-reset>Restaurar padrão</button></div></form>`;
  dialog.querySelector(".arena-close-x").onclick=()=>dialog.close();
  const form=dialog.querySelector("form");
  let borderChanged=false;
  form.addEventListener("input",event=>{
    if(event.target.name==="color")borderChanged=true;
    if(event.target.name==="background")form.elements.useBackground.checked=true;
    if(event.target.name==="buttons")form.elements.useButtons.checked=true;
  });
  function saveGameBar(gameBar){
    try{
      const latest=readPersonalTools();
      if(key==="games")latest.gameBar=gameBar;
      else if(Object.keys(gameBar).length)latest.customAreas[key]=gameBar;
      else delete latest.customAreas[key];
      savePersonalTools(latest);
      applyPersonalColors();
      dialog.close();
    }catch(error){toast(error.message,true);}
  }
  if (key==="audience-monitor") {
    const figure=document.createElement("figure");
    figure.innerHTML='<figcaption>Prévia do ícone</figcaption><span aria-hidden="true">'+passwordEye(false)+'</span>';
    form.querySelector('[type="submit"]').closest(".toolbar").before(figure);
    const icon=figure.querySelector("svg");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let animation;
    const refreshPreview=()=>{
      animation?.cancel();
      if (!icon) return;
      const size=Math.min(56,Math.max(16,form.elements.eyeSize.valueAsNumber||24));
      const seconds=Math.min(20,Math.max(1,form.elements.eyeSeconds.valueAsNumber||5));
      icon.style.width=size+"px";
      icon.style.height=size+"px";
      if (form.elements.eyeMotion.checked&&!reduced.matches) {
        animation=icon.animate?.([{transform:"scaleY(1)",offset:0},{transform:"scaleY(.12)",offset:.08},{transform:"scaleY(1)",offset:.16},{transform:"scaleY(1)",offset:1}],{duration:seconds*1000,iterations:Infinity});
      }
    };
    form.addEventListener("input",refreshPreview);
    reduced.addEventListener("change",refreshPreview);
    dialog.addEventListener("close",()=>{
      animation?.cancel();
      reduced.removeEventListener("change",refreshPreview);
    },{once:true});
    refreshPreview();
  }
  async function saveAudienceAppearance(values){
    const button=form.querySelector('[type="submit"]');
    button.disabled=true;
    try{await cloud.saveAudienceAppearance(values);return true;}
    catch(error){toast(error.message||"Não foi possível salvar o olho.",true);return false;}
    finally{button.disabled=false;}
  }
  async function saveWeatherBar(values){
    if(!cloud||C.demo)return true;
    const button=form.querySelector('[type="submit"]');
    button.disabled=true;
    try{
      await cloud.saveWeatherAppearance(values);
      sharedWeatherAppearance=values;
      return true;
    }catch(error){toast(error.message||"Não foi possível sincronizar o clima.",true);return false;}
    finally{button.disabled=false;}
  }
  function savePin(restore=false){
    if(!pinEnabled)return;
    const prefs=readPersonalTools();
    if(key==="weather") {
      prefs.barPins.weatherGlobal=!restore&&form.elements.pinBar.checked;
    } else if(!restore&&form.elements.pinBar.checked) {
      prefs.barPins[section]=key;
    } else if(prefs.barPins[section]===key) {
      prefs.barPins[section]=null;
    }
    savePersonalTools(prefs);
    applyPanelPin(prefs);
  }
  form.onsubmit=async event=>{
    event.preventDefault();event.stopPropagation();
    if(!appearance){savePin();dialog.close();return;}
    if(key==="audience-monitor"&&!await saveAudienceAppearance({
      size:form.elements.eyeSize.valueAsNumber,seconds:form.elements.eyeSeconds.valueAsNumber,motion:form.elements.eyeMotion.checked
    }))return;
    const weather=key==="weather"?{iconSize:form.elements.iconSize.valueAsNumber,
      iconSeconds:form.elements.iconSeconds.valueAsNumber,weatherMotion:form.elements.weatherMotion.value}:null;
    if(weather&&!await saveWeatherBar(weather))return;
    savePin();
    saveGameBar({color:borderChanged?form.elements.color.value:prefs.color||"",background:form.elements.useBackground.checked?form.elements.background.value:"",buttons:form.elements.useButtons.checked?form.elements.buttons.value:"",compact:form.elements.compact.checked,large:form.elements.large.checked,hideLast:form.elements.hideLast?.checked===true,...weather});
  };
  dialog.querySelector("[data-game-bar-reset]").onclick=async()=>{
    if(!appearance){savePin(true);dialog.close();return;}
    if(key==="audience-monitor"&&!await saveAudienceAppearance({size:24,seconds:5,motion:true}))return;
    if(key==="weather"&&!await saveWeatherBar({iconSize:30,iconSeconds:3,weatherMotion:"drift"}))return;
    savePin(true);
    if(appearance)saveGameBar({});
    else dialog.close();
  };
  dialog.addEventListener("close",()=>{
    dialog.remove();
    if(opener?.isConnected)opener.focus({preventScroll:true});
  },{once:true});
  document.body.append(dialog);
  dialog.show();
  dialog.querySelector(".arena-close-x").focus({preventScroll:true});
  const dragging=enableArenaDialogDrag(dialog);
  const outside=new AbortController();
  document.addEventListener("pointerdown",event=>{
    if(!dialog.contains(event.target)&&!dragging())dialog.close();
  },{signal:outside.signal});
  dialog.addEventListener("close",()=>outside.abort(),{once:true});
  dialog.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!event.defaultPrevented){
      event.stopPropagation();
      dialog.close();
    }
  });
}
function floatingGameClock() {
  if (section === "operation" || (isOperationSection() && selected)) return "";
  const followed = followedGameClock();
  const pinned = !unpinnedGameBars.has(followedClockKey());
  const matches = state.matches.filter(item => canUseCabin(item));
  const match = followed || matches.find(item => item.status === "Ao vivo") ||
    matches.find(item => ["Pausada","Suspensa"].includes(item.status));
  if (["matchSheets","reports","auditReports","reportCenter","certificates"].includes(section)) return "";
  if (!match) return `<aside id="arenaTopMatchMonitor" class="arena-followed-clock arena-monitor-waiting noprint ${pinned ? "is-pinned" : ""}" aria-label="Barra de jogos">
    <div><strong class="arena-icon-action">${arenaIcon("games")} Barra de jogos</strong><p>Aguardando partida</p></div>
    <div class="toolbar">${section !== "operation" ? `<button type="button" class="arena-icon-action" data-section="operation">${arenaIcon("live")}<span>Abrir operação</span></button>` : ""}
    ${canCreateMatches() ? `<button type="button" class="arena-icon-action" data-section="createMatch">${arenaIcon("calendar")}<span>Agendar partida</span></button>` : ""}
    </div>${gameBarSettingsButton()}${gameBarPinButton(pinned)}
  </aside>`;
  const lastEvent = monitorLastEvent(match);
  return `<aside id="arenaTopMatchMonitor" class="arena-followed-clock noprint ${pinned ? "is-pinned" : ""}" aria-label="Barra de jogos">
    <div class="arena-monitor-teams">${matchTeamIdentity(match, match.home)}<b>${esc(gameResult(match).join(" × "))}</b>${matchTeamIdentity(match, match.away)}</div>
    <p class="arena-followed-score">${esc(matchSportLabel(match))} · ${esc(match.status)}</p>
    ${lastEvent ? `<p class="arena-op-monitor-event">Último lance: ${esc(lastEvent)}</p>` : ""}
    ${clockMarkup(match)}
    <div class="toolbar"><button type="button" class="arena-icon-action" data-open="${esc(match.id)}" ${finalStatuses.includes(match.status)?"":"data-cabin-match"}>${arenaIcon(finalStatuses.includes(match.status)?"results":"live")}<span>${finalStatuses.includes(match.status)?"Ver partida":"Abrir operação"}</span></button></div>${gameBarSettingsButton()}${gameBarPinButton(pinned)}
  </aside>`;
}
document.addEventListener("click", event => {
  const settings=event.target.closest("[data-game-bar-settings]");
  if(settings){showGameBarSettings(settings.dataset.gameBarSettings);return;}
  const toggle = event.target.closest("[data-game-bar-pin]");
  if (toggle && admin) {
    const bar = toggle.closest("#arenaTopMatchMonitor");
    if (!bar) return;
    const key = followedClockKey();
    if (unpinnedGameBars.has(key)) unpinnedGameBars.delete(key);
    else unpinnedGameBars.add(key);
    const pinned = !unpinnedGameBars.has(key);
    bar.classList.toggle("is-pinned", pinned);
    toggle.setAttribute("aria-pressed", String(pinned));
    toggle.title = gameBarPinLabel(pinned);
    toggle.setAttribute("aria-label", toggle.title);
    toggle.innerHTML = arenaIcon(pinned ? "pin" : "unpin");
    return;
  }
  const button = event.target.closest("[data-clock-follow]");
  if (!button || !admin || busy) return;
  const key = followedClockKey();
  const match = state.matches.find(item => item.id === button.dataset.clockFollow);
  if (!key || !canUseCabin(match)) return;
  if (followedGameClocks.get(key) === match.id) followedGameClocks.delete(key);
  else if (!finalStatuses.includes(match.status)) followedGameClocks.set(key, match.id);
  const monitor = button.closest("#arenaTopMatchMonitor");
  if (monitor) monitor.outerHTML = floatingGameClock();
  else render();
  (app.querySelector("[data-clock-follow]") || app.querySelector(".admin-heading h1"))?.focus({preventScroll:true});
});
function clockMarkup(m) {
  const clock = addedClock(m);
  return `<div class="game-clock"><span class="clock-caption">${clock.caption}</span><strong data-clock="${esc(m.id)}">${clock.time}</strong><small data-clock-status>${clock.status}</small>${m.addedTime?.stage === m.stage && m.addedTime.minutes > 0 ? `<span class="tag">Acréscimos +${esc(m.addedTime.minutes)} min</span>` : ""}</div>`;
}
function updateClocks() {
  for (const el of document.querySelectorAll("[data-clock]")) {
    const m = state.matches.find((m) => m.id === el.dataset.clock);
    if (!m) continue;
    const now = Date.now();
    const clock = addedClock(m, now);
    el.textContent = clock.time;
    el.parentElement.querySelector(".clock-caption").textContent = clock.caption;
    const label = el.parentElement.querySelector("[data-clock-status]");
    if (label) label.textContent = clock.status;
  }
  if (admin && selected) {
    const match = state.matches.find(item => item.id === selected);
    if (match?.status === "Ao vivo") {
      const expired = clockStatus(match) === "TEMPO ESGOTADO";
      const waiting = addedClock(match).waiting;
      const blocked = expired && !waiting;
      for (const button of document.querySelectorAll('[data-clock-command="iniciar"],[data-guided-start]')) {
        button.disabled = busy || accessBusy || blocked;
        button.textContent = blocked ? "Tempo esgotado" : waiting ? "Iniciar acréscimos" :
          button.hasAttribute("data-guided-start") ? "Iniciar cronômetro" : "Iniciar relógio";
      }
      const heading = document.querySelector("[data-clock-guide-label]");
      if (heading && expired && !waiting) heading.textContent = "Tempo esgotado · aguardando decisão da arbitragem";
    }
  }
}
// Um intervalo apenas na tela: nenhum acesso ao Firestore a cada segundo.
setInterval(updateClocks, 250);
function eventLabel(e, m) {
  if(e.correctionOf && e.type!=="ponto")return "Anulação de "+e.type;
  if (e.type === "status") return `Situação: ${e.from||"—"} → ${e.to||"—"}`;
  if (e.type === "acréscimos") return e.value ? `Acréscimos autorizados: +${e.value} min` : "Aviso de acréscimos retirado";
  if (e.type === "cronômetro") return e.text || ({iniciar:"Cronômetro iniciado",parar:"Cronômetro parado","iniciar-acrescimos":"Acréscimos iniciados",ajustar:"Cronômetro ajustado"}[e.from] || "Alteração do cronômetro");
  if (e.type === "ponto")
    return e.correctionOf
      ? (m.sport === "Futebol" || m.sport === "Futsal" ? "Gol anulado" : "Pontuação anulada") + " (" + e.value + ")"
      : (m.sport === "Futebol" || m.sport === "Futsal" ? "Gol" : "Ponto") +
          " +" +
          e.value;
  return (
    {
      cadastro: "Partida criada",
      status: "Situação da partida",
      etapa: "Mudança de etapa",
      súmula: "Observações",
      cronômetro: "Cronômetro",
      aviso: "Aviso ao público",
      elenco: "Inclusão no elenco da partida",
      set: "Set encerrado",
    }[e.type] || e.type
  );
}
// Mostra o acontecimento e sua justificativa juntos em todos os relatórios.
// Apenas apresentação: não altera eventos, placares ou a auditoria gravada.
function eventDescription(e) {
  const text = String(
    e.type === "cadastro" ? "Partida cadastrada na central" : e.text || (e.type==="status"?`${e.from||"—"} → ${e.to||"—"}`:e.type==="acréscimos"?`Acréscimos autorizados: +${e.value||0} min`:""),
  ).trim();
  const reason = String(e.reason || "").trim();
  if (text && reason && text !== reason) {
    return `${text} — Motivo: ${reason}`;
  }
  return text || reason || "—";
}

function matchEventSummary(m) {
  const events = Array.isArray(m.publicEvents)
    ? m.publicEvents
    : admin && Array.isArray(m.events)
      ? m.events
      : [];
  if (!events.length) return "";
  const corrected = new Set(
    events.filter((e) => e.correctionOf).map((e) => e.correctionOf),
  );
  const relevant = events.filter(
    (e) =>
      (e.type === "ponto" && ((e.value > 0 && !corrected.has(e.id)) || (e.value < 0 && e.correctionOf))) ||
      [
        "cartão amarelo",
        "cartão vermelho",
        "falta",
        "substituição",
        "tempo",
        "observação",
      ].includes(e.type),
  );
  if (!relevant.length) return "";
  const configuredLimit = Number(state.settings.summaryLimit ?? 5);
  const summaryLimit = Number.isInteger(configuredLimit) && configuredLimit >= 1 && configuredLimit <= 5
    ? configuredLimit : 5;
  const shown = relevant.slice(-summaryLimit).reverse();
  const rows = shown
    .map((e) => {
      const athlete = (m.roster || []).find((p) => p.id === e.player);
      const playerName = athlete
        ? `${athlete.number ? athlete.number + " • " : ""}${athlete.name}`
        : e.playerName
          ? `${e.number ? e.number + " • " : ""}${e.playerName}`
          : "Atleta não informado";
      const teamName = [0, 1].includes(e.side)
        ? name([m.home, m.away][e.side])
        : "";
      const label = eventLabel(e, m);
      let icon = "";
      if (!admin) {
        const cardColor = e.type === "cartão amarelo" ? "#ffd43b"
          : e.type === "cartão vermelho" ? "#ff5263" : "";
        if (cardColor) {
          icon = `<svg width="12" height="17" viewBox="0 0 12 17" aria-hidden="true" focusable="false" style="vertical-align:-.2em"><rect x="1" y="1" width="10" height="15" rx="1.5" fill="${cardColor}" stroke="#111" /></svg>`;
        } else if (e.type === "ponto" && (m.sport === "Futebol" || m.sport === "Futsal")) {
          icon = '<span aria-hidden="true">⚽</span>';
        }
      }
      const eventMarkup = (icon ? icon + " " : "") + esc(label);
      return `<li><span>${eventMarkup}${teamName ? " • " + esc(teamName) : ""}</span><strong>${esc(playerName)}</strong>${e.text ? `<small>${esc(e.text)}</small>` : ""}</li>`;
    })
    .join("");
  const remaining = relevant.length - shown.length;
  return `<section class="match-events" aria-label="Lances da partida"><strong>Gols e ocorrências</strong><ul>${rows}</ul>${remaining ? `<small>+ ${remaining} lance(s) anterior(es)</small>` : ""}</section>`;
}

let timelineOpenId = "", timelineRows = [], timelineCursor = null, timelineMore = false;
let timelineStop = null, timelineLoading = false, timelineError = "", timelineRequest = 0;
let timelineAppliedSize = 20;
function configuredHistoryPageSize() {
  const size = Number(state.settings.historyPageSize ?? 20);
  return Number.isInteger(size) && size >= 1 && size <= 50 ? size : 20;
}
function closeTimeline() {
  timelineRequest++;
  timelineStop?.();
  timelineStop = null;
  timelineOpenId = "";
  timelineRows = [];
}
function timelineControl(m) {
  const toggle = `data-timeline-toggle="${esc(m.id)}"`;
  const open = timelineOpenId === m.id;
  return `<div class="match-timeline">${open
    ? `<section id="timeline-panel-${esc(m.id)}" aria-label="Lances anteriores da partida"><div class="arena-dialog-heading"><strong>Lances anteriores</strong><button type="button" class="arena-close-x" ${toggle} aria-expanded="true" aria-label="Fechar lances anteriores" title="Fechar lances anteriores">×</button></div>${timelineContent(m)}</section>`
    : `<button type="button" ${toggle} aria-expanded="false">Ver lances anteriores</button>`}</div>`;
}
function timelineContent(m) {
  const summaryOnly = !timelineRows.length && (m.publicEvents || []).length > 0;
  const rows = (summaryOnly ? m.publicEvents.slice(-configuredHistoryPageSize()).map((e,i) => ({...e,revision:i+1,stage:m.stage})) : timelineRows)
    .slice().sort((a,b) => b.revision-a.revision);
  return `<div class="toolbar"><button type="button" data-timeline-scroll="recent">↑ Recentes</button>
    <button type="button" data-timeline-scroll="older">↓ Anteriores</button>
    ${role === "admin" && !C.demo ? '<button type="button" data-timeline-publish>Publicar lances antigos</button>' : ""}</div>
    ${admin && role==="operator" ? `<p class="public-notice">${finalStatuses.includes(m.status)?"Partida encerrada: anulações exclusivas do administrador.":!(C.demo&&trainingMode)&&!cloud?.canCorrect?.(m.id)?"Anulações indisponíveis: peça ao administrador para conferir a permissão Histórico e anulações e a operação desta partida. Depois, feche e abra novamente Ver lances anteriores.":"Para anular, use Anular lance com motivo abaixo do registro. Se o lance já foi anulado, não poderá ser anulado novamente."}</p>`:""}
    <p role="status">${timelineError ? esc(timelineError) : timelineLoading ? "Carregando lances…" : rows.length + (summaryOnly ? " lance(s) do resumo recente. O histórico completo ainda precisa ser publicado pelo administrador." : " lance(s) carregado(s)")}</p>
    <div class="timeline-scroll" data-timeline-list tabindex="0" aria-label="Lista de lances, do mais recente para o mais antigo">
    ${rows.map(e => {
      const side = [0,1].includes(e.side) ? name([m.home,m.away][e.side]) : "";
      const label = e.type === "status" ? `Situação: ${e.from} → ${e.to}` :
        e.type === "etapa" ? `Etapa: ${e.to}` : e.type === "set" ? "Set encerrado" : eventLabel(e,m);
      return `<article class="timeline-event"><strong>${esc(label)}${side ? " · "+esc(side) : ""}</strong>
        ${e.type==="substituição" && e.from && e.to && m.roster?.length ? `<p>Sai: ${esc((m.roster||[]).find(p=>p.id===e.from)?.name||e.from)} · Entra: ${esc((m.roster||[]).find(p=>p.id===e.to)?.name||e.to)}</p>`:""}${e.playerName ? `<p>${esc(e.number ? e.number+" · " : "")}${esc(e.playerName)}</p>` : ""}
        <small>Etapa ${esc(e.stage)} · ${esc(e.at ? format(e.at?.toDate ? e.at.toDate().toISOString() : e.at) : "Horário não disponível no resumo")}</small>${e.reason?`<p>${esc(e.reason)}</p>`:""}${admin && (role==="admin" || ((e.operational || (C.demo&&trainingMode)) && ((C.demo&&trainingMode) || cloud?.canCorrect?.(m.id)) && !finalStatuses.includes(m.status))) && ["ponto","cartão amarelo","cartão vermelho","falta","substituição","tempo"].includes(e.type) && (e.type!=="ponto" || e.value>0) && !e.correctionOf && !timelineRows.some(row=>row.correctionOf===e.id)?`<p><button type="button" data-correct="${esc(e.id)}" data-correct-match="${esc(m.id)}">Anular lance com motivo</button></p>`:""}</article>`;
    }).join("") || '<p>Nenhum lance publicado neste histórico.</p>'}</div>
    <p class="muted">Até ${configuredHistoryPageSize()} lances por carregamento.</p>
    <p><button type="button" data-timeline-more ${timelineLoading || !timelineMore ? "disabled" : ""}>Carregar lances mais antigos</button></p>`;
}
function paintTimeline() {
  const panel = document.getElementById("timeline-panel-"+timelineOpenId);
  const match = state.matches.find(m => m.id === timelineOpenId);
  if (!panel || !match) return;
  const scroll = panel.querySelector("[data-timeline-list]")?.scrollTop || 0;
  panel.innerHTML = timelineContent(match);
  panel.querySelector("[data-timeline-list]").scrollTop = scroll;
}
function stopInvisibleTimeline() {
  if (timelineOpenId && !document.getElementById("timeline-panel-"+timelineOpenId)) closeTimeline();
}
document.addEventListener("click", async event => {
  const button = event.target.closest("[data-timeline-toggle],[data-timeline-scroll],[data-timeline-more],[data-timeline-publish]");
  if (!button) return;
  try {
    if (button.dataset.timelineToggle) {
      const matchId = button.dataset.timelineToggle;
      const previous = timelineOpenId;
      closeTimeline();
      if (previous === matchId) { render(); return; }
      const match = state.matches.find(m => m.id === matchId);
      if (!match) return;
      timelineOpenId = matchId;
      timelineAppliedSize = configuredHistoryPageSize();
      timelineRows = [];
      timelineCursor = null;
      timelineMore = false;
      timelineError = "";
      timelineLoading = !C.demo;
      render();
      if (C.demo) {
        timelineRows = (match.events || match.publicEvents || []).map((e,i) => ({...e,revision:i+1}));
        timelineLoading = false;
        paintTimeline();
        return;
      }
      const request = timelineRequest;
      let publishingOld = role === "admin";
      timelineStop = cloud.watchTimeline(matchId, page => {
        if (request !== timelineRequest) return;
        const known = new Map(timelineRows.map(row => [row.id,row]));
        for (const row of page.rows) known.set(row.id,row);
        timelineRows = [...known.values()];
        if (!timelineCursor) {timelineCursor=page.cursor;timelineMore=page.more;}
        timelineLoading = publishingOld;
        timelineError = "";
        paintTimeline();
      }, error => {
        if (request !== timelineRequest) return;
        timelineLoading = false;
        timelineError = "Não foi possível carregar os lances: "+error.message;
        paintTimeline();
      });
      if (publishingOld) {
        try {
          const count = await cloud.publishTimeline(matchId);
          if (request === timelineRequest && count) toast(count+" lance(s) antigo(s) publicado(s).");
        } finally {
          publishingOld = false;
          if (request === timelineRequest) {timelineLoading=false;paintTimeline();}
        }
      }
      return;
    }
    const panel = document.getElementById("timeline-panel-"+timelineOpenId);
    if (!panel) return;
    if (button.dataset.timelineScroll) {
      const list = panel.querySelector("[data-timeline-list]");
      list.scrollTo({top:button.dataset.timelineScroll === "recent" ? 0 : list.scrollHeight,
        behavior:preferences.motion ? "auto" : "smooth"});
      return;
    }
    if (timelineLoading) return;
    const request = timelineRequest, matchId = timelineOpenId;
    timelineLoading = true;
    paintTimeline();
    try {
      if (button.hasAttribute("data-timeline-publish")) {
        const count = await cloud.publishTimeline(matchId);
        if (request !== timelineRequest) return;
        toast(count ? count+" lance(s) antigo(s) publicado(s)." : "O histórico já está publicado. Nenhum lance adicional encontrado.");
      } else if (timelineMore && timelineCursor) {
        const page = await cloud.loadTimeline(matchId,timelineCursor);
        if (request !== timelineRequest) return;
        const known = new Map(timelineRows.map(row => [row.id,row]));
        for (const row of page.rows) known.set(row.id,row);
        timelineRows = [...known.values()];
        timelineCursor = page.cursor;
        timelineMore = page.more;
      }
    } finally {
      if (request === timelineRequest) { timelineLoading = false; paintTimeline(); }
    }
  } catch (error) {
    timelineLoading = false;
    timelineError = error.message;
    paintTimeline();
    toast(error.message,true);
  }
});

function field(label, name, type = "text", extra = "") {
  // Senhas nunca entram na cópia de formulários, mesmo quando visíveis.
  if (type === "password") {
    const id = "credential-" + name;
    return `<div class="password-field"><label for="${esc(id)}">${label}</label><div class="password-control"><input id="${esc(id)}" name="${esc(name)}" type="password" data-private-password ${extra}><button type="button" data-toggle-password aria-controls="${esc(id)}" aria-pressed="false" aria-label="Mostrar ${esc(label.toLowerCase())}">${passwordEye(false)}<span>Mostrar</span></button></div></div>`;
  }
  return `<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
}
function matchSideOptions(match) {
  return options([0, 1], side => side, side => name([match.home, match.away][side]));
}

function matchPlayerOptions(match, side, placeholder) {
  return '<option value="">' + placeholder + '</option>' +
    options(match.roster.filter(player => player.team === [match.home, match.away][side]),
      player => player.id, player => player.number + " • " + player.name);
}

function select(label, name, opts) {
  return `<label>${label}<select name="${name}" ${name === "player" ? "" : "required"}>${opts}</select></label>`;
}
function data(form) {
  return Object.fromEntries(new FormData(form));
}
function table(headers, rows, searchable = true) {
  const controls = searchable && rows.length > 1 ? tableQueryControls(headers,rows.length) : "";
  return `<div${controls ? ' data-table-query' : ""}>${controls}<div class="tablewrap"><table><thead><tr>${headers.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div></div>`;
}
function tableQueryControls(headers,count) {
  const columns = headers.map((label,index) => label === "Ação" || label === "Ações" ? "" : `<option value="${index}">${esc(label)}</option>`).join("");
  return `<div class="list-controls noprint">
    <label>Buscar nesta tabela<span class="arena-table-search-field"><span class="arena-table-search-icon" aria-hidden="true">${arenaIcon("search")}</span><input type="search" data-table-query-input></span></label>
    <label>Coluna<select data-table-query-column><option value="">Todas na busca</option>${columns}</select></label>
    <label>Ordenação<select data-table-query-order><option value="">Ordem original</option><option value="az">A–Z / crescente</option><option value="za">Z–A / decrescente</option></select></label>
    <button type="button" data-table-query-clear>Limpar</button>
    <span data-table-query-count role="status">${count} de ${count} linhas</span>
  </div>`;
}
function updateTableQuery(control, reset = false) {
  const wrapper = control.closest("[data-table-query]");
  const input = wrapper.querySelector("[data-table-query-input]");
  const column = wrapper.querySelector("[data-table-query-column]");
  const order = wrapper.querySelector("[data-table-query-order]");
  if (reset) input.value = column.value = order.value = "";
  const table = wrapper.querySelector("table");
  const headings = [...table.tHead.rows[0].cells];
  const firstColumn = headings.findIndex(heading => /^(nome|equipe|campeonato|jogador|participante|pessoa)/i.test(heading.textContent));
  const sortColumn = column.value === "" ? Math.max(0,firstColumn) : Number(column.value);
  const body = table.tBodies[0];
  const rows = [...body.rows];
  const query = searchText(input.value);
  let count = 0;
  rows.forEach((row,index) => {
    row.dataset.originalRow ??= index;
    const text = column.value === "" ? [...row.cells].map(cell => cell.textContent).join(" ") : row.cells[Number(column.value)]?.textContent;
    row.hidden = !searchText(text).includes(query);
    if (!row.hidden) count++;
  });
  const direction = order.value === "za" ? -1 : 1;
  rows.sort((a,b) => {
    const original = Number(a.dataset.originalRow) - Number(b.dataset.originalRow);
    if (!order.value) return original;
    const left = a.cells[sortColumn]?.textContent.trim() || "";
    const right = b.cells[sortColumn]?.textContent.trim() || "";
    if (!left || !right) return Number(!left) - Number(!right) || original;
    const numeric = /^-?\d+$/;
    const comparison = numeric.test(left) && numeric.test(right)
      ? Number(left) - Number(right)
      : left.localeCompare(right,"pt-BR",{numeric:true,sensitivity:"base"});
    return direction * comparison || original;
  });
  body.append(...rows);
  wrapper.querySelector("[data-table-query-count]").textContent = `${count} de ${rows.length} linhas`;
}
document.addEventListener("input", event => {
  if (event.target.matches("[data-table-query-input]")) updateTableQuery(event.target);
});
document.addEventListener("change", event => {
  if (event.target.matches("[data-table-query-column],[data-table-query-order]")) updateTableQuery(event.target);
});
document.addEventListener("click", event => {
  const clear = event.target.closest("[data-table-query-clear]");
  if (clear) updateTableQuery(clear,true);
});
const tr = (values) =>
  `<tr>${values.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`;
function empty(text) {
  return `<div class="empty">${text}</div>`;
}
// 1 — Conexão. Demonstração não exige login e NÃO protege os dados locais.
async function boot() {
  setConnectionStatus(C.demo?"DEMONSTRAÇÃO LOCAL":"conectando");
  if (C.demo) {
    try {
      state = JSON.parse(localStorage.getItem(key)) || (trainingMode ? trainingSeed() : D.fresh());
      if (trainingMode) trainingStore(state);
    } catch {
      toast(
        "Dados locais inválidos. Limpe o armazenamento para reiniciar.",
        true,
      );
    }
    state = publicEditionState(state);
    role = "admin";
    if (trainingMode) setConnectionStatus("DEMONSTRAÇÃO ISOLADA");
    render();
    window.addEventListener("storage", (e) => {
      if (e.key === key) {
        state = publicEditionState(e.newValue ? JSON.parse(e.newValue) : (trainingMode ? trainingSeed() : D.fresh()));
        render();
      }
    });
    return;
  }
  render();
  try {
    const { connectSpark } = await import("./spark-store.js?v=placar-flutuante-1");
    cloud = await connectSpark({
      config: C,
      privateView: admin,
      onData: (s) => {
        testRawState = publicEditionState(s);
        state = activeSportsState(testRawState);
        refresh();
      },
      onSession: (u, r, access = {}) => {
        closeTimeline();
        if(user?.uid!==u?.uid || r!=="admin"){systemCheckAbort?.abort();systemCheckReport=null;}
        accessStatus = access.status || "loading";
        if(user?.uid!==u?.uid || r!=="admin"){credentialRows=[];credentialLoaded=false;testSelection.clear();testPlan=null;testBackup=false;}
        if (user?.uid !== u?.uid || role !== r) favoriteCounts = null;
        user = u;
        if (admin && !["admin","operator"].includes(r)) {
          stopPublicAudience?.();
          stopPublicAudience = null;
          clearTimeout(audienceWindowTimer);
        }
        role = r;
        if (admin && ["admin","operator"].includes(role)) void refreshPublicAudience();
        operatorPermissions = Array.isArray(access.permissions)?access.permissions:[];
        operatorEditions = Array.isArray(access.followedEditions) ? access.followedEditions : [];
        operatorChampionships = Array.isArray(access.operatedChampionships) ? access.operatedChampionships : [];
        listFilters.matches.edition = "";
        listFilters.matches.team = "";
        render();
      },
      onError: (e) => toast(admin?e.message:"Não foi possível atualizar os resultados. Confira a conexão.", true),
      onConnection: setConnectionStatus,
    });
    void pingAudience();
    void refreshPublicAudience();
    render();
  } catch (e) {
    setConnectionStatus("conexão indisponível");
    toast(admin?"Não foi possível conectar: " + e.message:"Não foi possível carregar os resultados. Tente novamente em instantes.", true);
  }
}
async function dispatch(a) {
  if (a.type === "clock" && a.command === "iniciar") {
    const match = state.matches.find(item => item.id === a.matchId);
    if (match && addedClock(match).waiting && !match.clock?.running)
      a = {...a,command:"iniciar-acrescimos"};
    else if (match && clockStatus(match) === "TEMPO ESGOTADO")
      throw Error("Tempo esgotado. Ajuste o relógio ou decida a próxima etapa antes de iniciar.");
  }
  if (busy) throw Error("Aguarde a operação anterior.");
  if(["matchRosterAdd","matchRosterNote"].includes(a.type)&&!canManageRosters())throw Error("A organização precisa incluir o jogador no elenco da partida.");
  if (a.type === "notes" && role !== "admin") {
    throw Error("Somente o administrador pode editar as observações da súmula.");
  }
  busy = true;
  app.querySelectorAll("button").forEach((b) => (b.disabled = true));
  try {
    if (C.demo) {
      if (trainingMode && role === "operator" && !((canManageRosters()&&(["team","player"].includes(a.type)||(a.type==="import"&&["team","player"].includes(a.kind))))||(canCreateMatches()&&a.type==="match"&&!a.data?.id)||(canManageChampionships()&&a.type==="championship")) && ["team","player","match","settings","import","championship","championshipLink","teamArchive"].includes(a.type)) throw Error("Esta ação é do administrador na simulação. Troque o perfil para treinar essa função.");
      const latest = JSON.parse(localStorage.getItem(key)) || D.fresh();
      if (!["team", "player", "match", "settings", "import", "championship","teamArchive","playerArchive"].includes(a.type)) {
        const old = latest.matches.find((m) => m.id === a.matchId);
        if (!old) throw Error("Partida não encontrada.");
        const current = {
          ...old,
          score: D.score(old),
          rosterTeams:
            old.rosterTeams ||
            Object.fromEntries(old.roster.map((p) => [p.id, p.team])),
        };
        if (
          a.type === "correct" &&
          old.events.some((e) => e.correctionOf === a.eventId)
        )
          throw Error("Ponto já estornado.");
        const original =
          a.type === "correct"
            ? {
                entity: "matches",
                target: old.id,
                detail: old.events.find((e) => e.id === a.eventId),
              }
            : null;
        const publicId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
        const r = M.applyMatch(current, { ...a, rosterPlayer:a.type==="matchRosterAdd"?state.players.find(p=>p.id===a.playerId):null, administrative:role==="admin", publicId, championship: a.championshipId ? (latest.championships || []).find((c) => c.id === a.championshipId) : null }, original),
          event = {
            ...r.detail,
            id: publicId,
            actor: "demo",
            at: new Date().toISOString(),
            gameMs: M.elapsed(r.match),
          };
        const updated = { ...r.match, events: [...old.events, event] };
        latest.matches[latest.matches.findIndex((m) => m.id === old.id)] =
          updated;
        state = latest;
      } else {
        if(a.type==="playerArchive"){
          if(role!=="admin")throw Error("Somente o administrador pode remover jogadores.");
          const reason=String(a.reason||"").trim();
          if(reason.length<5||reason.length>500)throw Error("Informe o motivo (5 a 500 caracteres).");
          state={...latest,players:latest.players.filter(p=>p.id!==a.playerId||p.team!==a.teamId)};
        }else state = D.reduce(latest, a, "demo");
        if(["team","player","teamArchive"].includes(a.type)){
          const entity=a.type==="player"?"players":"teams",target=a.teamId||a.data?.id||state[entity].at(-1)?.id;
          state.teamLocalAudit=state.teamLocalAudit||[];state.teamLocalAudit.push({ID:crypto.randomUUID?crypto.randomUUID():"local-"+Date.now()+"-"+Math.random().toString(36).slice(2),entity,target,actor:"demonstração",at:new Date().toISOString(),before:latest[entity].find(r=>r.id===target)||null,after:state[entity].find(r=>r.id===target),detail:{type:a.type==="teamArchive"?(a.archived?"arquivamento":"reativação"):"cadastro / edição",reason:a.reason||"",text:"Alteração na demonstração"}});
        }
        if (a.type === "match") {
          const m = state.matches[state.matches.length - 1];
          m.clock = M.emptyClock();
          m.publicNotice = "";
        }
      }
      trainingMode ? trainingStore(state) : localStorage.setItem(key, JSON.stringify(state));
    } else {
      if (!cloud) throw Error("Aguarde a conexão com o Firebase.");
      const savedClock = await cloud.send(a);
      if (savedClock?.endedMatch) {
        const ended = savedClock.endedMatch;
        const match = state.matches.find(item => item.id === a.matchId);
        if (match && (match._revision ?? 0) <= ended._revision) {
          Object.assign(match, {status:ended.status, clock:ended.clock,
            publicNotice:ended.publicNotice, score:ended.score, sets:ended.sets,
            stage:ended.stage, _revision:ended._revision});
        }
        toast(savedClock.alreadyEnded ? "A partida já estava encerrada no servidor." : "Partida encerrada.");
        return;
      }
      if (a.type === "clock" && a.command === "ajustar" && savedClock) {
        const match = state.matches.find((item) => item.id === a.matchId);
        if (match && (match._revision ?? 0) < savedClock.revision) {
          match.clock = savedClock.clock;
          if(savedClock.addedTime)match.addedTime=savedClock.addedTime;else delete match.addedTime;
        }
      }
    }
    toast("Registro salvo.");
    if (C.demo) render();
  } catch (e) {
    toast(e.message, true);
    throw e;
  } finally {
    busy = false;
    render();
  }
}
// 2 — Visualização e navegação.
function canChangePublicVisibility(match) {
  if (!admin || !cloud || C.demo || !match || match.testData || match.clock?.running) return false;
  const eligible = finalStatuses.includes(match.status) || ["Agendada","Adiada"].includes(match.status);
  return eligible && (role === "admin" || (!match.publicHidden && operatorPermissions.includes("hidePublicGames") && cloud.canOperate(match.id)));
}
function publicVisibilityButton(match) {
  return canChangePublicVisibility(match)
    ? `<button type="button" data-public-visibility="${esc(match.id)}">${match.publicHidden ? "Publicar novamente" : "Ocultar do painel público"}</button>`
    : "";
}
document.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-public-visibility]");
  if (!control) return;
  const match = state.matches.find((item) => item.id === control.dataset.publicVisibility);
  if (!canChangePublicVisibility(match)) return;
  const hidden = !match.publicHidden;
  const description = name(match.home) + " × " + name(match.away);
  const question = hidden
    ? "Ocultar " + description + " do painel público? A súmula e o histórico interno serão preservados."
    : "Publicar novamente o resultado de " + description + "?";
  if (!confirm(question)) return;
  control.disabled = true;
  try {
    await dispatch({type:"matchVisibility", matchId:match.id, hidden});
    toast(hidden ? "Partida ocultada do painel público." : "Partida republicada.");
  } catch (error) {
    toast(error.message, true);
  } finally {
    control.disabled = false;
  }
});
function matchSportLabel(match) {
  return String(match.sport || "").trim() || "A definir";
}

function matchCardDetails(match) {
  const edition = match.championshipId && state.championships?.find(item => item.id === match.championshipId);
  const phase = matchPhase(match);
  const details = [
    ["Campeonato", match.competition || (edition ? championshipTitle(edition) : "Partida avulsa")],
    ["Categoria", edition?.category],
    ["Fase", phase?.phase],
    ["Grupo / chave", phase?.group],
    ["Rodada", phase?.round],
    ["Data e horário", match.date ? format(match.date) : "A definir"],
    ["Local", match.place || "A definir"]
  ];
  return `<dl class="arena-match-details">${details.filter(([, value]) => value).map(([label, value]) =>
    `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`
  ).join("")}</dl>`;
}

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
 const date = new Date(match.date);
 return match.status === "Agendada" && Number.isFinite(date.getTime()) && date.getTime() > Date.now() ? date : null;
}
const arenaReminderMarkKey = "arena-lembretes-marcados-v1";
function arenaReminderMarks() {
 try {
  const saved = JSON.parse(localStorage.getItem(arenaReminderMarkKey) || "[]");
  return new Set(Array.isArray(saved) ? saved : []);
 } catch { return new Set(); }
}
function arenaCalendarButton(match) {
 const marked = arenaReminderMarks().has(match.id);
 return arenaCalendarStart(match)
  ? `<button type="button" class="arena-icon-action" data-arena-calendar="${esc(match.id)}" data-reminder-marked="${marked}">${arenaIcon("reminderBell")}<span>${marked ? "Lembrete marcado" : "Lembrar deste jogo"}</span></button>`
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
    <select name="minutes">${arenaReminderOptions()}</select>
   </label>
   <p>Marque o jogo neste navegador. Para receber um aviso, baixe o arquivo e salve no seu calendário. Se desmarcar aqui, retire também o evento que já salvou no calendário.</p>
   <p data-calendar-feedback role="status"></p>
   <div class="toolbar"><button type="submit" class="primary">Baixar para o calendário</button><button type="button" data-calendar-mark>${arenaReminderMarks().has(match.id) ? "Desmarcar no Arena" : "Marcar no Arena"}</button><button type="button" data-calendar-close>Fechar</button></div>
  </form>`;
 dialog.querySelector("[data-calendar-detail]").textContent = `${team(match.home).name} × ${team(match.away).name} · ${format(match.date)}`;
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
  const points = D.score(m),
    sc = gameResult(m),
    a = standby ? {name:"Sem equipe",short:"—"} : team(m.home),
    b = standby ? a : team(m.away),
    isLive = m.status === "Ao vivo",
    isFinished = ["Encerrada", "Homologada"].includes(m.status);
  const notice = matchNotices.get(m.id);
  const liveBall = isLive ? '<span class="arena-live-ball" aria-hidden="true">⚽</span>' : "";
  const animationOffset = notice ? Date.now() - notice.started : 0;
  const teamScore = (teamData, side) => {
    const activeNotice = isLive && notice?.side === side ? notice : null;
    const goal = activeNotice?.kind === "goal" && animationOffset < 950;
    return `<div class="arena-score-team">${activeNotice
      ? `<span class="arena-match-notice" data-notice="${activeNotice.kind}" role="status">${activeNotice.label}</span>` : ""}
      <div class="arena-score-identity">${teamData.badge ? badge(teamData) : ""}${matchTeamIdentity(m, side === 0 ? m.home : m.away, standby)}</div>
      <strong class="arena-score-number${goal ? " arena-score-goal" : ""}"${goal ? ` style="--arena-goal-delay:-${animationOffset}ms"` : ""}>
        <span class="arena-score-value">${sc[side]}</span>${goal ? '<span class="arena-goal-ball" aria-hidden="true">⚽</span>' : ""}
      </strong></div>`;
  };
  const result = isFinished ? (sc[0] === sc[1] ? "Resultado final: empate" :
    "Vencedor: " + (sc[0] > sc[1] ? a.name : b.name)) : "";
  return `<article id="match-card-${esc(m.id)}" class="card match-card ${isLive ? "is-live" : ""}"><div class="match-top"><strong class="arena-match-sport">Modalidade · ${esc(matchSportLabel(m))}</strong><span class="status ${isLive ? "live" : isFinished ? "is-finished" : ""}" ${isLive ? 'aria-label="Partida ao vivo"' : ""}>${isLive ? '<span class="live-status-dot" aria-hidden="true"></span>' : ""}${esc(m.status === "Agendada" && Number.isFinite(Date.parse(m.date)) && Date.parse(m.date) <= Date.now() ? "Horário passou" : m.status)}</span></div>${standby ? '<p class="competition-name">Partida avulsa</p>' : matchCardDetails(m)}${!standby && visibleArenaPublicMatch(m) && arenaCalendarStart(m) ? `<div class="arena-card-reminder">${arenaCalendarButton(m)}</div>` : ""}<div class="score arena-team-scoreboard">${teamScore(a, 0)}<div class="arena-score-center">${liveBall}<span class="arena-score-separator" aria-hidden="true">×</span></div>${teamScore(b, 1)}</div><div class="arena-match-outcome">${result ? `<p class="arena-match-result">${esc(result)}</p>` : ""}</div><div class="arena-match-clock">${clockMarkup(m)}</div><div class="stage-line">Etapa: ${esc(m.stage)} ${matchSportLabel(m).startsWith("Vôlei") ? " • Pontos do set: " + points.join(" × ") : ""}</div><div class="arena-match-events">${m.sets.length ? '<p class="muted">Parciais: ' + m.sets.map((s) => s.score.join("–")).join(" / ") + "</p>" : ""}${matchEventSummary(m)}</div><div class="arena-match-actions">${standby?"":timelineControl(m)}${m.publicNotice ? `<div class="public-notice"><strong>${["Pausada", "Suspensa", "Adiada", "Cancelada"].includes(m.status) ? "Informação da partida" : "Aviso da organização"}</strong><p>${esc(m.publicNotice)}</p></div>` : ""}${standby ? '<p class="match-meta">Data e local a definir</p>' : ""}<div class="match-bottom">${!admin&&!standby&&visibleArenaPublicMatch(m)?`<div class="toolbar">${publicArea==="match"?"":`<a class="button" href="${esc(arenaPublicLink("",publicEdition,m.id))}">Ver ficha da partida</a>`}${publicFollowButton("match",m.id)}</div>`:""}${button && (role === "admin" || (trainingMode && role === "operator" && !operatorPermissions.includes("gamesView")) || cloud?.canOperate(m.id)) ? `<button type="button" class="primary" data-open="${esc(m.id)}">${finalStatuses.includes(m.status) ? "Ver detalhes" : "Operar partida"} →</button>` : ""}${button && canChangePublicVisibility(m) ? `<details><summary>Mais ações</summary>${publicVisibilityButton(m)}</details>` : ""}<span class="brand-signature">WagnerBIZZA</span></div></div></article>`;
}

function liveStatusPanel(context) {
  const active = state.matches.filter((match) => ["Ao vivo", "Pausada", "Suspensa"].includes(match.status))
    .sort((a, b) => (a.status === "Ao vivo" ? 0 : 1) - (b.status === "Ao vivo" ? 0 : 1) || a.date.localeCompare(b.date));
  const upcoming = state.matches.filter((match) => arenaCalendarStart(match) && (context === "admin" || visibleArenaPublicMatch(match)))
    .slice().sort((a, b) => a.date.localeCompare(b.date))[0];
  const liveCount = active.filter((match) => match.status === "Ao vivo").length;
  const accessibleActive = context !== "admin" || role === "admin" ? active : active.filter((match) => cloud?.canOperate(match.id));
  const restrictedOperator = context === "admin" && role === "operator" && !active.length && !upcoming;
  const statusText = restrictedOperator ? "Nenhum jogo disponível para esta conta" : liveCount
    ? `${liveCount} jogo${liveCount === 1 ? "" : "s"} ao vivo agora`
    : active.length
      ? `Nenhum jogo ao vivo • ${active.length} interrompido${active.length === 1 ? "" : "s"}`
      : "Nenhum jogo ao vivo no momento";
  const detail = restrictedOperator
    ? "O administrador define as partidas para operar e os campeonatos para acompanhar."
    : upcoming
    ? `Próxima na agenda · ${esc(matchSportLabel(upcoming))} · ${esc(name(upcoming.home))} × ${esc(name(upcoming.away))}${upcoming.date ? " · " + esc(format(upcoming.date)) : ""}${upcoming.place ? " · " + esc(upcoming.place) : ""}`
    : active.length || liveCount
      ? "Confira a situação e os controles da partida."
      : "Não há partidas em andamento ou programadas.";
  const jumpButtons = accessibleActive.map((match) => {
    const attribute = context === "admin" ? `data-live-jump="${esc(match.id)}"` : `data-public-live-jump="${esc(match.id)}"`;
    return `<button type="button" class="live-jump-button" ${attribute}><span>${esc(name(match.home))} × ${esc(name(match.away))}</span><small>${esc(match.status)} • ${esc(matchSportLabel(match))}</small></button>`;
  }).join("");
  const fallback = context === "admin"
    ? '<button type="button" class="live-status-action" data-section="matches">Ver partidas</button>'
    : `<button type="button" class="live-status-action" data-public-area="${upcoming ? "schedule" : "live"}">${upcoming ? "Abrir agenda" : "Ver jogos ao vivo"}</button>`;
  return `<section class="live-status-panel ${liveCount ? "has-live-games" : "no-live-games"}" aria-label="Situação dos jogos"><div class="live-status-copy"><span class="live-status-indicator" aria-hidden="true"><span class="live-status-dot"></span></span><div><h2>${esc(statusText)}</h2><p>${detail}</p></div></div><div class="live-status-actions">${jumpButtons || fallback}</div></section>`;
}

function render() {
  const openOverviewTools = app.querySelector(".arena-overview-preferences")?.open;
  const openOverviewShortcutEditor = !!app.querySelector(".arena-overview-preferences [data-shortcut-editor]");
  const openOperationTools = app.querySelector(".arena-op-settings")?.open;
  const openMatchDetails = app.querySelector(".arena-op-match-details")?.open;
  updateMatchNotices();
  if (timelineOpenId && timelineAppliedSize !== configuredHistoryPageSize()) closeTimeline();
  resetTeamProfileContext();
  resetRemovedContext();
  hideContextHelp();
  document.documentElement.style.setProperty("--accent", trainingMode ? trainingBrand().color : state.settings.color);
  document.title = systemDisplayName()+" — "+(admin?panelDisplayName():"Jogos e Resultados");
  renderBrandAndIdentity();
  syncArenaLayout();
  document.body.classList.toggle("report-mode", admin && ["matchSheets","reports","auditReports"].includes(section));
  $("#logout")?.classList.toggle("hidden", C.demo || !user);
  if (admin && !C.demo && (!user || !role)) {
    syncPersonalTools();
    app.innerHTML = accessView();
    syncMural();syncExternalSports();
    closeTimeline();
    if (accessBusy) app.querySelectorAll("button").forEach((b) => b.disabled = true);
    return;
  }
  if (!admin) {
    const muralScroll = app.querySelector(".arena-mural-scroll")?.scrollTop || 0;
    const searchFocused = document.activeElement?.id === "publicMatchSearch";
    const searchEnd = searchFocused ? document.activeElement.selectionEnd : null;
    const searchStart = searchFocused ? document.activeElement.selectionStart : null;
    app.innerHTML = publicPageHTML();
    if (searchFocused) {
      const search = $("#publicMatchSearch");
      search.focus({preventScroll:true});
      search.setSelectionRange(searchStart, searchEnd);
    }
    const organization = document.querySelector('header a[href*="painel.html"]');
    if (!C.demo && organization) {
      const markup = shareEditionControls(publicEdition);
      const share = organization.parentElement.querySelector(".arena-share-action");
      if (!share) organization.insertAdjacentHTML("beforebegin", markup);
      else if (Boolean(share.querySelector("[data-qr-logo]")) !== Boolean(state.settings.logo) && !share.open) share.outerHTML = markup;
    }
    syncMural();syncExternalSports();
    app.querySelector(".arena-mural-scroll")?.scrollTo(0, muralScroll);
    $("#filter").value = publicFilter;
    if (state.settings.banner)
      $("#hero").style.backgroundImage =
        `linear-gradient(90deg,#0c1014ed,#0c1014b0),url("${encodeURI(state.settings.banner).replace(/"/g, "%22")}")`;
    stopInvisibleTimeline();
    return;
  }
  // Uma sessão rebaixada ou trocada não mantém uma aba administrativa aberta.
  if (role !== "admin" && !["overview", "matches", "operation", "reportCenter", "audience", "account", "documentation", "qrCodes", "profiles", "preferences", ...(canManageRosters()?["teams","players","coachingStaff","imports"]:[]), ...(canManageChampionships()?["championships"]:[]), ...(canPrepareRegistrationSheets()?["registrationSheets","imageAuthorization"]:[]), ...(canCreateMatches()?["createMatch"]:[]), ...(canManageMural()?["mural"]:[]),...(canManageExternal()?["externalSports"]:[]),...(canAdjustBars()?["audienceAppearance"]:[])].includes(section)) {
    section = "overview";
    selected = "";
  }
  if (selected && !state.matches.some((m) => m.id === selected)) selected = "";
  const sections = [
    ["overview", "Início"],
    ["audience", "Acompanhamento"],
    ["audienceAppearance","Aparência do contador"],
    ["audienceFavorites","Favoritas da torcida"],
    ...(canManageMural()?[["mural","Mural de recados"]]:[]),
    ...(role==="admin"?[["publicWeather","Previsão do tempo"],["publicLive","Jogos ao vivo"],["publicTeamsArea","Equipes"],["participantGallery","Galeria de participantes"]]:[]),
    ...(canManageExternal()?[["externalSports","Acompanhe jogos e notícias"]]:[]),
    ["championships", "Campeonatos"],
    ["standings", "Classificação"],
    ["teams", "Equipes"],
    ["coachingStaff", "Comissões técnicas"],
    ["players", "Jogadores"],
    ["createMatch", "Cadastrar partida"],
    ["matches", "Jogos"],
    ["operation", "Cabine de Operação"],
    ["matchSheets", "Súmulas"],
    ["reportCenter", "Central de Relatórios"],
    ["reports", "Relatórios esportivos"],
    ["auditReports", "Relatório geral"],
    ["certificates", "Certificados"],
    ["cleanup", "Limpeza de testes"],
    ["systemCheck", "Verificar sistema"],
    ["testData", "Lixeira de registros"],
    ["credentials", "Credenciais de eventos"],
    ["settings", "Configurações"],
    ["qrCodes", "QR codes e links"],
    ["profiles", "Trocar perfil / conta"],
    ["preferences", "Configurações pessoais"],
    ["registrationSheets", "Fichas de inscrição"],
    ["imageAuthorization","Termo de uso de imagem"],
    ["accessHistory", "Histórico de permissões"],
    ["users", "Permissões"],
    ["account", "Minha conta"],
    ["documentation", "Backups e suporte"],
    ["monitor", "Operadores e partidas"],
    ["imports", "Importar"],
  ];
  const muralForm=canManageMural()&&section==="mural"&&muralScope===role+":"+user?.uid?$("#arenaMuralForm"):null;
  const muralConfig=muralForm?$("#arenaMuralSettings")?.closest("details"):null;
  const pageControls = arenaPageControls();
  const weatherBar = document.querySelector(".arena-weather-card");
  weatherBar?.remove();
  const heading = `<div class="sectionhead admin-heading noprint" data-custom-area="title:${esc(section)}"><div><span class="tag">${esc(panelDisplayName())}</span><h1 tabindex="-1">${esc(selected && isOperationSection() ? "Operação de partida" : sections.find(([id])=>id===section)?.[1] || "Visão geral")}</h1><p class="muted">${esc(navigationDescriptions[section]?.description || "Organize o evento e acompanhe os jogos.")}</p><p class="arena-bar-settings-hint">Para ajustar uma barra, clique com o botão direito, mantenha o dedo pressionado no celular ou use Shift+F10 com a barra em foco.</p></div>${C.demo ? '<span class="status">Demonstração</span>' : ""}${["admin","operator"].includes(role)?'<button type="button" data-organize-panel-bars>Organizar barras</button>':""}${gameBarSettingsButton("title:"+section)}</div>`;
  const liveSummary = section==="overview"?`${accountPendingBanner()}<div class="noprint" data-panel-live>${liveStatusPanel("admin")}</div>`:"";
  app.innerHTML = `${workspaceNavigation(sections)}${heading}${liveSummary}${floatingGameClock()}
    ${pageControls}${locationTrail()}${workspaceTools()}
    ${audienceMonitorBar()}${externalGamesBar()}${section==="overview"?muralQuickBar():""}
    <div id="view">${role==="operator" && section==="overview"?operatorStartPanel():""}${view()}</div>${relatedArenaScreens()}`;
  if (weatherBar) {
    panelBarDefaults.delete(weatherBar);
    app.querySelector(".admin-heading").before(weatherBar);
  }
  applyPanelBarOrder();
  if(muralForm)$("#arenaMuralForm")?.replaceWith(muralForm);
  if(muralConfig)$("#arenaMuralSettings")?.closest("details").replaceWith(muralConfig);
  syncMural();syncExternalSports();
  audienceMonitorObserver?.disconnect();
  const audienceMonitor = app.querySelector(".arena-audience-monitor");
  if (audienceMonitor) audienceMonitorObserver?.observe(audienceMonitor);
  syncAudienceMonitorOffset();
  if (section === "audience") void refreshAudience();
  const overviewTools = app.querySelector(".arena-overview-preferences");
  if (openOverviewTools && overviewTools) overviewTools.open = true;
  if (openOverviewShortcutEditor && overviewTools) showShortcutEditor();
  const playerForm = $("#player");
  const editingPlayer = playerForm && state.players.find(row=>row.id===editedPlayerId);
  if (editingPlayer) for (const key of ["id","name","team","number","position","className","reserve"]) {
    playerForm.elements[key==="id"?"recordId":key].value = String(editingPlayer[key] ?? "");
  }
  window.ArenaOperation?.restoreSyncStatus?.(app);
  if (openOperationTools && app.querySelector(".arena-op-settings")) app.querySelector(".arena-op-settings").open=true;
  if (openMatchDetails && app.querySelector(".arena-op-match-details")) app.querySelector(".arena-op-match-details").open=true;
  syncPersonalTools();
  const permissionsForm = app.querySelector("#access-user");
  if (permissionsForm) updateOperationSummary(permissionsForm);
  stopInvisibleTimeline();
  applyArenaDrawer();
  if(section==="qrCodes")renderQRPreviews();
  if (busy || accessBusy) app.querySelectorAll("button").forEach((b) => (b.disabled = true));
  if (["matchSheets","reports"].includes(section) && $("[name=reportMatch]")) {
    $("[name=reportMatch]").value = reportFilter;
    $("#reportOutput").innerHTML = section==="matchSheets"
      ? documentMatches().map(reportMatch).join("")
      : sportsReportPreview() + sportsDetailScreen();
  }
}
const externalSportsConfig={
 scores:{permission:"externalScores",label:"Placares externos"},
 news:{permission:"externalNews",label:"Notícias esportivas externas"}
};
let audienceAppearance={size:24,seconds:5,motion:true};
let externalScoreOffset=0;
let externalMiniSettings={},externalSports={},externalSportsScope="",externalSportsStops=[],externalScoresRequest,externalScoresData;
const canEditExternal=kind=>!C.demo&&(role==="admin"||(role==="operator"&&operatorPermissions.includes(externalSportsConfig[kind].permission)));
const externalAuthorizationOptions=[
 ...Object.values(externalSportsConfig).map(item=>({...item,label:"Publicar "+item.label.toLowerCase()})),
 {permission:"configureExternalMini",label:"Configurar mini placar e janela flutuante"}
];
const canConfigureExternalMini=()=>!C.demo&&(role==="admin"||(role==="operator"&&operatorPermissions.includes("configureExternalMini")));
const canManageExternal=()=>canConfigureExternalMini()||Object.keys(externalSportsConfig).some(canEditExternal);
function externalSportsPanel(manage){
 if(C.demo||manage&&!canManageExternal())return "";
 return `<section class="${manage?"card":"arena-mural-external"}" data-external-sports="${manage?"manage":"public"}" ${manage?"":"hidden"}></section>`;
}
function externalMiniMinute(minute,extra){
 if(!Number.isInteger(minute))return "";
 return minute+(Number.isInteger(extra)&&extra>0?"+"+extra:"")+"′";
}
function updateExternalMiniEvents(section,events){
 let box=section.querySelector(".arena-mini-events");
 if(!box){
  box=document.createElement("details");
  box.className="arena-mini-events";
  box.innerHTML="<summary>Lances da partida</summary><div></div>";
  section.append(box);
 }
 const labels={Goal:"Gol",Card:"Cartão",subst:"Substituição",Var:"VAR",
  "Yellow Card":"Cartão amarelo","Red Card":"Cartão vermelho",
  "Second Yellow card":"Segundo cartão amarelo","Missed Penalty":"Pênalti perdido",
  Penalty:"Pênalti","Normal Goal":"Gol","Own Goal":"Gol contra"};
 const markup=events?.length?`<ol>${events.slice().reverse().map(event=>{
  const description=labels[event.detail]||labels[event.type]||event.detail||event.type||"Lance";
  return `<li>${[externalMiniMinute(event.minute,event.extra),description,event.player,event.team].filter(Boolean).map(esc).join(" · ")}</li>`;
 }).join("")}</ol>`:`<p class="muted">${Array.isArray(events)?"Nenhum lance informado nesta atualização.":"A fonte ainda não disponibilizou os lances nesta atualização."}</p>`;
 const content=box.querySelector("div");
 if(content.dataset.markup!==markup){content.innerHTML=markup;content.dataset.markup=markup;}
}
const externalFanStorageKey="arena-time-externo-favorito-v1";
let externalFanTeam="";
try{externalFanTeam=localStorage.getItem(externalFanStorageKey)||"";}catch{}
function externalFanName(name){
 return String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim().replace(/ (fc|f c|futebol clube)$/,"");
}
function externalFanMatch(games, team){
 const key=externalFanName(team);
 return key?games.find(game=>[game.home,game.away].some(name=>externalFanName(name)===key)):undefined;
}
document.addEventListener("submit",event=>{
 const form=event.target;
 if(form.id!=="arenaExternalFanForm")return;
 event.preventDefault();
 externalFanTeam=form.elements.team.value.trim().slice(0,80);
 form.elements.team.value=externalFanTeam;
 try{
  if(externalFanTeam)localStorage.setItem(externalFanStorageKey,externalFanTeam);
  else localStorage.removeItem(externalFanStorageKey);
 }catch{}
 updateExternalSports();
});
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-external-fan-default]");
 if(!button)return;
 button.form.elements.team.value="";
 button.form.requestSubmit();
});

let externalPipWindow=null;
let externalMobileScore=null;
function updateExternalMobileScore(mini){
 if(!externalMobileScore)return;
 const status=externalMobileScore.querySelector("[data-mobile-score]");
 const markup=mini?.outerHTML||"<p>Aguardando placar ao vivo…</p>";
 if(status.dataset.markup!==markup){
  status.innerHTML=markup;
  status.dataset.markup=markup;
 }
}
function closeExternalMobileScore(){
 externalMobileScore?.remove();
 externalMobileScore=null;
}
function openExternalMobileScore(){
 if(!externalMobileScore){
  externalMobileScore=document.createElement("aside");
  externalMobileScore.className="arena-mobile-score";
  externalMobileScore.setAttribute("aria-label","Placar flutuante dentro da Arena");
  externalMobileScore.innerHTML='<div class="arena-mobile-score-heading"><strong>Placar ao vivo</strong><button type="button" aria-label="Fechar placar flutuante">×</button></div><div data-mobile-score></div>';
  externalMobileScore.querySelector("button").addEventListener("click",()=>{
   closeExternalMobileScore();
   app.querySelector("[data-external-pip]")?.focus({preventScroll:true});
  });
  document.body.append(externalMobileScore);
 }
 updateExternalMobileScore(app.querySelector(".arena-mural-mini"));
}
function externalPipOpen(){return Boolean(externalPipWindow&&!externalPipWindow.closed);}
function updateExternalPip(mini){
 if(!externalPipOpen())return;
 const layout=externalPipWindow.document.querySelector("main");
 const score=mini?.querySelector(".arena-mini-scoreline");
 const details=mini?.closest(".arena-mural-live");
 const status=details?.querySelector("[data-mini-status]")?.textContent||"";
 const events=[...(details?.querySelectorAll(".arena-mini-events li")||[])].slice(0,3).map(event=>event.textContent);
 let markup="<p>Aguardando placar ao vivo…</p>";
 if(score){
  const teams=[...score.querySelectorAll(".arena-mini-team > span")].map(team=>team.textContent);
  const competition=mini.querySelector("small")?.textContent||"";
  const highlights=new URL("https://www.google.com/search");
  highlights.searchParams.set("q",teams.join(" x ")+" "+(externalScoresData?.day||"")+" melhores momentos");
  const official=mini.dataset.officialLink==="true";
  markup=`<header><p>${esc(competition)}</p><h1>${esc(teams.join(" × "))}</h1></header>
   <section class="pip-score" aria-label="Placar">${score.outerHTML}</section>
   <section class="pip-events"><h2>Últimos lances</h2>${events.length?`<ol>${events.map(event=>`<li>${esc(event)}</li>`).join("")}</ol>`:"<p>Nenhum lance disponível nesta atualização.</p>"}</section>
   <nav aria-label="Links da partida"><a href="${esc(mini.href)}" target="_blank" rel="noopener noreferrer">${official?"Abrir link oficial":"Acompanhar partida"} ↗</a>
   <a href="${esc(highlights.href)}" target="_blank" rel="noopener noreferrer">Buscar melhores momentos ↗</a></nav>
   <footer>${esc(status)}</footer>`;
 }
 if(layout.dataset.markup!==markup){
  layout.innerHTML=markup;
  layout.dataset.markup=markup;
 }
}
document.addEventListener("click",async event=>{
 const button=event.target.closest("[data-external-pip]");
 if(!button)return;
 if(!window.documentPictureInPicture){openExternalMobileScore();return;}
 if(externalPipOpen()){externalPipWindow.focus();return;}
 try{
  const popup=await window.documentPictureInPicture.requestWindow({width:420,height:390});
  externalPipWindow=popup;
  popup.document.title="Placar da Arena";
  popup.document.documentElement.lang="pt-BR";
  const style=popup.document.createElement("style");
  style.textContent=`body{margin:0;background:#101a24;color:#eef5fa;font:14px system-ui}
  main{padding:14px;display:grid;gap:12px}h1,h2,p,ol{margin:0}h1{font-size:1.25rem}
  header p{color:#71d9ef;font-size:.82rem;margin-bottom:4px}
  .pip-score{padding:12px;border:1px solid #315265;border-radius:10px;background:#162b39}
  .arena-mini-scoreline{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px}
  .arena-mini-scoreline b{font-size:clamp(1.3rem,6vw,2rem);white-space:nowrap}
  .arena-mini-team{display:grid;justify-items:center;text-align:center;overflow-wrap:anywhere;gap:4px}
  img{width:42px;height:42px;object-fit:contain}
  .pip-events h2{font-size:.95rem;margin-bottom:4px}.pip-events ol{padding-inline-start:20px}
  .pip-events li{margin-block:4px}nav{display:flex;flex-wrap:wrap;gap:6px}
  a{color:#d9f7ff;border:1px solid #315265;border-radius:8px;padding:7px 9px;text-decoration:none}
  a:hover,a:focus-visible{background:#21465b}footer{font-size:.76rem;color:#b7cbd8}`;
  popup.document.head.append(style);
  popup.document.body.append(popup.document.createElement("main"));
  popup.addEventListener("pagehide",()=>{if(externalPipWindow===popup)externalPipWindow=null;},{once:true});
  updateExternalPip(app.querySelector(".arena-mural-mini"));
 }catch{toast("Não foi possível abrir a janela flutuante.",true);}
});
function updateExternalPipControl(section,mini){
 let button=section.querySelector("[data-external-pip]");
 const enabled=externalMiniSettings.miniPipEnabled!==false;
 if(!enabled){
  if(externalPipOpen())externalPipWindow.close();
  closeExternalMobileScore();
 }
 updateExternalMobileScore(mini);
 if(!enabled||!mini){button?.remove();updateExternalPip(null);return;}
 if(!button){
  button=document.createElement("button");
  button.type="button";
  button.dataset.externalPip="";
  button.textContent=window.documentPictureInPicture?"Abrir placar flutuante":"Fixar placar nesta página";
  mini.after(button);
 }
 updateExternalPip(mini);
}

function updateMuralMiniScore(data, today, age, live) {
 const header=app.querySelector("[data-mural-public] .arena-mural-header");
 if(!header)return;
 let section=header.parentElement.querySelector(".arena-mural-live");
 if(!externalSports.scores||externalMiniSettings.miniEnabled===false){section?.remove();if(externalPipOpen())externalPipWindow.close();closeExternalMobileScore();return;}
 if(!section){
  section=document.createElement("section");
  section.className="arena-mural-live";
  section.setAttribute("aria-labelledby","arenaMuralLiveTitle");
  section.innerHTML='<h3 id="arenaMuralLiveTitle">Jogos externos ao vivo</h3><p class="muted" data-mini-status></p>';
  section.insertAdjacentHTML("beforeend",`<details class="arena-external-fan"><summary>Meu time</summary><form id="arenaExternalFanForm">
   <label>Time favorito <input name="team" list="arenaExternalFanTeams" maxlength="80" placeholder="Ex.: São Paulo" value="${esc(externalFanTeam)}"></label>
   <datalist id="arenaExternalFanTeams"></datalist>
   <div class="toolbar"><button type="submit">Salvar time</button><button type="button" data-external-fan-default>Usar seleção padrão</button></div>
  </form><p class="muted" data-external-fan-status role="status"></p></details>`);
  header.after(section);
 }
 let mini=section.querySelector(".arena-mural-mini");
 const games=externalSports.scores&&externalMiniSettings.miniEnabled!==false&&data?.day===today&&age>=0&&age<=35*60000
  ?data.games.filter(item=>live.includes(item.status)&&Array.isArray(item.score)&&item.score.length===2&&item.score.every(Number.isInteger))
  :[];
 const preferred=externalMiniSettings.miniGame;
 const favoriteGame=externalFanMatch(games,externalFanTeam);
 const game=favoriteGame||games.find(item=>externalMiniGameKey(item)===preferred) ||
  (externalMiniSettings.miniRotate===true&&games.length?games[Math.floor(Date.now()/15000)%games.length]:games[0]);
 const suggestions=section.querySelector("#arenaExternalFanTeams");
 const names=["São Paulo",...(data?.games||[]).flatMap(item=>[item.home,item.away])];
 const options=[...new Set(names.filter(Boolean))].map(name=>`<option value="${esc(name)}"></option>`).join("");
 if(suggestions.dataset.options!==options){suggestions.innerHTML=options;suggestions.dataset.options=options;}
 const fanStatus=section.querySelector("[data-external-fan-status]");
 const fanText=externalFanTeam?`Time favorito: ${externalFanTeam}. ${favoriteGame?"Jogo em destaque.":"Mostrando a seleção padrão enquanto o time não tem placar ao vivo."}`:"Usando a seleção padrão.";
 if(fanStatus.textContent!==fanText)fanStatus.textContent=fanText;
 const status=section.querySelector("[data-mini-status]");
 const detail=!data?"Aguardando os dados da fonte de placares.":
  data.day!==today||!Number.isFinite(age)||age<0||age>35*60000?"Aguardando dados recentes para exibir um placar ao vivo.":
  game?"Última atualização da fonte: "+format(data.updatedAt)+". Os gols podem aparecer com atraso.":
  "Nenhum jogo com placar ao vivo nesta atualização. Última consulta: "+format(data.updatedAt)+".";
 if(status.textContent!==detail)status.textContent=detail;
 if(!game){mini?.remove();section.querySelector(".arena-mini-events")?.remove();updateExternalPipControl(section,null);return;}
 const link=new URL("https://www.google.com/search");
 link.searchParams.set("q",[game.home,game.away,game.league,today,"placar ao vivo"].join(" "));
 const score=game.score.join(" × ");
 const phase={HT:"Intervalo",BT:"Pausa na prorrogação",P:"Disputa de pênaltis",INT:"Jogo interrompido",SUSP:"Jogo suspenso",ET:"Prorrogação"}[game.status];
 const minute=externalMiniMinute(game.minute,game.extra);
 const time=[phase,minute].filter(Boolean).join(" · ")||"Em andamento";
 const team=(name,logo)=>`<span class="arena-mini-team">${typeof logo==="string"&&/^https:\/\/media\.api-sports\.io\/football\/teams\/\d+\.png$/.test(logo)?`<img src="${esc(logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:""}<span>${esc(name)}</span></span>`;
 const content=`<small>${favoriteGame?"Seu time · ":""}${esc(game.league)} · ${esc(time)}</small><strong class="arena-mini-scoreline">${team(game.home,game.homeLogo)}<b>${esc(score)}</b>${team(game.away,game.awayLogo)}</strong><small>Acompanhar partida ↗</small>`;
 updateExternalMiniEvents(section,game.events);
 if(!mini){
  mini=document.createElement("a");
  mini.className="arena-mural-mini";
  mini.target="_blank";
  mini.rel="noopener noreferrer";
  status.before(mini);
 }
 const official=externalMiniSettings.miniLink;
 const width=externalMiniSettings.miniWidth;
 mini.style.setProperty("--arena-mini-width",(Number.isInteger(width)&&width>=180&&width<=480?width:280)+"px");
 mini.href=preferred===externalMiniGameKey(game)&&typeof official==="string"&&/^https:\/\//i.test(official)?official:link.href;
 mini.dataset.officialLink=String(mini.href!==link.href);
 if(mini.dataset.content!==content){mini.innerHTML=content;mini.dataset.content=content;}
 updateExternalPipControl(section,mini);
}

function externalMiniRefreshSeconds(){
 const seconds=externalMiniSettings.miniRefreshSeconds;
 return [15,30,60].includes(seconds)?seconds:30;
}
function externalMiniGameKey(game){
 return [game.home,game.away,game.date].join(" | ");
}
function externalMiniForm(data,today){
 const options=data?.day===today?data.games:[];
 const selected=externalMiniSettings.miniGame||"";
 const extra=selected&&!options.some(game=>externalMiniGameKey(game)===selected)
  ?`<option selected value="${esc(selected)}">${esc(selected)}</option>`:"";
 return `<form id="arenaExternalMiniForm"><h3>Mini placar no mural</h3>
 <label><input type="checkbox" name="miniEnabled" ${externalMiniSettings.miniEnabled===false?"":"checked"}> Exibir mini placar</label>
 <label>Partida em destaque<select name="miniGame"><option value="">Seleção automática</option>${extra}${options.map(game=>`<option value="${esc(externalMiniGameKey(game))}" ${externalMiniGameKey(game)===selected?"selected":""}>${esc(game.home)} × ${esc(game.away)}</option>`).join("")}</select></label>
 <label><input type="checkbox" name="miniRotate" ${externalMiniSettings.miniRotate?"checked":""}> Alternar jogos ao vivo quando não houver destaque</label>
 <label>Link oficial da partida em destaque<input type="url" name="miniLink" maxlength="500" pattern="https://.+" value="${esc(externalMiniSettings.miniLink||"")}" placeholder="https://"></label>
 <label>Largura do mini placar (px)<input type="number" name="miniWidth" min="180" max="480" required value="${esc(externalMiniSettings.miniWidth??280)}"></label>
 <label>Verificar novos placares<select name="miniRefreshSeconds">${[15,30,60].map(seconds=>`<option value="${seconds}" ${externalMiniRefreshSeconds()===seconds?"selected":""}>${seconds} segundos</option>`).join("")}</select></label>
 <p class="muted">O mural procura novos dados nesse intervalo. A coleta na API é feita pelo GitHub Actions.</p>
 <label><input type="checkbox" name="miniPipEnabled" ${externalMiniSettings.miniPipEnabled===false?"":"checked"}> Permitir placar flutuante em navegadores compatíveis</label>
 <button type="submit">Salvar mini placar</button></form>`;
}
function externalGamesBar(){
 if(C.demo||!["admin","operator"].includes(role))return "";
 return `<section class="card noprint arena-external-games-bar" data-custom-area="external-games" aria-label="Jogos externos">
  <div class="arena-list-heading"><h2>Jogos externos</h2>${canManageExternal()?'<button type="button" data-section="externalSports">Publicação esportiva</button>':""}</div>
  <div data-external-games-body><p class="muted">Carregando placares…</p></div>
 </section>`;
}

function updateExternalSports(){
 const panel=app.querySelector("[data-external-sports]");
 const bar=app.querySelector("[data-external-games-body]");
 if(!panel&&!bar)return;
 const manage=panel?.dataset.externalSports==="manage";
 const kinds=Object.keys(externalSportsConfig).filter(kind=>manage?canEditExternal(kind):externalSports[kind]);
 const showMiniSettings=manage&&canConfigureExternalMini();
 if(panel)panel.hidden=!kinds.length&&!showMiniSettings;
 const data=externalScoresData;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"}).format(new Date());
 const fresh=data?.day===today;
 const age=data?.updatedAt?Date.now()-Date.parse(data.updatedAt):Infinity;
 const live=["1H","HT","2H","ET","BT","P","LIVE","INT","SUSP"];
 if(!manage)updateMuralMiniScore(data,today,age,live);
 if(!kinds.length&&!showMiniSettings&&!bar)return;
 const scores=fresh&&data.games.length?data.games.map((game,index)=>{
  const status=live.includes(game.status)?(age<=35*60000?"Em andamento":"Placar sem atualização recente"):
   ["FT","AET","PEN"].includes(game.status)?"Encerrado":({NS:"Agendado",TBD:"Horário a definir",PST:"Adiado",CANC:"Cancelado",SUSP:"Suspenso",INT:"Interrompido"}[game.status]||"Consulte a fonte");
  const score=Array.isArray(game.score)&&game.score.length===2&&game.score.every(Number.isInteger)?game.score.join(" × "):"×";
  const teamBadge=(label,logo)=>{
   const safe=typeof logo==="string"&&/^https:\/\/media\.api-sports\.io\/football\/teams\/\d+\.png$/.test(logo);
   return `<span class="arena-external-team">${safe?`<img src="${esc(logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:""}<span>${esc(label)}</span></span>`;
  };
  const search=new URL("https://www.google.com/search");
  search.searchParams.set("q",[game.home,game.away,game.league,data.day].join(" "));
  return `<article class="arena-external-score" data-external-score-index="${index}"><small>${esc(game.league)}${game.round?" · "+esc(game.round):""}</small><h4 class="arena-external-match">${teamBadge(game.home,game.homeLogo)}<b>${esc(score)}</b>${teamBadge(game.away,game.awayLogo)}</h4><p>${esc(status)}${game.status==="NS"&&game.date?" · "+esc(format(game.date)):""}${live.includes(game.status)&&age<=35*60000&&Number.isInteger(game.minute)?" · "+game.minute+"′":""}</p><a href="${esc(search.href)}" target="_blank" rel="noopener noreferrer">Acompanhar partida ↗</a></article>`;
 }).join(""):`<p>${!data?"Placares indisponíveis no momento.":fresh?"Nenhuma partida publicada para hoje nas competições acompanhadas.":"Aguardando a atualização dos jogos de hoje."}</p>`;
 const markup=`<h2>${manage?"Publicação esportiva":"Jogos e notícias externas"}</h2>${showMiniSettings?externalMiniForm(data,today):""}${kinds.map(kind=>`<section><h3>${externalSportsConfig[kind].label}</h3>${manage?`<button type="button" data-external-toggle="${kind}" aria-pressed="${Boolean(externalSports[kind])}">${externalSports[kind]?"Retirar do painel público":"Exibir no painel público"}</button>`:""}${kind==="scores"?`<p class="muted">Brasileirão Série A, Paulista e Libertadores · API-Football${data?.updatedAt?" · Consulta em "+esc(format(data.updatedAt)):""}</p><div class="arena-external-scores" tabindex="0" role="region" aria-label="Placares externos">${scores}</div>${fresh&&data.games.length>1?`<div class="toolbar"><button type="button" data-external-step="-1" aria-label="Placar externo anterior">←</button><button type="button" data-external-step="1" aria-label="Próximo placar externo">→</button></div>`:""}`:`<arena-news>Carregando manchetes…</arena-news><p><a href="https://agenciabrasil.ebc.com.br/esportes" target="_blank" rel="noopener noreferrer">Agência Brasil · Esportes ↗</a></p>`}</section>`).join("")}`;
 if(bar){
  const source=data?.updatedAt?`Última consulta: ${esc(format(data.updatedAt))}`:"Aguardando a consulta da API-Football.";
  const cards=`<p class="muted">${source}</p><div class="arena-external-scores" tabindex="0" role="region" aria-label="Placares externos">${scores}</div>`;
  if(bar.dataset.content!==cards){
   const offset=bar.querySelector(".arena-external-scores")?.scrollLeft||0;
   bar.innerHTML=cards;
   bar.dataset.content=cards;
   bar.querySelector(".arena-external-scores").scrollLeft=offset;
  }
  for(const card of bar.querySelectorAll("[data-external-score-index]")){
   const game=data.games[Number(card.dataset.externalScoreIndex)];
   if(Array.isArray(game.events)&&game.events.length)updateExternalMiniEvents(card,game.events);
   else card.querySelector(".arena-mini-events")?.remove();
  }
 }
 if(panel&&panel.dataset.content!==markup){
  const draft=panel.querySelector("#arenaExternalMiniForm[data-dirty]");
  panel.innerHTML=markup;panel.dataset.content=markup;
  if(draft)panel.querySelector("#arenaExternalMiniForm")?.replaceWith(draft);
  if(!manage){const rail=panel.querySelector(".arena-external-scores");if(rail)rail.scrollLeft=externalScoreOffset;}
 }
 if((kinds.includes("scores")||showMiniSettings||bar)&&(!externalScoresRequest||Date.now()-externalScoresRequest>=externalMiniRefreshSeconds()*1000)&&(!document.hidden||externalPipOpen())){
  externalScoresRequest=Date.now();
  fetch("https://raw.githubusercontent.com/wagnerbizza/arena-esportiva/arena-dados-placares/placares.json",{cache:"no-store",signal:AbortSignal.timeout(8000)})
   .then(response=>response.ok?response.json():null).then(payload=>{if(Array.isArray(payload?.games))externalScoresData=payload;})
   .catch(()=>{}).finally(()=>updateExternalSports());
 }
}
document.addEventListener("scroll",event=>{
 if(event.target.matches?.('[data-external-sports="public"] .arena-external-scores'))
  externalScoreOffset=event.target.scrollLeft;
},true);
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-external-step]");if(!button)return;
 const rail=button.closest("section").querySelector(".arena-external-scores");
 const card=rail.querySelector(".arena-external-score");if(!card)return;
 const distance=card.offsetWidth+10;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.classList.contains("reduce-motion");
 rail.scrollBy({left:Number(button.dataset.externalStep)*distance,behavior:reduced?"instant":"smooth"});
});
setInterval(()=>{if(!admin&&(!document.hidden||externalPipOpen())&&externalSports.scores)updateExternalSports();},15000);
document.addEventListener("input",event=>{
 event.target.closest("#arenaExternalMiniForm")?.setAttribute("data-dirty","");
});
document.addEventListener("submit",async event=>{
 const form=event.target;
 if(form.id!=="arenaExternalMiniForm")return;
 event.preventDefault();
 if(!canConfigureExternalMini()||!cloud)return;
 const button=form.querySelector("button[type=submit]");
 if(button.disabled)return;
 button.disabled=true;
 const values=new FormData(form);
 try{
  const miniGame=String(values.get("miniGame")||"");
  const miniLink=String(values.get("miniLink")||"").trim();
  if(miniLink&&!miniGame)throw Error("Escolha a partida que usará o link oficial.");
  await cloud.saveExternalMiniScore({miniEnabled:values.has("miniEnabled"),miniRotate:values.has("miniRotate"),
   miniGame,miniLink,miniPipEnabled:values.has("miniPipEnabled"),miniWidth:Number(values.get("miniWidth")),miniRefreshSeconds:Number(values.get("miniRefreshSeconds"))});
  form.removeAttribute("data-dirty");
  toast("Mini placar atualizado.");
 }catch(error){toast(error.message||"Não foi possível salvar o mini placar.",true);}
 finally{button.disabled=false;}
});
function syncExternalSports(){
 const scope=cloud&&!C.demo?admin?(user?.uid||""):"public":"";
 if(scope!==externalSportsScope){
  externalSportsStops.forEach(stop=>stop());externalSportsStops=[];externalSports={};externalSportsScope=scope;
  if(scope)externalSportsStops.push(cloud.watchWeatherAppearance(value=>{
   if(scope!==externalSportsScope)return;
   sharedWeatherAppearance=value;
   applyPersonalColors();
  }));
  if(scope)externalSportsStops.push(cloud.watchAudienceAppearance(value=>{
   if(scope!==externalSportsScope)return;
   audienceAppearance={size:24,seconds:5,motion:true,...value};
   const root=document.documentElement;
   root.style.setProperty("--arena-eye-size",Math.min(56,Math.max(16,Number(audienceAppearance.size)||24))+"px");
   root.style.setProperty("--arena-eye-seconds",Math.min(20,Math.max(1,Number(audienceAppearance.seconds)||5))+"s");
   root.toggleAttribute("data-arena-eye-still",audienceAppearance.motion===false);
  }));
  if(scope)for(const kind of Object.keys(externalSportsConfig))externalSportsStops.push(cloud.watchExternalSports(kind,(enabled,config)=>{
   if(scope!==externalSportsScope)return;
   if(kind==="scores")externalMiniSettings=config||{};
   externalSports[kind]=enabled;updateExternalSports();
   if(!admin&&kind==="news")showMuralSlide();
  }));
 }
 updateExternalSports();
}
setInterval(()=>{
 if(document.hidden||!app.querySelector("[data-external-sports]:not([hidden]),[data-external-games-body]"))return;
 externalScoresRequest=null;updateExternalSports();
},120000);
document.addEventListener("click",async event=>{
 const control=event.target.closest("[data-external-toggle]");if(!control||control.disabled)return;
 const kind=control.dataset.externalToggle;
 if(!Object.hasOwn(externalSportsConfig,kind)||!canEditExternal(kind)||!cloud)return;
 control.disabled=true;
 try{await cloud.setExternalSports(kind,!externalSports[kind]);toast("Publicação esportiva atualizada.");}
 catch(error){toast(error.message||"Não foi possível salvar.",true);}
 finally{control.disabled=false;}
});

function publicPageHTML() {
  return `<section class="hero" id="hero"><span class="tag">CENTRAL DE RESULTADOS / TEMPORADA</span><h1>${esc(publicEdition || systemDisplayName())}</h1><p class="muted">${esc(state.settings.subtitle)}</p></section><div class="arena-public-top"><form id="arenaPublicSearch" role="search"><label>Buscar partida<span class="arena-table-search-field"><span class="arena-table-search-icon" aria-hidden="true">${arenaIcon("search")}</span><input id="publicMatchSearch" type="text" inputmode="search" value="${esc(publicMatchQuery)}" placeholder="Equipe, sigla, modalidade ou local"></span></label><button type="submit">Buscar</button></form></div>${liveStatusPanel("public")}${publicReminderGuide()}${muralPublicCard()}<div class="sectionhead"><div class="arena-public-games-heading"><h2>Acompanhe os jogos</h2>${C.demo?"":`<span class="arena-public-games-audience"><span>Pessoas acompanhando</span><span class="public-audience-badge" data-public-audience>${publicAudienceBadge()}</span></span>`}</div><select id="filter" aria-label="Filtrar modalidade"><option value="">Todas as modalidades</option>${options(
      D.SPORTS,
      (x) => x,
      (x) => x,
    )}</select></div>${documentBrandingMarkup("publicPanel","header")}${publicHub()}${partnerMarkup("publicPanel")}`;
}
function publicMatches(filter) {
  const list = state.matches.filter(m=>(!filter||m.sport===filter)&&
    matchesSearch(searchText(publicMatchQuery),[m.competition,m.sport,m.status,m.place,format(m.date),...[m.home,m.away].map(id=>{const t=team(id);return [t.name,t.short,t.category];})])&&
    (publicArea==="live"?m.status==="Ao vivo":publicArea==="schedule"?["Agendada","Adiada"].includes(m.status):publicArea==="results"?finalStatuses.includes(m.status):publicArea==="search"||!finalStatuses.includes(m.status)));
  return list.length
    ? list
        .slice()
        .sort(
          (a, b) =>
            (b.status === "Ao vivo") - (a.status === "Ao vivo") ||
            a.date.localeCompare(b.date),
        )
        .map((m) => matchCard(m))
        .join("")
     : publicArea==="search"
      ? empty("Nenhuma partida encontrada para esta busca.")
      : publicArea==="active"
      ? `<section class="card public-empty-state"><h3>Nenhum jogo atual nesta seleção</h3><p>Não há partidas agendadas, em andamento ou interrompidas${filter?" nesta modalidade":""}${publicMatchQuery?" com esses termos":""}. Consulte os jogos concluídos em Resultados.</p><button type="button" class="primary" data-public-area="results">Ver resultados</button></section>`
      : empty("Nenhuma partida publicada para esta seleção.");
}
function view() {
  if(["publicWeather","publicLive","publicTeamsArea"].includes(section))return role==="admin"?publicCommunicationView(section):empty("Área exclusiva da administração.");
  if(section==="externalSports")return externalSportsPanel(true);
  if(section==="participantGallery")return role==="admin"?'<div data-gallery-admin-page></div>':empty("Galeria exclusiva da administra\u00e7\u00e3o.");
  if(section==="mural")return canManageMural()?muralManage():empty("Mural indisponível para este perfil.");
  if(section==="operation")return cabinView();
  if(section==="reportCenter")return reportCenter();
  if(section==="systemCheck")return role==="admin"?systemDiagnosticsView():empty("Verificação exclusiva do administrador.");
  if(section==="qrCodes")return qrCodesView();
  if(section==="profiles")return profilesView();
  if(section==="preferences")return personalPreferencesView();
  if(section==="registrationSheets"&&canPrepareRegistrationSheets())return registrationSheetsView();
  if(section==="imageAuthorization"&&canPrepareRegistrationSheets())return `<section class="card"><h2>Termo de autorização de uso de imagem</h2><p>Preencha o evento no termo e imprima ou salve em PDF.</p><div class="toolbar"><button type="button" class="primary" data-image-term>Preparar termo</button>${role==="admin"?'<button type="button" data-section="settings">Logotipos e marcas d’água</button>':""}</div></section>`;
  if(section==="accessHistory"&&role==="admin")return permissionHistoryView();
  if(section==="testData" && role==="admin")return testDataPanel();
  if(section==="credentials" && role==="admin")return credentialsPanel();
  if(section==="teams"&&selectedTeamId&&canManageRosters())return teamProfileView();
  if(section==="documentation")return documentationView();
  if(section==="certificates")return role==="admin"?certificatePanel():empty("Certificados disponíveis somente para o administrador principal.");
  if(section==="auditReports")return role==="admin"?generalAuditPanel():empty("Relatórios gerais disponíveis somente para o administrador principal.");
  if(section==="monitor"&&role==="admin")return operatorMonitor();
  if (section === "cleanup" && role === "admin") return cleanupPanel();
  if (section === "standings" && role === "admin") return standingsPanel();
  if (section === "account") return accountView();
  if (section === "championships" && canManageChampionships()) return championshipsView();
  if (section === "users" && role === "admin") return usersView();
  // arena-menu-audiencia-v1
  if (section === "audienceAppearance") return C.demo || !canAdjustBars()
    ? empty("Aparência indisponível para este perfil.")
    : '<section class="card"><h2>Aparência do contador</h2><p>Ajuste o tamanho do ícone, a animação e o intervalo entre piscadas.</p><div class="toolbar"><button type="button" class="primary" data-game-bar-settings="audience-monitor">Configurar contador</button></div></section>';
  if (section === "audienceFavorites") return role === "admin" && !C.demo
    ? fanFavoritePanel() : empty("Consulta exclusiva da administração.");
  if (section === "audience")return C.demo ? empty("A audiência está disponível no painel conectado.") : audienceView();
  if (section === "overview")return overviewMatchView() + fanFavoritePanel();
  if (section === "coachingStaff" && canManageRosters()) return coachingStaffView();
  if (section === "teams") return teamsDirectoryView();
  if (section === "players" && !playerFormOpen)
    return listPanel("players");
  if (section === "players")
    return `<div class="card"><h2>${editedPlayerId?"Editar jogador":"Cadastrar jogador"}</h2><p class="muted">Cadastre o elenco antes de criar a partida. A súmula preserva uma cópia do elenco daquela data.</p><form id="player"><input name="recordId" type="hidden"><div class="formgrid">${field("Nome", "name", "text", "required")}${select("Equipe", "team", teamOptions())}${field("Número", "number")}${field("Posição (opcional)", "position")}${field("Turma do jogador (opcional)", "className", "text", 'maxlength="150"')}${lineupField("Escalação no cadastro")}</div><button class="primary">Salvar jogador</button> <button type="button" data-player-form="back">${arenaIcon("collapse")} Voltar aos jogadores</button></form></div>`;
  if (section === "createMatch" && canCreateMatches())
    return `<div class="card"><h2>Cadastrar partida</h2><p class="muted">Programe um jogo novo. Para acompanhar ou operar partidas, use Jogos.</p><form id="match"><div class="formgrid">${championshipSelectForCreate()}${select(
      "Modalidade",
      "sport",
      options(
        D.SPORTS,
        (x) => x,
        (x) => x,
      ),
    )}${select("Equipe da casa", "home", teamOptions())}${select("Equipe visitante", "away", teamOptions())}${field("Data e horário (horário deste computador)", "date", "datetime-local", "required")}${field("Local", "place")}${field("Competição / edição (partida sem vínculo)", "competition", "text", 'maxlength="150"')}${field("Árbitros e mesários", "referees")}${field("Etapa inicial (ex.: 1 ou 1º quarto)", "stage", "text", 'value="1"')}</div><button class="primary">Criar partida</button></form></div>`;
  if (section === "matches" && role !== "admin" && !selected) {
    const edition = listFilters.matches.edition;
    const teams = [...new Set(state.matches.filter((m) => !edition || (m.championshipId && m.competition === edition))
      .flatMap((m) => [m.home, m.away]))].sort((a,b) => name(a).localeCompare(name(b), "pt-BR"));
    const choices = operatorEditions.length ? `<div class="card"><h2>Meus campeonatos</h2>
      <div class="formgrid">
        ${filterSelect("matches", "edition", "Campeonato", operatorEditions, "Todos os jogos disponíveis")}
        ${filterSelect("matches", "team", "Equipe", teams.map((id) => [id,name(id)]), "Todas as equipes")}
      </div></div>` : "";
    return `${operatorPhasePicker()}${choices}<div class="card"><h2>${canViewAllGames() || operatorEditions.length ? "Acompanhar jogos" : "Partidas atribuídas"}</h2><p>${canViewAllGames()?"Consulte todas as partidas publicadas — próximas, ao vivo e encerradas. Para alterar placar e relógio, o administrador precisa liberar a partida individualmente ou autorizar a operação do campeonato.":"Para anular: abra Ver lances anteriores no cartão da partida ou na mesa de operação e clique em Anular lance com motivo. É necessário que o administrador tenha salvo a autorização de Histórico e anulações e liberado a operação desta partida. Após o encerramento, somente o administrador retifica. A auditoria administrativa e os relatórios continuam exclusivos do administrador."}</p></div>${listPanel("matches")}`;
  }
  if (section === "matches")
    return selected ? operate() : listPanel("matches");
  if (section === "imports") return importView();
  if (section === "matchSheets") return role==="admin"?matchSheetsView():empty("Súmulas disponíveis somente para o administrador principal.");
  if (section === "reports") return role==="admin"?reports():empty("Relatórios disponíveis somente para o administrador principal.");
  if (section === "settings") return settingsView() + registrationStyleForm() + (role==="admin"?partnerPublicationForm():"");
  return "";
}
// 3 — O Firestore valida permissões, auditoria e transições em firestore.rules.
// 4 — Operação da partida. Sem apagar eventos: pontos errados recebem estorno.
function canPublishMatchNotice(matchId) {
 return Boolean(matchId) && (role === "admin" ||
  (role === "operator" && operatorPermissions.includes("publishMatchNotices") && cloud?.canOperate(matchId)));
}
function quickMatchControls(m,locked,live,c) {
  return `<section class="quick-control-group"><h3>Tempo</h3><div class="toolbar">
    <button type="button" data-clock-command="${c.running ? "parar" : "iniciar"}" ${locked || (!c.running && !live) ? "disabled" : ""}>${c.running ? "Parar relógio" : "Iniciar relógio"}</button>
    <button type="button" data-open-clock ${locked ? "disabled" : ""}>Ajustar tempo</button>
    </div>
    ${m.sport === "Futebol" ? `<h3>Acréscimos</h3><div class="toolbar">
      ${[1,2,3].map(minutes => `<button type="button" data-fast-added="${minutes}" ${!live ? "disabled" : ""}>Anunciar +${minutes} min</button>`).join("")}
      <button type="button" data-clock-command="iniciar-acrescimos" ${!live || c.running || c.segments?.acrescimos || m.addedTime?.phase === "started" || m.addedTime?.stage !== m.stage || !m.addedTime.minutes ? "disabled" : ""}>Iniciar acréscimos</button>
      </div><p class="muted">Anunciar publica a duração. Iniciar acréscimos começa a contagem com o relógio normal parado.</p>` : ""}
    </section><section class="quick-control-group"><h3>Avisos oficiais rápidos</h3>${!canPublishMatchNotice(m.id) ? '<p class="muted">A publicação exige autorização para esta partida.</p>' : ""}<div class="toolbar">
      <button type="button" data-fast-notice="arbitragem" ${locked || !canPublishMatchNotice(m.id) ? "disabled" : ""}>Aguardando arbitragem</button>
      <button type="button" data-fast-notice="atendimento" ${locked || !canPublishMatchNotice(m.id) ? "disabled" : ""}>Atendimento em quadra</button>
      <button type="button" data-fast-notice="retirar" ${locked || !canPublishMatchNotice(m.id) || !m.publicNotice ? "disabled" : ""}>Retirar aviso</button>
      </div><p class="muted">Os avisos aparecem ao público. Para interromper a partida, use Pausar jogo.</p></section>`;
}
let operationPanel = "tempo";
function operationRosterPanel(m) {
 const members = m.roster || [];
 const ids = new Set(members.map(player => player.id));
 const sides = [m.home,m.away];
 const eligibleTeams = new Set(state.teams.filter(team => !team.testData && !team.archived).map(team => team.id));
 const available = state.players.filter(player => !ids.has(player.id) && !player.testData && eligibleTeams.has(player.team)).sort(alphabetical);
 const candidates = available.filter(player => sides.includes(player.team));
 const guests = available.filter(player => !sides.includes(player.team));
 const optionsFor = players => '<option value="">Selecione</option>'+players.map(player =>
   `<option value="${esc(player.id)}">${esc(name(player.team)+" · "+(player.number||"—")+" · "+player.name)}</option>`).join("");
 const lists = sides.map(team => `<section><h3>${esc(name(team))}</h3><ul>${members.filter(player=>player.team===team).map(player => {
   const guest = player.originTeam ? `<br><strong>Reforço de outra equipe</strong> · Origem: ${esc(name(player.originTeam))}<br>${esc(player.rosterNote || "")}` : "";
   const note = m.rosterNotes?.[player.id];
   return `<li>${esc(player.number||"—")} · ${esc(player.name)}${player.reserve===true?" · Reserva":""}${guest}${note?`<br><strong>Observação interna:</strong> ${esc(note)}`:""}</li>`;
 }).join("")||"<li>Nenhum jogador convocado.</li>"}</ul></section>`).join("");
 const roster = `<div class="arena-op-roster-list">${lists}</div>`;
 if (finalStatuses.includes(m.status)) return roster + "<p>Partida encerrada. Reabra a partida para alterar o elenco.</p>";
 if (!canManageRosters()) return roster + "<p>Peça à organização para atualizar o elenco desta partida.</p>";
 return `${roster}
   <form id="operation-roster-add"><label>Jogador da própria equipe<select name="playerId" required>${optionsFor(candidates)}</select></label>
    <label>Motivo da inclusão<input name="reason" required maxlength="500" placeholder="Ex.: reserva incluído pela organização"></label><button ${!candidates.length?"disabled":""}>Incluir jogador nesta partida</button></form>
   <details><summary>Adicionar reforço de outra equipe</summary>
    <form id="operation-roster-guest">
     <label>Jogador e equipe de origem<select name="playerId" required>${optionsFor(guests)}</select></label>
     <label>Equipe que ele vai representar<select name="targetTeam" required><option value="">Selecione</option>${sides.map(id=>`<option value="${esc(id)}">${esc(name(id))}</option>`).join("")}</select></label>
     <label>Motivo ou autorização<input name="reason" required maxlength="500" placeholder="Ex.: reforço autorizado pela organização"></label>
     <button ${!guests.length?"disabled":""}>Registrar reforço nesta partida</button>
    </form>${!guests.length?"<p>Nenhum jogador de outra equipe disponível.</p>":""}
   </details>
   <details><summary>Registrar observação interna</summary>
    <form id="operation-roster-note"><label>Jogador da partida<select name="playerId" required>${optionsFor(members)}</select></label>
     <label>Observação<textarea name="note" required maxlength="500" placeholder="Ex.: troca de camisa ou mudança de posição"></textarea></label>
     <p class="muted">O texto substitui a observação anterior deste jogador na partida.</p>
     <button ${!members.length?"disabled":""}>Salvar observação</button></form>
   </details>`;
}
let cabinKeyboardMatch = "";
function isOperationSection() {
  return section === "matches" || section === "operation";
}
function canUseCabin(match) {
  return !!match && match.testData !== true &&
    (role === "admin" || (role === "operator" &&
      ((trainingMode && !canViewAllGames()) || cloud?.canOperate(match.id))));
}
function cabinStandby(chooser) {
  const blankMatch = {id:"", home:"", away:"", date:"", sport:"", status:"Aguardando partida",
    stage:"—", score:[0,0], sets:[], roster:[], events:[], clock:M.emptyClock()};
  return `<section class="arena-cabin-standby" aria-label="Mesa de operação em espera">${operate(blankMatch, true, chooser)}</section>`;
}
function cabinHiddenGames() {
  try {
    const stored = JSON.parse(localStorage.getItem(cabinHiddenKey()));
    return new Set(Array.isArray(stored) ? stored : []);
  } catch { return new Set(); }
}
function cabinHiddenKey() {
  return "arena-cabin-hidden-v1:" + JSON.stringify([user?.uid || "local",role,!!C.demo]);
}
function cabinPickerGame(match, hidden = false) {
  const canHide = ["Agendada","Adiada"].includes(match.status) && !match.clock?.running;
  return `<article class="card"><button type="button" class="shortcut-primary" data-open="${esc(match.id)}" data-cabin-match><strong>${esc(name(match.home))} × ${esc(name(match.away))}</strong><small>${esc(match.sport)} · ${esc(match.competition || "Partida avulsa")} · ${esc(match.status)} · ${esc(format(match.date))}</small></button><div class="toolbar">${hidden || canHide ? `<button type="button" data-cabin-hide-game="${esc(match.id)}">${hidden ? "Mostrar na cabine" : "Ocultar só da minha cabine"}</button>` : ""}${publicVisibilityButton(match)}</div></article>`;
}
function cabinView() {
  const match = state.matches.find(item => item.id === selected);
  if (canUseCabin(match) && !finalStatuses.includes(match.status)) {
    const keyboard = cabinKeyboardMatch === match.id;
    return `<div class="toolbar noprint"><button type="button" data-cabin-keyboard aria-pressed="${keyboard}">${keyboard ? "Desligar atalhos de teclado" : "Ligar atalhos de teclado"}</button>${keyboard ? "<span>A: +1 para a primeira equipe · L: +1 para a segunda</span>" : ""}</div>${operate()}`;
  }
  const games = state.matches.filter(item => canUseCabin(item) && !finalStatuses.includes(item.status))
    .sort((a,b) => Number(b.status === "Ao vivo") - Number(a.status === "Ao vivo") || String(a.date).localeCompare(String(b.date)));
  const hidden = cabinHiddenGames();
  const isHidden = game => hidden.has(game.id) && ["Agendada","Adiada"].includes(game.status) && !game.clock?.running;
  const visible = games.filter(game=>!isHidden(game));
  const excluded = games.filter(isHidden);
  return cabinStandby(`<details class="card arena-cabin-picker"><summary>Partidas disponíveis</summary><div class="toolbar"><button type="button" data-section="matches">Ver jogos</button>${canCreateMatches()?'<button type="button" data-section="createMatch">Agendar partida</button>':""}</div><div class="grid cabin-games">${visible.map(game=>cabinPickerGame(game)).join("") || empty("Nenhuma partida disponível nesta lista.")}</div>${excluded.length ? `<details class="card"><summary>Ocultas nesta cabine (${excluded.length})</summary><div class="grid cabin-games">${excluded.map(game=>cabinPickerGame(game,true)).join("")}</div></details>` : ""}</details>`);

}
document.addEventListener("click", event => {
  const hide = event.target.closest("[data-cabin-hide-game]");
  if(hide && section === "operation") {
    const match = state.matches.find(item=>item.id===hide.dataset.cabinHideGame);
    if(!canUseCabin(match) || !["Agendada","Adiada"].includes(match.status) || match.clock?.running) return;
    const hidden = cabinHiddenGames();
    if(hidden.has(match.id)) hidden.delete(match.id); else hidden.add(match.id);
    try { localStorage.setItem(cabinHiddenKey(),JSON.stringify([...hidden])); }
    catch { toast("Não foi possível salvar a preferência desta cabine.",true); return; }
    render();
    const picker = app.querySelector(".arena-cabin-picker");
    if(picker) picker.open = true;
    picker?.querySelector("summary")?.focus({preventScroll:true});
    return;
  }
  const button = event.target.closest("[data-cabin-keyboard]");
  if (!button || section !== "operation" || !selected || busy) return;
  cabinKeyboardMatch = cabinKeyboardMatch === selected ? "" : selected;
  button.setAttribute("aria-pressed", String(!!cabinKeyboardMatch));
  render();
  app.querySelector(cabinKeyboardMatch ? ".admin-heading h1" : "[data-cabin-keyboard]")?.focus({preventScroll:true});
});
document.addEventListener("click", event => {
  if (!event.target.closest("[data-complete-match-notes]") || role !== "admin") return;
  const notes = app.querySelector("#match-sheet-notes");
  const fold = notes?.closest('[data-op-panel="notes"]')?.querySelector('[data-op-fold][aria-expanded="false"]');
  fold?.click();
  for (let node = notes?.parentElement; node && node !== app; node = node.parentElement) {
    if (node.tagName === "DETAILS") node.open = true;
  }
  requestAnimationFrame(() => {
    notes?.focus({preventScroll:true});
    scrollBelowPinnedCards(notes, "instant");
  });
});
document.addEventListener("keydown", event => {
  if (section !== "operation" || !selected || cabinKeyboardMatch !== selected || busy ||
      event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey ||
      event.altKey || event.metaKey || event.shiftKey || arenaDrawerOpen ||
      document.querySelector("dialog[open]") ||
      event.target.closest?.("input, textarea, select, button, a, [contenteditable]")) return;
  const side = {a:0, l:1}[event.key];
  if (side === undefined) return;
  const button = app.querySelector(`button[data-quick="1"][data-side="${side}"]:not(:disabled)`);
  if (!button) return;
  event.preventDefault();
  button.click();
});
function operate(m = state.matches.find(item => item.id === selected), standby = false, chooser = "") {
  if (!m) {
    selected = "";
    return view();
  }
  const locked = ["Encerrada", "Homologada", "Cancelada"].includes(m.status),
    live = m.status === "Ao vivo",
    c = m.clock || M.emptyClock();
  const moves = {
    Agendada: [
      ["Ao vivo", "Iniciar jogo e cronômetro"],
      ["Adiada", "Adiar"],
      ["Cancelada", "Cancelar"],
    ],
    Adiada: [
      ["Ao vivo", "Iniciar jogo e cronômetro"],
      ["Agendada", "Voltar a agendada"],
      ["Cancelada", "Cancelar"],
    ],
    "Ao vivo": [
      ["Pausada", "Pausar jogo"],
      ["Suspensa", "Suspender"],
      ["Encerrada", "Encerrar"],
    ],
    Pausada: [
      ["Ao vivo", "Retomar jogo"],
      ["Suspensa", "Suspender"],
      ["Encerrada", "Encerrar"],
    ],
    Suspensa: [
      ["Ao vivo", "Retomar jogo"],
      ["Encerrada", "Encerrar"],
      ["Cancelada", "Cancelar"],
    ],
    Encerrada: [
      ["Homologada", "Homologar"],
      ["Ao vivo", "Reabrir com motivo"],
    ],
    Homologada: [["Ao vivo", "Reabrir com motivo"]],
    Cancelada: [["Agendada", "Reativar com motivo"]],
  };
  const buttons = (standby ? [["Pausada","Pausar jogo"],["Encerrada","Encerrar"]] : (moves[m.status] || []))
    .filter(
      ([status]) =>
        (status !== "Ao vivo" || locked) && (role === "admin" ||
        (!["Cancelada", "Homologada"].includes(status) && !locked)),
    )
    .map(
      ([status, label]) =>
        `<button type="button" data-status="${status}" class="${status === "Ao vivo" ? "primary" : ""}">${label}</button>`,
    )
    .join("");
  const quick = [0, 1]
    .map((side) => {
      const t = standby ? {id:"",name:"Sem equipe",short:"—"} : team([m.home, m.away][side]);
      return `<section class="quick-team"><div class="quick-team-title">${badge(t)}<h3>${esc(t.name)}</h3></div><label>Atleta (opcional)<select data-quick-player="${side}" aria-label="Atleta ${esc(t.name)}"><option value="">Sem atleta</option>${m.roster
        .filter((p) => p.team === t.id)
        .map(
          (p) =>
            `<option value="${esc(p.id)}" ${quickPlayers[side] === p.id ? "selected" : ""}>${esc(p.number + " • " + p.name + (p.reserve ? " (reserva)" : ""))}</option>`,
        )
        .join(
          "",
        )}</select></label><div class="quick-buttons">${(m.sport === "Basquete" ? [1, 2, 3] : [1]).map((v) => `<button class="quick-score primary" data-quick="${v}" data-side="${side}" ${!live ? "disabled" : ""}>+${v}<small>${m.sport === "Futebol" || m.sport === "Futsal" ? "GOL" : v > 1 ? "PONTOS" : "PONTO"}</small></button>`).join("")}</div><div class="quick-event-buttons">
        ${standby || ["Futebol","Futsal","Handebol","Vôlei","Vôlei de praia"].includes(m.sport) ? `
          <button type="button" class="quick-yellow" data-fast-event="cartão amarelo" data-side="${side}" ${!live ? "disabled" : ""}>Amarelo</button>
          <button type="button" class="quick-red" data-fast-event="cartão vermelho" data-side="${side}" ${!live ? "disabled" : ""}>Vermelho</button>` : ""}
        <button type="button" data-fast-event="falta" data-side="${side}" ${!live ? "disabled" : ""}>Falta</button>
      </div></section>`;
    })
    .join("");
  const elapsedMs = M.elapsed(m);
  const clockDisplayMs = c.mode === "down" ? Math.max(0, c.durationMs - elapsedMs) : elapsedMs;
  const markup=`<div class="toolbar"><button data-back>← Voltar às partidas</button>${!standby && role === "admin" && ["Encerrada","Homologada"].includes(m.status) ? '<button type="button" data-complete-match-notes>Registrar autores dos gols na súmula</button>' : ""}</div><div class="live-console"><div class="console-score">${matchCard(m,false,standby)}${matchStartGuide(m)}${!standby ? championshipLinkForm(m) : ""}<div class="card"><h3>Jogo e interrupções</h3><form id="interruption"><div class="formgrid"><label>Motivo de pausa / suspensão<select name="pauseReason"><option>Intervalo</option><option>Atendimento em quadra</option><option>Chuva ou condições do local</option><option>Problema técnico</option><option>Decisão da arbitragem</option><option>Outro motivo</option></select></label><label>Detalhes para o público<input name="pauseDetails" maxlength="220" placeholder="Ex.: retorno previsto em 10 minutos"></label></div><div class="toolbar">${buttons}</div></form><p class="muted">Pausar ou suspender o jogo para o cronômetro e informa o motivo ao público. O placar é preservado.</p>${!locked ? `<form id="stage" class="row"><input name="stage" aria-label="Etapa" value="${esc(m.stage)}" required style="max-width:180px"><button>Atualizar etapa</button></form>${m.sport.startsWith("Vôlei") ? "<p><button data-set>Encerrar set</button></p>" : ""}</div><div class="card"><div class="toolbar" aria-label="Controles da mesa"><button type="button" data-operation-panel="tempo" aria-pressed="${operationPanel === "tempo"}" class="${operationPanel === "tempo" ? "primary" : ""}">Tempo</button><button type="button" data-operation-panel="avisos" aria-pressed="${operationPanel === "avisos"}" class="${operationPanel === "avisos" ? "primary" : ""}">Avisos</button></div><div id="mesa-tempo" ${operationPanel === "tempo" ? "" : "hidden"}><h3>Cronômetro</h3>${m.sport === "Futebol" && live ? `<form id="added-time"><label>Acréscimos da etapa (minutos)
     <input name="addedMinutes" type="number" min="0" max="30" step="1" required value="${m.addedTime?.stage === m.stage ? esc(m.addedTime.minutes) : 0}">
     </label><div class="toolbar">${[1, 2, 3].map(minutes => `<button type="button" data-added-minutes="${minutes}">+${minutes} min</button>`).join("")}
     <button type="submit" class="primary">Publicar acréscimos</button>
     <button type="button" data-clock-command="iniciar-acrescimos" ${c.running || c.segments?.acrescimos || m.addedTime?.phase === "started" || m.addedTime?.stage !== m.stage || !m.addedTime.minutes ? "disabled" : ""}>Iniciar acréscimos</button></div>
     <button type="button" data-return-normal-clock ${!(m.addedTime?.minutes||m.addedTime?.phase==="started"||c.segments?.acrescimos)?"disabled":""}>${m.addedTime?.phase==="started"||c.segments?.acrescimos?"Voltar ao tempo normal":"Retirar anúncio de acréscimos"}</button><p class="muted">Para sair de acréscimos iniciados, use Voltar ao tempo normal, informe o tempo desejado e salve o ajuste. Para retirar apenas o anúncio, publique 0.</p></form>` : ""}<div class="toolbar"><button data-clock-command="${c.running ? "parar" : "iniciar"}" ${!c.running && !live ? "disabled" : ""}>${c.running ? "Parar somente o relógio" : "Iniciar relógio"}</button></div><details id="clockSettings"><summary>Configurar duração e ajustar cronômetro</summary><p>Escolha um atalho ou preencha os tempos abaixo conforme o regulamento do seu evento. O atalho apenas preenche; clique em Salvar ajuste para aplicar.</p><div class="toolbar">${[10,20,45].map(n=>`<button type="button" data-clock-preset="${n}" ${c.running?"disabled":""}>${n} minutos</button>`).join("")}</div><form id="clock-config"><div class="formgrid"><label>Modo<select name="clockMode"><option value="up" ${c.mode === "up" ? "selected" : ""}>Crescente (00:00 →)</option><option value="down" ${c.mode === "down" ? "selected" : ""}>Regressivo (duração → 00:00)</option></select></label>${field("Duração da etapa (min)", "durationMin", "number", `required min="0" max="360" value="${Math.floor((c.durationMs || 600000) / 60000)}"`)}${field("Tempo no visor (min)", "displayMin", "number", `required min="0" max="360" value="${Math.floor(clockDisplayMs / 60000)}"`)}${field("Tempo no visor (seg)", "displaySec", "number", `required min="0" max="59" value="${Math.floor(clockDisplayMs / 1000) % 60}"`)}${field("Motivo do ajuste", "clockReason", "text", 'required maxlength="300"')}</div><button ${c.running ? "disabled" : ""}>Salvar ajuste do cronômetro</button><p class="muted">No regressivo, informe quanto falta. No crescente, informe o tempo decorrido. Pare o relógio para ajustar. Salvar o ajuste retira os acréscimos anunciados ou iniciados; publique novamente se necessário. A troca de etapa não zera o tempo automaticamente. Ao chegar a zero, a contagem regressiva aguarda a decisão da arbitragem.</p></form></details>` : ""}</div><div id="mesa-avisos" ${operationPanel === "avisos" ? "" : "hidden"}><h3>Aviso oficial da partida</h3><p class="muted">${canPublishMatchNotice(m.id) ? "A mensagem fica visível na ficha pública do jogo." : "A publicação exige autorização para esta partida."}</p><form id="public-notice"><fieldset ${canPublishMatchNotice(m.id) ? "" : "disabled"}><label>Mensagem pública<textarea name="notice" maxlength="300" ${locked ? "disabled" : ""}>${esc(m.publicNotice || "")}</textarea></label><p><button ${locked ? "disabled" : ""}>Publicar aviso</button> <button name="noticeAction" value="clear" ${locked || !m.publicNotice ? "disabled" : ""}>Retirar aviso</button></p></fieldset></form></div></div></div><div class="console-actions"><div class="card quick-panel"><span class="tag">LANÇAMENTO RÁPIDO</span><h2>Marcar ponto</h2><p class="muted">Selecione o atleta, se desejar, e toque na pontuação da equipe.</p><div class="quick-grid">${quick}</div>${!live ? '<p class="public-notice">Os lançamentos ficam disponíveis quando o jogo está Ao vivo.</p>' : ""}
    ${quickMatchControls(m,locked,live,c)}</div><div class="card"><details><summary>Cartões, faltas e outros lances</summary>${
    locked ? "<p>Partida bloqueada.</p>" : `<form id="event"><div class="formgrid">${select("Equipe", "side", matchSideOptions(m))}
      ${select("Tipo de lance", "kind", '<option value="">Selecione um lance</option>' +
        options(["cartão amarelo", "cartão vermelho", "falta", "tempo", "observação"], x => x, x => x))}
      ${select("Atleta (opcional)", "player", matchPlayerOptions(m, 0, "Sem atleta"))}
      </div><label>Detalhes<textarea name="text" maxlength="500"></textarea></label>
      <button class="primary" ${!live ? "disabled" : ""}>Registrar lance</button></form>`
  }</details></div><div class="card"><details><summary>Substituições de atletas e goleiros</summary>${
    locked ? "<p>Partida bloqueada.</p>" : `<form id="match-substitution"><div class="formgrid">
      ${select("Equipe", "side", matchSideOptions(m))}
      ${select("Tipo de substituição", "category", '<option value="player">Jogador de linha / atleta</option><option value="keeper">Goleiro</option>')}
      ${select("Quem sai", "outgoing", matchPlayerOptions(m, 0, "Selecione quem sai"))}
      ${select("Quem entra", "incoming", matchPlayerOptions(m, 0, "Selecione quem entra"))}
      </div><button class="primary" ${!live ? "disabled" : ""}>Registrar substituição</button></form>`
  }</details></div><div class="card"><details><summary>Troca de técnico</summary>${
    locked ? "<p>Partida bloqueada.</p>" : `<form id="match-coach-change"><div class="formgrid">
      ${select("Equipe", "side", matchSideOptions(m))}
      ${field("Técnico que sai", "outgoing", "text", 'required maxlength="100"')}
      ${field("Técnico que entra", "incoming", "text", 'required maxlength="100"')}
      </div><p class="muted">A troca de técnico é registrada nas ocorrências da partida.</p>
      <button class="primary" ${!live ? "disabled" : ""}>Registrar troca de técnico</button></form>`
  }</details></div><div class="card"><h3>Observações operacionais da súmula</h3>${role === "admin" ? `<form id="notes"><label for="match-sheet-notes">Ocorrências e complementos</label><p class="muted">Para registrar autores de gols após o jogo, informe equipe, atleta e minuto, se souber. O complemento fica na súmula.</p><textarea id="match-sheet-notes" name="notes" maxlength="5000" placeholder="Ex.: 1B — João Silva (2 gols), aos 8 e 15 minutos.">${esc(m.notes)}</textarea><p><button>Salvar observações</button></p></form>` : `<p>${esc(m.notes || "Sem observações.")}</p><p class="muted">Edição exclusiva do administrador.</p>`}</div></div></div><div class="card"><h3>Histórico da partida</h3><details><summary>Correções e retificações</summary><p>Anule o lance incorreto com justificativa: gol/ponto, cartão, falta, substituição ou pedido de tempo. O registro original permanece no histórico. Para substituir um lançamento errado por outro, anule e registre o correto.</p><p>O operador precisa da permissão de anulações e só corrige suas partidas abertas. Após encerramento ou homologação, e para pontos de sets já fechados, a retificação é exclusiva do administrador. A situação da partida e o relógio são preservados.</p><p>Para incluir um lance que faltou após o encerramento, o administrador reabre com motivo, registra o lance e encerra/homologa novamente. Situação, relógio, etapa e vínculo ao campeonato são corrigidos pelos respectivos controles, sem apagar o histórico.</p></details>${
    m.events
      .slice()
      .reverse()
      .map(
        (e) =>
          `<div class="event"><div><b>${esc(eventLabel(e, m))}</b> ${[0, 1].includes(e.side) ? esc(name([m.home, m.away][e.side])) : ""}</div><p>${esc(eventDescription(e))}</p><small>${esc(format(e.at))} • ${e.gameMs != null ? "Jogo " + prettyTime(e.gameMs) + " • " : ""}Operador ${esc(responsibleLabel(e))} • Etapa ${esc(e.stage || "—")}${e.player ? " • " + esc(m.roster.find((p) => p.id === e.player)?.name || "") : ""}</small>${role === "admin" && ["ponto","cartão amarelo","cartão vermelho","falta","substituição","tempo"].includes(e.type) && (e.type!=="ponto" || e.value > 0) && !e.correctionOf && !m.events.some((x) => x.correctionOf === e.id) ? ` <button data-correct="${e.id}">Anular lance com motivo</button>` : ""}</div>`,
      )
      .join("") || empty("Use Ver lances anteriores nesta seção para consultar o histórico operacional. A auditoria completa permanece com o administrador.")
  }</div>`;
  return window.ArenaOperation?.build?window.ArenaOperation.build(m,markup,{account:C.demo?"treinamento-"+role:user?.uid||role,standby,chooser,rosterHTML:standby?"<p>Nenhum elenco selecionado.</p>":operationRosterPanel(m),monitorEvent:monitorLastEvent(m),followClock:canUseCabin(m)&&(!locked||followedGameClock()?.id===m.id),clockFollowed:followedGameClock()?.id===m.id,layoutRemote:!C.demo&&user?cloud?.operationLayout?.(user.uid):null}):standby?`<fieldset disabled inert>${markup}</fieldset>`:markup;
}
document.addEventListener("click",async event=>{
 const button=event.target.closest("[data-return-normal-clock]");if(!button||!admin||!selected)return;
 const id=selected,m=state.matches.find(m=>m.id===id);if(!m||m.status!=="Ao vivo")return;
 try{
  const started=m.addedTime?.phase==="started"||Object.hasOwn(m.clock?.segments||{},"acrescimos");
  if(!started){await dispatch({type:"addedTime",matchId:id,minutes:0});toast("Anúncio de acréscimos retirado.");return;}
  if(m.clock?.running){if(!confirm("Parar o relógio dos acréscimos para configurar o retorno ao tempo normal?"))return;await dispatch({type:"clock",matchId:id,command:"parar"});}
  if(selected!==id)return;const settings=$("#clockSettings"),form=$("#clock-config");if(!settings||!form)return;
  settings.open=true;form.elements.clockMode.value="up";form.elements.displayMin.value="";form.elements.displaySec.value="0";form.elements.clockReason.value="Retirada dos acréscimos e retorno ao tempo normal";
  form.scrollIntoView({block:"center"});form.elements.displayMin.focus();toast("Informe os minutos que o relógio normal deve mostrar e salve o ajuste. Depois, inicie o relógio.");
 }catch(error){toast(error.message,true);}
});
// 5 — Importação. Excel/CSV com cabeçalhos reconhecidos e prévia obrigatória.
const aliases = {
  name: [
    "nome",
    "name",
    "time",
    "equipe",
    "jogador",
    "atleta",
    "aluno",
    "nome do time",
    "nome do jogador",
  ],
  short: ["sigla"],
  coach: ["tecnico", "tecnica", "treinador"],
  category: ["categoria"],
  badge: ["escudo", "bandeira", "imagem"],
  teamName: ["equipe", "time", "nome do time"],
  number: ["numero", "camisa"],
  position: ["posicao"],
  reserve: ["reserva", "banco"],
};
const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
function importView() {
  return `<div class="card"><span class="tag">CADASTRO EM LOTE</span><h2>Importar sem complicar</h2><p class="muted">Escolha o tipo, baixe o modelo e preencha até 300 linhas. A importação só acontece após conferir a prévia. Cadastros existentes são sinalizados e não são sobrescritos.</p><div class="formgrid">${select("Tipo de cadastro", "importKind", '<option value="team">Equipes</option><option value="player">Jogadores</option>')}<label>Arquivo Excel ou CSV<input id="importFile" type="file" accept=".xlsx,.csv"></label></div><button data-template>Baixar modelo Excel</button><p class="muted">Ou cole uma tabela com cabeçalho (colunas separadas por tabulação ou ponto e vírgula).</p><textarea id="paste" aria-label="Cole sua tabela"></textarea><p><button data-preview>Preparar prévia da lista</button></p><div id="preview"></div></div>`;
}
function sheetReady() {
  if (!window.XLSX)
    throw Error(
      "Biblioteca Excel indisponível. Confira sua conexão e recarregue a página.",
    );
}
function prepare(rows) {
  const kind = $("[name=importKind]").value;
  pendingImport = null;
  $("#preview").innerHTML = "";
  if (rows.length < 2 || rows.length > 301)
    throw Error("Use cabeçalho e de 1 a 300 linhas.");
  const heads = rows[0].map(norm),
    fields =
      kind === "team"
        ? ["name", "short", "coach", "category", "badge"]
        : ["name", "teamName", "number", "position", "reserve"];
  const maps = {};
  for (const f of fields)
    maps[f] = heads.findIndex((h) => aliases[f].includes(h));
  if (kind === "player") {
    const specific = heads.findIndex((h) =>
      [
        "nome",
        "nome do jogador",
        "jogador",
        "atleta",
        "aluno",
        "name",
      ].includes(h),
    );
    maps.name = specific;
  }
  if (maps.name < 0 || (kind === "player" && maps.teamName < 0))
    throw Error(
      "Cabeçalhos obrigatórios: Nome" +
        (kind === "player" ? " e Equipe" : "") +
        ". Baixe o modelo.",
    );
  const valid = [],
    errors = [],
    seen = new Set();
  rows.slice(1).forEach((row, i) => {
    const d = {};
    for (const f of fields)
      d[f] = maps[f] >= 0 ? String(row[maps[f]] ?? "").trim() : "";
    if (!Object.values(d).some(Boolean)) return;
    d.reserve = ["sim", "true", "1", "reserva", "banco"].includes(
      norm(d.reserve),
    );
    try {
      if (!d.name) throw Error("Nome ausente.");
      const k =
        norm(d.name) + "|" + (kind === "player" ? norm(d.teamName) : "");
      if (seen.has(k)) throw Error("Duplicado no arquivo.");
      let draft = { ...d };
      if (kind === "player") {
        const t = state.teams.find((t) => norm(t.name) === norm(d.teamName));
        if (!t) throw Error("Equipe não cadastrada: " + d.teamName);
        draft.team = t.id;
        d.teamName = t.name;
      }
      D.reduce(state, { type: kind, data: draft });
      seen.add(k);
      valid.push(d);
    } catch (e) {
      errors.push("Linha " + (i + 2) + ": " + e.message);
    }
  });
  pendingImport = {
    type: "import",
    kind,
    rows: valid,
    importLabel: $("#importFile")?.files[0]?.name || "Lista colada",
  };
  $("#preview").innerHTML =
    `<h3>Prévia: ${valid.length} válidos • ${errors.length} com problemas</h3>${errors.length ? '<p class="danger">' + errors.map(esc).join("<br>") + "</p>" : ""}${table(
      fields.map(
        (f) =>
          ({
            name: "Nome",
            short: "Sigla",
            coach: "Técnico",
            category: "Categoria",
            badge: "Escudo",
            teamName: "Equipe",
            number: "Número",
            position: "Posição",
            reserve: "Reserva",
          })[f],
      ),
      valid.map((r) =>
        tr(
          fields.map((f) =>
            typeof r[f] === "boolean" ? (r[f] ? "Sim" : "Não") : r[f],
          ),
        ),
      ),
    )}<p><button data-confirm-import class="primary" ${valid.length ? "" : "disabled"}>Confirmar ${valid.length} cadastros válidos</button></p><small>Linhas com problemas serão ignoradas. No Firebase, cada linha válida tem gravação e auditoria próprias; se houver interrupção, prepare outra prévia.</small>`;
}
// 6 — Relatórios. PDF usa a impressão do navegador; Excel contém várias abas.
function reportRosterClass(player) {
  return player.className?.trim() ||
    state.players.find(item => item.id === player.id)?.className?.trim() ||
    team(player.originTeam || player.team).className?.trim() || "Não informada";
}
function reportTeamClass(match, teamId) {
  const registered = team(teamId).className?.trim();
  if (registered) return registered;
  return [...new Set((match.roster || []).filter(player => player.team === teamId && !player.originTeam)
    .map(reportRosterClass).filter(label => label !== "Não informada"))].join(", ") || "Não informada";
}
function reportPDFData(m,branding=state.partners) {
  return {
          title: matchCompetitionLabel(m),
          organizationLogo: state.settings?.logo || "",
          documentBranding:window.ArenaDocuments?.model(branding,"matchSheets",state.settings.logo||"",registrationStyleWithCurrentLogos().schoolLogo||"")||null,
          sport: m.sport,
          home: name(m.home),
          away: name(m.away),
          homeClass: reportTeamClass(m,m.home),
          awayClass: reportTeamClass(m,m.away),
          badges: [team(m.home).badge || "", team(m.away).badge || ""],
          score: gameResult(m).join(" x "),
          date: format(m.date),
          place: m.place || "Não informado",
          referees: m.referees || "Não informada",
          status: m.status,
          stage: m.stage,
          clock: m.clock ? M.clockText(m) : "Não utilizado",
          notice: m.publicNotice || "",
          sets: m.sets.map((s) => s.score.join(" x ")).join(" / "),
          coaches: m.coaches?.join(" / ") || "Não informados",
          roster: m.roster.map((p) => [
            name(p.team),
            p.name,
            reportRosterClass(p),
            p.number,
            p.position,
            lineupLabel(p.reserve),
          ]),
          events: m.events.map((e) => [
            format(e.at) +
              (e.gameMs != null ? "\nJogo " + prettyTime(e.gameMs) : ""),
            e.stage || "—",
            eventLabel(e, m),
            ([0, 1].includes(e.side) ? name([m.home, m.away][e.side]) : "") +
              (e.player
                ? "\n" + (m.roster.find((p) => p.id === e.player)?.name || "")
                : ""),
            eventDescription(e),
            responsibleLabel(e),
          ]),
          notes: m.notes,
        };
}
function reportMatch(m) {
  const sc = gameResult(m);
  const roster = [m.home, m.away]
    .map(
      (id, index) =>
        `<section class="roster-block"><h3>${esc(name(id))}</h3><p class="report-team-class"><strong>Turma:</strong> ${esc(reportTeamClass(m,id))}</p><p>Técnico(a): ${esc(m.coaches?.[index] || "Não informado")}</p>${table(
          ["Atleta", "Turma", "Nº", "Posição", "Escalação"],
          m.roster
            .filter((p) => p.team === id)
            .map((p) =>
              tr([
                p.name,
                reportRosterClass(p),
                p.number,
                p.position,
                lineupLabel(p.reserve),
              ]),
            ),
        )}</section>`,
    )
    .join("");
  const rows = m.events
    .map(
      (e) =>
        `<tr><td>${esc(format(e.at))}<small class="cell-sub">${e.gameMs != null ? "Jogo " + prettyTime(e.gameMs) : ""}</small></td><td>${esc(e.stage || "—")}</td><td>${esc(eventLabel(e, m))}</td><td>${[0, 1].includes(e.side) ? esc(name([m.home, m.away][e.side])) : "—"}${e.player ? '<small class="cell-sub">' + esc(m.roster.find((p) => p.id === e.player)?.name || "") + "</small>" : ""}</td><td>${esc(eventDescription(e))}</td><td>${esc(responsibleLabel(e))}</td></tr>`,
    )
    .join("");
  const organizationLogo = state.settings?.logo || "";
  const logoIsSafe = /^https:\/\//i.test(organizationLogo) || /^data:image\/(png|jpeg|webp);base64,/i.test(organizationLogo);
  const organizationLogoMarkup = logoIsSafe ? `<img src="${esc(organizationLogo)}" alt="Logo da organização" style="display:block;max-width:46px;max-height:46px;object-fit:contain;margin-right:12px">` : "";
  const brandingHeader = documentBrandingMarkup("matchSheets", "header");
  const logoHeader = documentBrandingActive("matchSheets")
    ? (brandingHeader ? `<div style="flex:0 1 auto;min-width:0;max-width:42%">${brandingHeader}</div>` : "")
    : organizationLogoMarkup;
  return `<article class="card report-sheet"><div class="report-header" style="display:flex;align-items:center;gap:10px"><div style="display:flex;align-items:center;min-width:0;flex:1;gap:12px">${logoHeader}<div style="min-width:0"><span class="tag">SÚMULA DA PARTIDA</span><h2>${esc(matchCompetitionLabel(m))} • ${esc(m.sport)}</h2></div></div><span class="report-brand">WagnerBIZZA</span></div><div class="report-score"><div>${badge(team(m.home))}<strong>${esc(name(m.home))}</strong></div><b>${sc.join(" × ")}</b><div>${badge(team(m.away))}<strong>${esc(name(m.away))}</strong></div></div><section class="report-game-guide"><h3>Onde e quando é o jogo</h3><p><strong>Local:</strong> ${esc(m.place || "Não informado")}<br><strong>Data e horário:</strong> ${esc(format(m.date))}</p><p>Confira os times, as turmas e a escalação abaixo. As ocorrências e as assinaturas ficam no fim da súmula.</p></section><div class="report-meta"><p><b>Arbitragem / mesa:</b> ${esc(m.referees || "Não informada")}<br><b>Situação:</b> ${esc(m.status)} • <b>Etapa:</b> ${esc(m.stage)} • <b>Relógio:</b> ${m.clock ? M.clockText(m) : "Não utilizado"}</p></div>${m.publicNotice ? '<p class="report-alert"><b>Aviso:</b> ' + esc(m.publicNotice) + "</p>" : ""}${m.sets.length ? "<p><b>Parciais:</b> " + m.sets.map((s) => esc(s.score.join(" × "))).join(" / ") + "</p>" : ""}<div class="roster-grid">${roster}</div><h3>Histórico e ocorrências</h3><div class="tablewrap report-events"><table><thead><tr><th>Horário / jogo</th><th>Etapa</th><th>Acontecimento</th><th>Equipe / atleta</th><th>Descrição / motivo</th><th>Responsável</th></tr></thead><tbody>${rows || '<tr><td colspan="6">Nenhum lançamento carregado.</td></tr>'}</tbody></table></div><small>Nomes antigos são recuperados do cadastro disponível; quando ausentes, o UID é preservado.</small><section class="report-notes"><h3>Observações da súmula</h3><p>${esc(m.notes || "Sem observações.")}</p></section><section class="signatures"><div>Árbitro(a): __________________________</div><div>Mesa: __________________________</div><div>Responsável da equipe da casa: __________________________</div><div>Responsável da equipe visitante: __________________________</div><small>Súmula do sistema. Campos para assinatura em papel.</small></section>${partnerMarkup("matchSheets")}</article>`;
}
function certificatePanel() {
  return `<section class="card certificate-panel noprint"><span class="tag">EMISSÃO DE DOCUMENTOS</span><h2>Certificados</h2><div class="toolbar"><button type="button" class="primary arena-icon-action" data-certificate-layout>${arenaIcon("gear")} Personalizar logos e assinaturas</button></div><p class="muted">Preencha os dados e clique em Ver prévia. Na prévia, você pode imprimir, salvar em PDF ou baixar os dados em JSON; o sistema não mantém um arquivo permanente de certificados emitidos.</p><datalist id="certificateChampionships">${(state.championships||[]).map(c=>`<option value="${esc(championshipTitle(c))}">${esc(c.sport)}</option>`).join("")}</datalist><form id="arenaCertificateForm"><div class="formgrid">${field("Nome completo do participante", "certificateName", "text", 'required maxlength="120" placeholder="Nome que aparecerá no certificado"')}${field("Participação / reconhecimento", "certificateRole", "text", 'required maxlength="120" value="Participação"')}${field("Evento / campeonato", "certificateEvent", "text", 'required maxlength="150" list="certificateChampionships" placeholder="Nome do evento ou campeonato"')}${field("Modalidade", "certificateSport", "text", 'maxlength="80" placeholder="Ex.: Futebol, Basquete, Vôlei"')}${field("Local", "certificatePlace", "text", 'maxlength="120" placeholder="Cidade ou local do evento"')}${field("Data de emissão", "certificateDate", "date", `required value="${new Date().toISOString().slice(0,10)}"`)}${field("Responsável pela emissão", "certificateIssuer", "text", 'required maxlength="100" value="WagnerBIZZA"')}</div><div class="toolbar"><button class="primary" type="submit">Ver prévia do certificado</button></div></form><div class="certificate-institutional"><h3>Certificado institucional do projeto</h3><p>Documento de reconhecimento da idealização e do desenvolvimento da plataforma Arena Esportiva.</p><div class="toolbar"><button type="button" data-institutional-certificate>Ver prévia institucional</button></div></div><p class="muted">Cada emissão recebe um código identificador. Nesta etapa, o código identifica o documento, mas ainda não representa uma validação pública online nem um registro permanente no Firebase.</p></section>`;
}
function certificateHTML({name:person, role:participation, event, sport, place, date, issuer, institutional=false},branding=state.partners,preview=false) {
  const code = "ARENA-" + new Date().getFullYear() + "-" + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2,10)).replace(/-/g,"").slice(0,12).toUpperCase();
  // Reutiliza o logo já salvo em Configurações, sem criar outro cadastro de imagem.
  const organizationLogo = state.settings?.logo || "";
  const logoIsSafe = /^https:\/\//i.test(organizationLogo) || /^data:image\/(png|jpeg|webp);base64,/i.test(organizationLogo);
  const organizationLogoMarkup = logoIsSafe
    ? `<img class="certificate-logo" src="${esc(organizationLogo)}" alt="Logo da organização">`
    : "";
  const title = institutional ? "CERTIFICADO INSTITUCIONAL" : "CERTIFICADO DE PARTICIPAÇÃO";
  const recipient = institutional ? "Wagner BIZZA" : person;
  const participationLabel = String(participation || "").trim();
  const hasRole = participationLabel && !/^(participação|reconhecimento)$/i.test(participationLabel);
  const participationText = hasRole ? ` participou, na função de ${participationLabel}, do evento ${event}` : ` participou do evento ${event}`;
  const description = institutional
    ? "Pela idealização e pelo desenvolvimento da plataforma Arena Esportiva, em reconhecimento à sua contribuição para a organização e o acompanhamento de competições esportivas."
    : `Certificamos que ${recipient}${participationText}${sport ? `, na modalidade ${sport}` : ""}${place ? `, realizado em ${place}` : ""}.`;
  const issueLine = date ? `Certificado emitido em ${date}.` : "";
  const brand=position=>window.ArenaDocuments?.render(branding,"certificates",position,organizationLogo,registrationStyleWithCurrentLogos().schoolLogo||"")||"";
  const safe = v => esc(v);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} • Arena Esportiva</title><style>@page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;background:#eef1f4;color:#18232e;font-family:Arial,Helvetica,sans-serif}.sheet{width:297mm;height:210mm;margin:0 auto;padding:13mm;background:#fff;position:relative;overflow:hidden}.frame{height:100%;border:2px solid #183b52;padding:12mm 17mm;position:relative;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}.frame:before{content:"";position:absolute;inset:3mm;border:1px solid #b58b45;pointer-events:none}.certificate-logo{position:absolute;top:9mm;left:12mm;display:block;max-width:30mm;max-height:24mm;object-fit:contain}.brand{font-size:13px;font-weight:800;letter-spacing:5px;color:#183b52}.mark{font-size:34px;color:#b58b45;margin:3mm 0}.eyebrow{font-size:13px;letter-spacing:4px;color:#536879;margin:2mm 0}.title{font-family:Georgia,serif;font-size:31px;letter-spacing:2px;color:#183b52;margin:4mm 0 8mm}.intro{font-size:15px;color:#53616c}.recipient{font-family:Georgia,serif;font-size:31px;font-weight:bold;color:#142f42;margin:5mm 0 7mm;border-bottom:1px solid #b58b45;padding:0 15mm 4mm}.description{font-family:Georgia,serif;font-size:17px;line-height:1.65;max-width:220mm;margin:0 auto}.bottom{width:100%;display:flex;justify-content:space-between;align-items:end;margin-top:13mm;font-size:12px;color:#465663}.signature{min-width:65mm;border-top:1px solid #536879;padding-top:3mm}.code{position:absolute;bottom:5mm;right:8mm;font-size:9px;color:#65737d}.seal{position:absolute;top:10mm;right:12mm;border:1px solid #b58b45;border-radius:50%;width:24mm;height:24mm;display:grid;place-content:center;color:#183b52;font-size:9px;font-weight:bold;transform:rotate(12deg)}@media print{body{background:white}.sheet{margin:0;box-shadow:none}}@media screen{.sheet{margin:18px auto;box-shadow:0 8px 35px #0002}}@media(max-width:800px){.sheet{transform-origin:top left;}}${partnerPrintCSS}.frame>.arena-doc-header{justify-content:flex-start;text-align:left}.frame>.arena-doc-header:has(>[data-brand-resource="system"]:only-child){position:absolute;top:9mm;left:12mm;width:auto;margin:0}.frame>.arena-doc-header:has(>[data-brand-resource="system"]:only-child) img{height:auto;max-height:24mm;max-width:30mm}</style></head><body><main class="sheet"><div class="frame">${window.ArenaDocuments?.active(branding,"certificates")?brand("header"):organizationLogoMarkup || '<div class="seal">ARENA<br>ESPORTIVA</div>'}<div class="brand">WAGNERBIZZA • ARENA ESPORTIVA</div><div class="mark">◇</div><div class="eyebrow">RECONHECIMENTO OFICIAL DO PROJETO</div><h1 class="title">${title}</h1><p class="intro">Certificamos para os devidos fins que</p><div class="recipient">${safe(recipient)}</div><p class="description">${safe(description)}${issueLine ? ` <span>${safe(issueLine)}</span>` : ""}</p><div class="bottom"><div class="signature">${safe(issuer || "WagnerBIZZA")}<br>Responsável pela emissão</div><div class="signature">Arena Esportiva<br>Gestão esportiva</div></div>${brand("footer")+brand("background")}<div class="code">Código do documento: ${code}</div></div></main>${preview ? "" : `<script>window.addEventListener('load',()=>{const logo=document.querySelector('.certificate-logo');let printed=false;const print=()=>{if(printed)return;printed=true;setTimeout(()=>window.print(),180)};if(logo&&!logo.complete){logo.addEventListener('load',print,{once:true});logo.addEventListener('error',print,{once:true});setTimeout(print,3000)}else print()});</script>`}</body></html>`;
}
function certificateDocument(data, exportData, layoutOnly = false) {
  const win = window.open("", "_blank");
  if (!win) { toast("Permita janelas pop-up para abrir a prévia do certificado.", true); return; }
  win.opener = null;
  const tools = `<style>
    .certificate-preview-tools { display:flex; flex-wrap:wrap; gap:10px; padding:12px; background:#eef1f4; }
    .certificate-preview-tools button { min-height:44px; padding:8px 14px; font:inherit; cursor:pointer; }
    .certificate-preview-tools { display:block; font:14px Arial,sans-serif; }
    .certificate-preview-actions, .certificate-layout-controls, .certificate-signature-editor {
      display:flex; flex-wrap:wrap; align-items:end; gap:10px; margin-block:8px;
    }
    .certificate-preview-tools label { display:grid; gap:4px; }
    .certificate-preview-tools input, .certificate-preview-tools select { padding:7px; font:inherit; }
    .certificate-preview-tools summary { cursor:pointer; padding:8px 0; font-weight:bold; }
    .certificate-preview-tools [role="status"] { display:block; margin-top:8px; }
    .certificate-preview-tools + .sheet .certificate-signatures {
      width:100%; display:grid; grid-template-columns:repeat(var(--signature-count,2),minmax(0,1fr)); gap:5mm;
    }
    .certificate-preview-tools + .sheet .certificate-signatures .signature {
      min-width:0; overflow-wrap:anywhere; white-space:pre-line;
    }
    .certificate-preview-tools + .sheet .bottom { display:grid; gap:3mm; margin-top:8mm; }
    .sheet[data-logo-align] .arena-doc-brand:not(.arena-doc-background),
    .sheet[data-logo-align] .arena-doc-adjacent { justify-content:var(--certificate-logo-align); }
    main.sheet[data-logo-align] .frame > .arena-doc-header { text-align:var(--certificate-logo-align); }
    .sheet[data-logo-size] .arena-doc-brand:not(.arena-doc-background) img {
      width:var(--certificate-logo-size); max-width:100%;
    }
    main.sheet[data-logo-align] .frame > .arena-doc-header:has(>[data-brand-resource="system"]:only-child),
    main.sheet[data-logo-align] .certificate-logo {
      left:var(--certificate-logo-left); right:var(--certificate-logo-right);
      transform:translateX(var(--certificate-logo-shift));
    }
    main.sheet[data-logo-size] .certificate-logo {
      width:var(--certificate-logo-size); max-height:24mm;
    }
    @media screen {
      main.sheet { zoom:var(--certificate-preview-scale,1); }
      [data-certificate-movable] { cursor:grab; touch-action:none; user-select:none; position:relative; z-index:1; }
      [data-certificate-movable]:active { cursor:grabbing; }
      .sheet .certificate-logo[data-certificate-movable] { position:absolute; }
      [data-certificate-selected] { outline:2px dashed #1687a4; outline-offset:3px; }
    }
    .certificate-preview-tools + .sheet .bottom { width:100%; grid-template-columns:minmax(0,1fr); }
    @media print { .certificate-preview-tools { display:none; } }
  </style><section class="certificate-preview-tools" aria-label="Editor do certificado">
    <div class="certificate-preview-actions">
    ${layoutOnly ? '<p class="muted">Prévia do modelo com dados de exemplo quando o formulário estiver vazio.</p>' : '<button type="button" id="certificate-print" disabled>Imprimir ou salvar PDF</button><button type="button" id="certificate-download">Baixar dados (JSON)</button>'}
    <button type="button" id="certificate-back">Voltar</button>
    </div>
    <details open><summary>Personalizar logos e assinaturas</summary>
      <div class="certificate-layout-controls">
        <label>Alinhamento dos logos
          <select id="certificate-logo-align"><option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option></select>
        </label>
        <label>Tamanho dos logos
          <select id="certificate-logo-size"><option value="">Padrão</option><option value="14">Pequeno</option><option value="22">Médio</option><option value="30">Grande</option></select>
        </label>
      </div>
      <p>Segure e arraste um logo ou uma assinatura na folha. Use os controles para ajustar a posição com precisão.</p>
      <div class="certificate-layout-controls">
        <label>Elemento<select id="certificate-move-target"></select></label>
        <label>Posição horizontal<input type="range" id="certificate-move-x" min="-100" max="100" step="0.5"></label>
        <label>Posição vertical<input type="range" id="certificate-move-y" min="-100" max="100" step="0.5"></label>
        <button type="button" id="certificate-reset-position">Restaurar posição</button>
      </div>
      <div id="certificate-signature-editor"></div>
      <div class="certificate-preview-actions">
        <button type="button" id="certificate-add-signature">Adicionar assinatura</button>
        <button type="button" id="certificate-save-layout">Salvar como padrão neste navegador</button>
        <button type="button" id="certificate-reset-layout">Restaurar padrão</button>
      </div>
      <span id="certificate-layout-status" role="status"></span>
    </details>
  </section>`;
  const html = certificateHTML(data, state.partners, true).replace("<body>", "<body>" + tools);
  win.document.open();
  win.document.write(html);
  win.document.close();
  const sheet = win.document.querySelector("main.sheet");
  const readLayout = setupCertificateLayout(win.document, sheet);
  const fit = () => {
    const available = Math.max(1, win.document.documentElement.clientWidth - 16);
    sheet.style.setProperty("--certificate-preview-scale", String(Math.min(1, available / sheet.offsetWidth)));
  };
  fit();
  win.addEventListener("resize", fit);
  win.document.getElementById("certificate-back").onclick = () => win.close();
  if (layoutOnly) return;
  const print = win.document.getElementById("certificate-print");
  const ready = Promise.all([...sheet.querySelectorAll("img")].map(image => image.decode().catch(() => {})));
  let timeout;
  Promise.race([ready, new Promise(resolve => { timeout = setTimeout(resolve, 5000); })]).then(() => {
    clearTimeout(timeout);
    if (!win.closed) print.disabled = false;
  });
  print.onclick = () => { if (!win.closed) win.print(); };
  win.document.getElementById("certificate-download").onclick = () => download(
    data.institutional ? "certificado-institucional-dados.json" : "certificado-dados.json",
    JSON.stringify({...exportData, layout:readLayout()}, null, 2),
  );
}
let generalAuditRows=[],generalAuditLoaded=false,generalAuditBusy=false,generalAuditSearch="";
function setupCertificateLayout(doc, sheet) {
  const find = id => doc.getElementById("certificate-" + id);
  const alignment = find("logo-align");
  const size = find("logo-size");
  const editor = find("signature-editor");
  const add = find("add-signature");
  const status = find("layout-status");
  const defaults = [...sheet.querySelectorAll(".signature")].map(line => ({
    name:line.firstChild?.textContent || "", title:line.lastChild?.textContent || ""
  }));
  const bottom = sheet.querySelector(".bottom");
  const signatures = doc.createElement("div");
  signatures.className = "certificate-signatures";
  bottom.querySelectorAll(".signature").forEach(line => line.remove());
  bottom.append(signatures);
  const key = "arena-certificate-layout-v1:" + JSON.stringify([user?.uid || "local", !!C.demo]);
  let rows = [];
  let logos = [];
  const positionEditor = setupCertificatePositionEditor(doc,sheet,find);
  const logoElements = [...sheet.querySelectorAll(".certificate-logo,.arena-doc-brand:not(.arena-doc-background) img")];
  function readLayout() {
    return {alignment:alignment.value,size:size.value,logos,signatures:rows.map(row => ({...row}))};
  }
  function update() {
    const value = alignment.value;
    sheet.dataset.logoAlign = value;
    sheet.toggleAttribute("data-logo-size", !!size.value);
    sheet.style.setProperty("--certificate-logo-align", value === "left" ? "start" : value === "right" ? "end" : "center");
    sheet.style.setProperty("--certificate-logo-left", value === "left" ? "12mm" : value === "center" ? "50%" : "auto");
    sheet.style.setProperty("--certificate-logo-right", value === "right" ? "12mm" : "auto");
    sheet.style.setProperty("--certificate-logo-shift", value === "center" ? "-50%" : "0%");
    sheet.style.setProperty("--certificate-logo-size", size.value ? size.value + "mm" : "");
    const movable = logoElements.map((element,index) => ({
      element, label:(element.alt || "Logo") + " " + (index + 1), position:logos[index]
    }));
    const filled = rows.filter(row => row.name.trim() || row.title.trim());
    signatures.style.setProperty("--signature-count", String(Math.max(1, filled.length)));
    signatures.replaceChildren(...filled.map(row => {
      const line = doc.createElement("div");
      line.className = "signature";
      line.textContent = [row.name.trim(), row.title.trim()].filter(Boolean).join("\n");
      movable.push({element:line,label:row.name.trim() || row.title.trim(),position:row});
      return line;
    }));
    positionEditor(movable);
  }
  function drawEditor() {
    editor.innerHTML = rows.map((row, index) => `<div class="certificate-signature-editor">
      <label>Nome da assinatura ${index + 1}<input data-signature-field="name" maxlength="80" value="${esc(row.name)}"></label>
      <label>Cargo ou função<input data-signature-field="title" maxlength="80" value="${esc(row.title)}"></label>
      <button type="button" aria-label="Remover assinatura ${index + 1}">Remover</button>
    </div>`).join("");
    [...editor.children].forEach((line, index) => {
      line.oninput = event => {
        rows[index][event.target.dataset.signatureField] = event.target.value;
        update();
      };
      line.querySelector("button").onclick = () => {
        rows.splice(index, 1);
        drawEditor();
        add.focus();
      };
    });
    add.disabled = rows.length >= 4;
    update();
  }
  function load(layout = {}) {
    alignment.value = ["left","center","right"].includes(layout.alignment) ? layout.alignment : "left";
    size.value = ["14","22","30"].includes(layout.size) ? layout.size : "";
    const offset = value => Number.isFinite(value) ? Math.max(-100,Math.min(100,value)) : 0;
    logos = logoElements.map((_,index) => ({x:offset(layout.logos?.[index]?.x),y:offset(layout.logos?.[index]?.y)}));
    rows = (Array.isArray(layout.signatures) ? layout.signatures : defaults).slice(0,4).map(row => ({
      name:String(row?.name ?? "").slice(0,80),title:String(row?.title ?? "").slice(0,80),x:offset(row?.x),y:offset(row?.y)
    }));
    drawEditor();
  }
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  load(saved || {});
  alignment.onchange = size.onchange = update;
  add.onclick = () => {
    if (rows.length >= 4) return;
    rows.push({name:"",title:"",x:0,y:0});
    drawEditor();
    editor.lastElementChild.querySelector("input").focus();
  };
  find("save-layout").onclick = () => {
    try {
      localStorage.setItem(key, JSON.stringify(readLayout()));
      status.textContent = "Modelo salvo neste navegador.";
    } catch { status.textContent = "O navegador não permitiu salvar o modelo."; }
  };
  find("reset-layout").onclick = () => {
    load();
    try {
      localStorage.removeItem(key);
      status.textContent = "Modelo original restaurado.";
    } catch { status.textContent = "Modelo restaurado nesta prévia."; }
  };
  return readLayout;
}

function setupCertificatePositionEditor(doc, sheet, find) {
  const target = find("move-target");
  const horizontal = find("move-x");
  const vertical = find("move-y");
  const reset = find("reset-position");
  let items = [];
  const paint = ({element,position}) => {
    element.style.translate = `${position.x * sheet.offsetWidth / 100}px ${position.y * sheet.offsetHeight / 100}px`;
  };
  function select() {
    const item = items[target.selectedIndex];
    for (const entry of items) entry.element.toggleAttribute("data-certificate-selected", entry === item);
    horizontal.disabled = vertical.disabled = reset.disabled = !item;
    horizontal.value = item?.position.x ?? 0;
    vertical.value = item?.position.y ?? 0;
  }
  function move(item,x,y) {
    const bounds = sheet.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const rect = item.element.getBoundingClientRect();
    const baseX = rect.left - bounds.left - item.position.x * bounds.width / 100;
    const baseY = rect.top - bounds.top - item.position.y * bounds.height / 100;
    const clamp = (value,start,length,total) =>
      Math.max(-start / total * 100, Math.min((total - length - start) / total * 100,value));
    item.position.x = clamp(x,baseX,rect.width,bounds.width);
    item.position.y = clamp(y,baseY,rect.height,bounds.height);
    paint(item);
    select();
  }
  target.onchange = select;
  horizontal.oninput = vertical.oninput = () => move(items[target.selectedIndex],+horizontal.value,+vertical.value);
  reset.onclick = () => move(items[target.selectedIndex],0,0);
  return next => {
    const previous = items[target.selectedIndex]?.position;
    items = next;
    target.replaceChildren(...items.map(item => {
      const option = doc.createElement("option");
      option.textContent = item.label;
      return option;
    }));
    target.selectedIndex = Math.max(0,items.findIndex(item => item.position === previous));
    target.disabled = !items.length;
    items.forEach((item,index) => {
      const {element,position} = item;
      element.dataset.certificateMovable = "";
      element.draggable = false;
      paint(item);
      element.onpointerdown = event => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        target.selectedIndex = index;
        select();
        element.setPointerCapture(event.pointerId);
        const start = {x:position.x,y:position.y,clientX:event.clientX,clientY:event.clientY};
        element.onpointermove = pointer => {
          if (pointer.pointerId !== event.pointerId) return;
          const bounds = sheet.getBoundingClientRect();
          move(item,start.x + (pointer.clientX-start.clientX)*100/bounds.width,
            start.y + (pointer.clientY-start.clientY)*100/bounds.height);
        };
        element.onlostpointercapture = () => { element.onpointermove = null; };
      };
    });
    select();
  };
}

function filteredAuditRows(rows=generalAuditRows) {
 const normalize=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const q=normalize(generalAuditSearch);
 return rows.filter(r=>!q||normalize([responsibleLabel(r),r.target,r.entity,JSON.stringify(r.detail),JSON.stringify(r.before),JSON.stringify(r.after)].join(" ")).includes(q));
}
function auditReportDate(value){
 if(!value)return "Data não informada";
 const date=value?.toDate?.()||new Date(value||0);
 return Number.isNaN(date.getTime())?"Data não informada":date.toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
}
function auditReportValue(value){
 if(value==null)return "—";
 if(typeof value==="boolean")return value?"Sim":"Não";
 if(Array.isArray(value))return value.length>6?`${value.length} itens`:value.join(", ")||"Nenhum";
 const text=typeof value==="object"?JSON.stringify(value):String(value);
 return text.length>180?text.slice(0,177)+"…":text;
}
function auditReportPreview(sample){
 if(!generalAuditLoaded&&!sample)return '<p class="muted">Clique em Consultar alterações para ver os registros do Firebase. A consulta inclui cadastros, partidas, configurações, permissões e exclusões.</p>';
 const rows=(sample||filteredAuditRows()).slice().sort((a,b)=>(b.at?.toMillis?.()||0)-(a.at?.toMillis?.()||0));
 if(!rows.length)return documentReportHeader("Relatório geral de alterações","auditReports")+empty("Nenhuma alteração registrada.");
 const entityNames={settings:"Configurações",teams:"Equipe",players:"Jogador",matches:"Partida",championships:"Campeonato",users:"Acesso de usuário"};
 const details=(items,open=false)=>items.map(r=>{
  const before=r.before||{},after=r.after||{},keys=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>!["_audit","_updatedAt","updatedAt","createdAt","revision","auditId"].includes(k)&&JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null));
  const changes=keys.map(k=>tr([k,auditReportValue(before[k]),auditReportValue(after[k])]));
  const description=[r.detail?.text,r.detail?.reason?`Motivo: ${r.detail.reason}`:""].filter(Boolean).join(" • ");
  const target=after.name||before.name||r.target||"—";
  return `<details class="event" ${open?"open":""}><summary>${esc(auditReportDate(r.at))} • ${esc(entityNames[r.entity]||r.entity||"Registro")} • ${esc(r.detail?.type||"Alteração")} • ${esc(target)}</summary><p>Responsável (UID): ${esc(responsibleLabel(r))}<br>ID do registro: ${esc(r.target||"—")}${description?`<br>${esc(description)}`:""}</p>${changes.length?table(["Campo","Antes","Depois"],changes):'<p class="muted">Sem diferenças de campos disponíveis.</p>'}${keys.length>changes.length?`<small>Exibindo ${changes.length} de ${keys.length} campos alterados.</small>`:""}</details>`;
 }).join("");
 return `${documentReportHeader("Relatório geral de alterações","auditReports")}<p class="muted" role="status">${rows.length} alteração(ões) encontradas. Os horários são de Brasília.</p><div class="audit-screen-only">${details(rows)}</div><div class="audit-print-only">${details(rows,true)}</div>${partnerMarkup("auditReports")}`;
}
function generalAuditPanel(){
 return `<section class="card noprint"><h2>Relatório geral de alterações</h2><p>Consulte as alterações registradas no Firebase: equipes, jogadores, campeonatos, partidas, configurações, permissões de operadores e exclusões de partidas de teste. A prévia inclui todos os registros que correspondem à pesquisa. Abra um registro para conferir os campos.</p>${field("Pesquisar nome, UID, campeonato, equipe ou acontecimento","audit-search","search",`value="${esc(generalAuditSearch)}"`)}<p>Deixe a pesquisa vazia para incluir todos os registros.</p><div class="toolbar"><button type="button" data-audit-view ${generalAuditBusy?"disabled":""}>${generalAuditBusy?"Consultando…":generalAuditLoaded?"Atualizar e visualizar alterações":"Consultar alterações"}</button>${documentPreviewActions('<button type="button" data-audit-pdf>Imprimir / salvar relatório em PDF</button><button type="button" data-audit-json>Baixar relatório completo (JSON)</button><button type="button" data-audit-excel>Baixar relatório completo (Excel)</button>')}</div></section><div id="generalAuditOutput">${auditReportPreview()}</div>`;
}
function documentMatches(includeSelection = true) {
 const f=documentFilters;
 return state.matches.filter(m=>{
  const day=String(m.date||"").slice(0,10);
  return (!includeSelection||!reportFilter||m.id===reportFilter)
   && (!f.championship||m.championshipId===f.championship)
   && (!f.sport||m.sport===f.sport) && (!f.status||m.status===f.status)
   && (!f.from||day>=f.from) && (!f.to||day<=f.to)
   && matchesSearch(searchText(f.query),matchSearchFields(m));
 }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function responsibleLabel(e) {
 const id=e.actor||"";
 const person=(state.users||[]).find(p=>p.id===id);
 const title=e.actorName||person?.name||person?.email||(id===user?.uid?(user.displayName||user.email):"");
 const adminActor=e.actorRole==="admin"||cloud?.isAdministratorUID?.(id);
 return `${title||"Nome não disponível"} • ${adminActor?"Administrador":e.actorRole==="operator"||person?"Operador":"Perfil não registrado"}${id?" • UID: "+id:""}`;
}
function reportMatchSelector() {
 if (reportFilter && !documentMatches(false).some(m=>m.id===reportFilter)) reportFilter="";
 const f=documentFilters;
 const pick=(label,key,rows)=>select(label,"document-"+key,'<option value="">Todos</option>'+rows.map(([id,text])=>`<option value="${esc(id)}" ${f[key]===id?"selected":""}>${esc(text)}</option>`).join(""));
 return `<div class="formgrid">${pick("Campeonato / temporada","championship",(state.championships||[]).map(c=>[c.id,championshipTitle(c)+" • "+c.sport+(c.category?" • "+c.category:"")]))}${pick("Modalidade","sport",[...new Set(state.matches.map(m=>m.sport))].map(v=>[v,v]))}${pick("Situação","status",[...new Set(state.matches.map(m=>m.status))].map(v=>[v,v]))}${field("Pesquisar equipe, campeonato, local ou ID","document-query","search",`value="${esc(f.query)}"`)}${field("De","document-from","date",`value="${esc(f.from)}"`)}${field("Até","document-to","date",`value="${esc(f.to)}"`)}${select("Partida","reportMatch",'<option value="">Todas as partidas filtradas</option>'+options(documentMatches(false),m=>m.id,m=>name(m.home)+" × "+name(m.away)+" • "+format(m.date)+" • "+(m.competition||"Avulsa")))}</div><p role="status">${documentMatches().length} partida(s) selecionada(s). Os filtros são usados na visualização e nas exportações.</p><button type="button" data-document-clear>Limpar filtros dos documentos</button>`;
}
let documentPreviewKey = "";
function documentPreviewIdentity() {
  return JSON.stringify([C.demo ? "demo" : user?.uid, role, section, reportFilter, documentFilters, generalAuditSearch]);
}
function documentPreviewReady() {
  return documentPreviewKey === documentPreviewIdentity();
}
function documentPreviewActions(actions) {
  return `<button type="button" data-document-preview>Ver prévia completa</button><div class="toolbar document-preview-actions" ${documentPreviewReady() ? "" : "hidden"}>${actions}</div>`;
}
function focusDocumentPreview() {
  const output = $(section === "auditReports" ? "#generalAuditOutput" : "#reportOutput");
  if (!output) return;
  output.tabIndex = -1;
  output.focus({preventScroll:true});
  scrollBelowPinnedCards(output);
}
function showMatchPDFPreview(pdf) {
  const previous = $("#arenaMatchPDFPreview");
  if (previous?.open) previous.close();
  const url = URL.createObjectURL(pdf.output("blob"));
  const dialog = document.createElement("dialog");
  dialog.id = "arenaMatchPDFPreview";
  dialog.className = "personal-tools-dialog noprint";
  dialog.setAttribute("aria-labelledby", "arenaMatchPDFTitle");
  dialog.innerHTML = `<div class="arena-dialog-heading"><h2 id="arenaMatchPDFTitle">Prévia da súmula em PDF</h2><button type="button" class="arena-close-x" aria-label="Fechar prévia" title="Fechar prévia">×</button></div><div class="personal-tools-content"><iframe title="Todas as páginas da súmula" style="width:100%;height:55dvh;border:0;background:#fff"></iframe></div><div class="toolbar personal-tools-footer"><a class="button" target="_blank" rel="noopener">Abrir PDF em outra aba</a><a class="button" download="sumula-esportiva-WagnerBIZZA.pdf">Baixar PDF</a></div>`;
  dialog.querySelector("iframe").src = url;
  for (const link of dialog.querySelectorAll("a")) link.href = url;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.addEventListener("close", () => { dialog.remove(); URL.revokeObjectURL(url); }, {once:true});
  document.body.append(dialog);
  dialog.showModal();
}
function matchSheetsView() {
 return `<section class="card noprint"><h2>Súmulas</h2><p>Escolha uma partida para visualizar sua súmula, imprimir ou salvar em PDF. A exportação JSON contém os dados das partidas selecionadas.</p>${reportMatchSelector()}<div class="toolbar">${documentPreviewActions('<button type="button" data-report-pdf>Ver arquivo PDF</button><button type="button" data-report-print>Imprimir prévia</button><button type="button" data-match-json>Baixar súmula (JSON)</button>')}</div></section><div id="reportOutput">${documentMatches().map(reportMatch).join("") || empty("Cadastre uma partida para gerar a súmula.")}</div>`;
}
function documentReportHeader(title,surface="") {
 const logo=state.settings.logo||"";
 const safe=/^https:\/\//i.test(logo)||/^data:image\/(png|jpeg|webp);base64,/i.test(logo);
 const logoHeader=documentBrandingMarkup(surface,"header");
 const headerBrand=logoHeader ? `<div style="flex:0 1 auto;min-width:0;max-width:42%">${logoHeader}</div>` : "";
 return `<div class="document-report-header">${documentBrandingActive(surface)?headerBrand:safe?`<img class="document-report-logo" src="${esc(logo)}" alt="Logo da organização">`:""}<div class="document-report-titles"><p>${esc(systemDisplayName())}</p><h2>${esc(title)}</h2></div><span class="report-brand">WagnerBIZZA</span></div>`;
}
async function prepareReportImages(selector) {
 const images=[...document.querySelectorAll(selector+" img")].filter(image=>!image.complete);
 await Promise.all(images.map(image=>new Promise(resolve=>{
  let timer;
  const done=()=>{clearTimeout(timer);image.removeEventListener("load",done);image.removeEventListener("error",done);resolve();};
  image.addEventListener("load",done,{once:true});image.addEventListener("error",done,{once:true});timer=setTimeout(done,5000);
  if(image.complete)done();
 })));
}
function sportsReportPreview(){
 const matches=documentMatches();
 if(!matches.length)return `<section class="card">${documentReportHeader("Relatório esportivo","reports")}${empty("Nenhuma partida corresponde à seleção.")}${partnerMarkup("reports")}</section>`;
 return `<section class="card">${documentReportHeader("Relatório esportivo","reports")}<h3>Resultados das partidas • ${matches.length}</h3>${table(["Modalidade","Campeonato","Equipe da casa","Equipe visitante","Placar","Data","Local","Situação"],matches.map(m=>tr([m.sport,matchCompetitionLabel(m),matchTeamReportLabel(m,m.home),matchTeamReportLabel(m,m.away),gameResult(m).join(" × "),format(m.date),m.place||"Não informado",m.status])))}${partnerMarkup("reports")}</section>`;
}
const reportCenterSections = {
  games: { title: "Jogos e resultados", columns: ["Jogo", "Esporte", "Data", "Situação", "Placar"] },
  teams: { title: "Equipes nos jogos", columns: ["Equipe", "Turma", "Jogos na seleção"] },
  cards: { title: "Cartões recentes", columns: ["Jogo", "Equipe", "Cartão", "Jogador"] },
};
const reportCenterOrder = Object.keys(reportCenterSections);
let reportCenterView = "games";
let reportCenterMatch = "";
let reportCenterSelected = new Set(reportCenterOrder);

function reportCenterRows() {
  const games = state.matches.filter(m => m.testData !== true && (!reportCenterMatch || m.id === reportCenterMatch));
  const teamCounts = new Map();
  const cards = [];
  for (const match of games) {
    for (const id of new Set([match.home, match.away])) {
      const entry = teamCounts.get(id) || {count:0, classes:new Set()};
      entry.count++;
      const teamClass = reportTeamClass(match,id);
      if (teamClass !== "Não informada") entry.classes.add(teamClass);
      teamCounts.set(id, entry);
    }
    const label = matchTeamReportLabel(match,match.home) + " × " + matchTeamReportLabel(match,match.away);
    const events = match.publicEvents || [];
    const corrected = new Set(events.map(event => event.correctionOf).filter(Boolean));
    for (const event of events) {
      if (!["cartão amarelo", "cartão vermelho"].includes(event.type) ||
          ![0, 1].includes(event.side) || event.correctionOf || corrected.has(event.id)) continue;
      cards.push([label, name([match.home, match.away][event.side]), event.type, event.playerName || "—"]);
    }
  }
  return {
    games: games.map(m => [matchTeamReportLabel(m,m.home) + " × " + matchTeamReportLabel(m,m.away), m.sport, format(m.date), m.status, gameResult(m).join(" × ")]),
    teams: [...teamCounts].map(([id, entry]) => [name(id), [...entry.classes].join(", ") || "Não informada", entry.count]).sort((a,b) => a[0].localeCompare(b[0], "pt-BR")),
    cards,
  };
}

function reportCenterIDs() {
  return reportCenterView === "total"
    ? reportCenterOrder.filter(id => reportCenterSelected.has(id))
    : [reportCenterView];
}
function reportCenterMarkup(ids, rows) {
  return ids.map(id => {
    const {title, columns} = reportCenterSections[id];
    return `<section class="card"><h3>${title}</h3>${id === "cards" ? '<p>Mostra somente os cartões entre os lances recentes publicados de cada jogo.</p>' : ""}${rows[id].length ? table(columns, rows[id].map(tr), false) : empty("Nenhum registro na seleção.")}</section>`;
  }).join("") || empty("Escolha ao menos uma seção.");
}
function reportCenter() {
  const tabs = [...Object.entries(reportCenterSections).map(([id, item]) => [id, item.title]), ...(role === "admin" ? [["total","Montar relatório"]] : [])];
  if (!tabs.some(([id]) => id === reportCenterView)) reportCenterView = "games";
  if (!state.matches.some(m => m.id === reportCenterMatch)) reportCenterMatch = "";
  const choices = state.matches.map(m => `<option value="${esc(m.id)}" ${m.id === reportCenterMatch ? "selected" : ""}>${esc(name(m.home) + " × " + name(m.away) + " · " + m.sport + " · " + format(m.date))}</option>`).join("");
  const ids = reportCenterIDs();
  const order = reportCenterOrder.map((id, index) => `<li><label><input type="checkbox" data-center-include="${id}" ${reportCenterSelected.has(id) ? "checked" : ""}> ${reportCenterSections[id].title}</label><div class="toolbar"><button type="button" data-center-move="-1" data-center-id="${id}" aria-label="Subir ${reportCenterSections[id].title}" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-center-move="1" data-center-id="${id}" aria-label="Descer ${reportCenterSections[id].title}" ${index === reportCenterOrder.length - 1 ? "disabled" : ""}>↓</button></div></li>`).join("");
  return `<section class="card noprint report-center-controls"><label>Partida<select data-center-match><option value="">Todas as partidas disponíveis</option>${choices}</select></label>
    <div class="toolbar" aria-label="Seções do relatório">${tabs.map(([id,label]) => `<button type="button" data-center-view="${id}" aria-pressed="${id===reportCenterView}">${label}</button>`).join("")}</div>
    ${role === "admin" ? '<div class="toolbar" aria-label="Documentos detalhados"><button type="button" data-section="matchSheets">Súmulas</button><button type="button" data-section="reports">Relatórios detalhados</button><button type="button" data-section="auditReports">Histórico administrativo</button></div>' : ""}
    ${reportCenterView === "total" ? `<h3>Escolha as seções e a ordem</h3><ol class="report-center-order">${order}</ol>` : ""}
    ${role === "admin" ? `<div class="toolbar"><button type="button" data-center-print ${ids.length ? "" : "disabled"}>Imprimir ou salvar PDF</button><button type="button" data-center-download ${ids.length ? "" : "disabled"}>Baixar dados (JSON)</button></div>` : ""}</section>
    <div id="reportCenterPreview"><h2>Prévia do relatório</h2>${reportCenterMarkup(ids, reportCenterRows())}</div>`;
}
document.addEventListener("change", event => {
  const control = event.target;
  if (!admin || section !== "reportCenter") return;
  if (control.hasAttribute("data-center-match")) reportCenterMatch = control.value;
  else if (role === "admin" && Object.hasOwn(reportCenterSections, control.dataset.centerInclude)) {
    if (control.checked) reportCenterSelected.add(control.dataset.centerInclude);
    else reportCenterSelected.delete(control.dataset.centerInclude);
  } else return;
  render();
});
document.addEventListener("click", event => {
  if (!admin || section !== "reportCenter") return;
  const button = event.target.closest("[data-center-view],[data-center-move],[data-center-print],[data-center-download]");
  if (!button || button.disabled) return;
  const view = button.dataset.centerView;
  if (Object.hasOwn(reportCenterSections, view) || (view === "total" && role === "admin")) {
    reportCenterView = view;
    render();
    app.querySelector(`[data-center-view="${view}"]`)?.focus({preventScroll:true});
    return;
  }
  if (role !== "admin") return;
  if (button.dataset.centerMove) {
    const index = reportCenterOrder.indexOf(button.dataset.centerId);
    const next = index + Number(button.dataset.centerMove);
    if (index < 0 || ![-1,1].includes(Number(button.dataset.centerMove)) || next < 0 || next >= reportCenterOrder.length) return;
    [reportCenterOrder[index], reportCenterOrder[next]] = [reportCenterOrder[next], reportCenterOrder[index]];
    render();
    app.querySelector(`[data-center-id="${button.dataset.centerId}"][data-center-move="${button.dataset.centerMove}"]:not(:disabled)`)?.focus({preventScroll:true});
  } else if (reportCenterIDs().length) {
    if (button.hasAttribute("data-center-print")) window.print();
    else {
      const rows = reportCenterRows();
      download("arena-resumo-dos-jogos.json", JSON.stringify(reportCenterIDs().map(id =>
        ({titulo:reportCenterSections[id].title, colunas:reportCenterSections[id].columns, linhas:rows[id]})), null, 2));
    }
  }
});

function sportsDetailScreen() {
 const matches = documentMatches();
 if (!documentPreviewReady() || !matches.length) return "";
 return `<details class="card noprint"><summary>Ver elencos, lances e parciais por partida</summary>${matches.map(reportMatch).join("")}</details>`;
}
function reports() {
 return `<section class="card noprint"><h2>Relatórios esportivos</h2><p>Visualize resultados das partidas e exporte os dados selecionados. O Excel detalhado contém resultados, elencos, eventos e parciais.</p>${reportMatchSelector()}<div class="toolbar">${documentPreviewActions('<button type="button" data-sports-report-pdf>Imprimir / salvar relatório em PDF</button><button type="button" data-report-excel class="primary">Baixar relatório (Excel)</button><button type="button" data-sports-report-json>Baixar relatório (JSON)</button>')}</div></section><div id="reportOutput">${sportsReportPreview()}</div>`;
}
document.addEventListener("submit", event => {
  if (event.target?.id !== "arenaCertificateForm") return;
  event.preventDefault();
  if (role !== "admin") { toast("Somente o administrador principal pode emitir certificados.", true); return; }
  const data = new FormData(event.target);
  certificateDocument({name:data.get("certificateName"),role:data.get("certificateRole"),event:data.get("certificateEvent"),sport:data.get("certificateSport"),place:data.get("certificatePlace"),date:new Date(data.get("certificateDate")+"T12:00:00").toLocaleDateString("pt-BR"),issuer:data.get("certificateIssuer")},
    {formato:"arena-certificado-dados-v1",tipo:"participacao",dados:Object.fromEntries(data),geradoEm:new Date().toISOString()});
});
document.addEventListener("click", event => {
  const button = event.target.closest("[data-certificate-layout],[data-institutional-certificate]");
  if (!button) return;
  if (role !== "admin") { toast("Somente o administrador principal pode emitir certificados.", true); return; }
  if (button.hasAttribute("data-certificate-layout")) {
    const form = new FormData($("#arenaCertificateForm"));
    const date = form.get("certificateDate");
    certificateDocument({
      name:form.get("certificateName")?.trim() || "Nome do participante",
      role:form.get("certificateRole")?.trim() || "Participação",
      event:form.get("certificateEvent")?.trim() || "Nome do campeonato",
      sport:form.get("certificateSport"),
      place:form.get("certificatePlace"),
      issuer:form.get("certificateIssuer"),
      date:date ? new Date(date+"T12:00:00").toLocaleDateString("pt-BR") : new Date().toLocaleDateString("pt-BR")
    }, null, true);
    return;
  }
  certificateDocument({date:new Date().toLocaleDateString("pt-BR"),issuer:"WagnerBIZZA",institutional:true},
    {formato:"arena-certificado-dados-v1",tipo:"institucional",titular:"Wagner BIZZA",projeto:"Arena Esportiva",emissor:"WagnerBIZZA",data:new Date().toISOString()});
});

function exportExcel() {
  sheetReady();
  const ms = documentMatches(),
    wb = XLSX.utils.book_new();
  const add = (title, rows, headers) => {
    const sh = XLSX.utils.json_to_sheet(rows, { header: headers });
    sh["!cols"] = headers.map((h) => ({
      wch: Math.min(
        42,
        Math.max(
          h.length + 2,
          ...rows.map((r) => String(r[h] ?? "").length + 2),
          12,
        ),
      ),
    }));
    if (sh["!ref"]) sh["!autofilter"] = { ref: sh["!ref"] };
    XLSX.utils.book_append_sheet(wb, sh, title);
  };
  add(
    "Resultados",
    ms.map((m) => ({
      "ID da partida": m.id,
      Modalidade: m.sport,
      Competição: m.competition,
      Fase: matchPhase(m)?.phase || "",
      "Grupo ou chave": matchPhase(m)?.group || "",
      "Rodada ou confronto": matchPhase(m)?.round || "",
      "Equipe da casa": name(m.home),
      "Turma da casa": reportTeamClass(m,m.home),
      "Equipe visitante": name(m.away),
      "Turma visitante": reportTeamClass(m,m.away),
      "Pontos casa": D.score(m)[0],
      "Pontos visitante": D.score(m)[1],
      "Sets casa": m.sets.filter((s) => s.score[0] > s.score[1]).length,
      "Sets visitante": m.sets.filter((s) => s.score[1] > s.score[0]).length,
      "Data e hora": format(m.date),
      Local: m.place,
      Arbitragem: m.referees,
      Situação: m.status,
      "Tempo exibido": m.clock ? M.clockText(m) : "Não utilizado",
      "Aviso público": m.publicNotice || "",
      Observações: m.notes,
    })),
    [
      "ID da partida",
      "Modalidade",
      "Competição",
      "Equipe da casa",
      "Turma da casa",
      "Equipe visitante",
      "Turma visitante",
      "Pontos casa",
      "Pontos visitante",
      "Sets casa",
      "Sets visitante",
      "Data e hora",
      "Local",
      "Arbitragem",
      "Situação",
      "Tempo exibido",
      "Aviso público",
      "Observações",
    ],
  );
  add(
    "Elencos",
    ms.flatMap((m) =>
      m.roster.map((p) => ({
        "ID da partida": m.id,
        Equipe: name(p.team),
        Atleta: p.name,
        Número: p.number,
        Posição: p.position,
        Escalação: lineupLabel(p.reserve),
      })),
    ),
    ["ID da partida", "Equipe", "Atleta", "Número", "Posição", "Escalação"],
  );
  add(
    "Eventos",
    ms.flatMap((m) =>
      m.events.map((e) => ({
        "ID da partida": m.id,
        "Data e hora": format(e.at),
        "Tempo de jogo":
          e.gameMs != null ? prettyTime(e.gameMs) : "Não registrado",
        Etapa: e.stage || "",
        Acontecimento: eventLabel(e, m),
        Equipe: [0, 1].includes(e.side) ? name([m.home, m.away][e.side]) : "",
        Atleta: m.roster.find((p) => p.id === e.player)?.name || "",
        Pontuação: e.type === "ponto" ? e.value : "",
        Descrição: eventDescription(e),
        Justificativa: e.reason || "",
        "Responsável": responsibleLabel(e),
        "Responsável (UID)": e.actor,
        "ID do lançamento": e.id,
        "Lançamento estornado": e.correctionOf || "",
      })),
    ),
    [
      "ID da partida",
      "Data e hora",
      "Tempo de jogo",
      "Etapa",
      "Acontecimento",
      "Equipe",
      "Atleta",
      "Pontuação",
      "Descrição",
      "Justificativa",
      "Responsável",
      "Responsável (UID)",
      "ID do lançamento",
      "Lançamento estornado",
    ],
  );
  add(
    "Sets",
    ms.flatMap((m) =>
      m.sets.map((x, i) => ({
        "ID da partida": m.id,
        Set: i + 1,
        "Pontos casa": x.score[0],
        "Pontos visitante": x.score[1],
      })),
    ),
    ["ID da partida", "Set", "Pontos casa", "Pontos visitante"],
  );
  XLSX.writeFile(wb, "relatorio-esportivo.xlsx");
}
// O Excel limita o tamanho de cada célula: snapshots grandes são divididos em colunas.
function auditChunks(label, value) {
  const text = JSON.stringify(value);
  const fields = {};
  for (let offset = 0; offset < text.length; offset += 30000)
    fields[label + " " + (1 + offset / 30000)] = text.slice(
      offset,
      offset + 30000,
    );
  return fields;
}
function download(name, value, type = "application/json") {
  const u = URL.createObjectURL(
      new Blob([value], { type }),
    ),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
// 7 — Acesso e aprovação. Senhas ficam somente no Firebase Authentication.
let registrationDraft = null;
let registrationContact = null;
function accessView() {
  const wrap = (content) => `<div class="arena-access-layout"><section class="arena-access-intro"><p class="tag">Central esportiva</p><h1>${esc(systemDisplayName())}</h1><p>Organize campeonatos, registre lances e acompanhe os resultados.</p><a class="button arena-icon-action" href="./apresentacao.html">${arenaIcon("training")} Conhecer a Arena</a></section><section class="card access-card">${content}</section></div>`;
  if (user) {
    const messages = {
      loading: "Conferindo sua autorização…",
      incomplete: "Sua conta foi criada, mas a solicitação de acesso ainda precisa ser concluída.",
      verify: "Confirme seu e-mail pelo link enviado pelo Firebase. A operação também depende da aprovação do administrador principal.",
      pending: "E-mail confirmado. Sua solicitação aguarda aprovação do administrador principal.",
      "removal-requested": "Sua solicitação de exclusão foi enviada ao administrador. Seu acesso está suspenso enquanto aguarda a conclusão.",
      blocked: "Seu acesso está bloqueado. Procure o administrador principal.",
      unauthorized: "Esta conta ainda não está autorizada. Procure o administrador principal."
    };
    return wrap(`<h2>Situação do acesso</h2><p>${esc(user.email || "")}</p><p role="status">${messages[accessStatus] || messages.unauthorized}</p>${accessStatus === "incomplete" ? `<form id="complete-access"><p>Complete seus dados para enviar o pedido ao administrador.</p>
    ${field("Nome completo", "name", "text", `required maxlength="100" autocomplete="name" value="${esc(registrationDraft?.name || user.displayName || "")}"`)}
    ${field("E-mail da conta", "email", "email", `readonly value="${esc(user.email || "")}"`)}
    ${field("Telefone com DDD", "phone", "tel", `required maxlength="25" autocomplete="tel" value="${esc(registrationDraft?.phone || "")}"`)}<p><button class="primary">Concluir solicitação</button></p></form>` : ""}<div class="toolbar">${!user.emailVerified && accessStatus !== "loading" ? '<button type="button" data-access-verify>Enviar confirmação de e-mail</button>' : ""}<button type="button" data-access-refresh>Já confirmei / Atualizar acesso</button><button type="button" data-access-exit>Sair desta conta</button></div><p class="muted">O cadastro não autoriza alterações de placar. A senha não é exibida para a organização.</p>${googleLinkPanel()}${ownContactForm()}${ownRemovalForm()}`);
  }
  if (authMode === "register") {
    if (!registrationDraft) return wrap(`<h2>Cadastro de operador</h2><p>Etapa 1 de 2 · Seus dados</p>
      <form id="registration-details"><div style="display:grid;gap:14px">
      ${field("Nome completo", "name", "text", `required maxlength="100" autocomplete="name" value="${esc(registrationContact?.name || "")}"`)}
      ${field("E-mail", "email", "email", `required maxlength="254" autocomplete="email" value="${esc(registrationContact?.email || "")}"`)}
      ${field("Telefone com DDD", "phone", "tel", `required maxlength="25" autocomplete="tel" placeholder="(11) 99999-9999" value="${esc(registrationContact?.phone || "")}"`)}
      </div><p class="muted">Nome e contato serão apresentados ao administrador para avaliar seu pedido de acesso. O telefone serve para contato com a organização.</p>
      <p><button class="primary">Continuar</button></p></form>
      <button type="button" data-access-mode="login">Já tenho conta · Entrar</button>`);
    return wrap(`<h2>Criar acesso</h2><p>Etapa 2 de 2 · Escolha como entrar</p>
      <p><strong>${esc(registrationDraft.name)}</strong><br>${esc(registrationDraft.email)}<br>${esc(registrationDraft.phone)}</p>
      <button type="button" data-registration-back>Corrigir meus dados</button>
      ${googleEntryButton(true)}
      <p class="muted">Para usar Google, selecione a conta com o e-mail informado. Contas escolares podem exigir autorização da instituição.</p>
      <form id="register"><input type="hidden" name="name" value="${esc(registrationDraft.name)}">
      <input type="hidden" name="email" value="${esc(registrationDraft.email)}">
      <input type="hidden" name="phone" value="${esc(registrationDraft.phone)}">
      ${field("Senha (mínimo de 8 caracteres)", "password", "password", 'required minlength="8" autocomplete="new-password"')}
      ${field("Confirmar senha", "confirmPassword", "password", 'required minlength="8" autocomplete="new-password"')}
      <p><button class="primary">Criar conta e solicitar acesso</button></p></form>
      <p class="muted">Depois de confirmar o e-mail, aguarde a aprovação do administrador.</p>`);
  }
  if (authMode === "recover") return wrap(`<h2>Recuperar senha</h2><p>Informe seu e-mail para receber as instruções do Firebase.</p><form id="recover">${field("E-mail", "email", "email", 'required autocomplete="email"')}<p><button class="primary">Enviar instruções</button></p></form><button type="button" data-access-mode="login">Voltar para entrar</button>`);
  return wrap(`<h2>Entrar na organização</h2>${googleEntryButton()}<p class="muted">Ou entre com e-mail e senha:</p><form id="login"><div style="display:grid;gap:14px">${field("E-mail", "email", "email", 'required autocomplete="username"')}${field("Senha", "password", "password", 'required autocomplete="current-password"')}</div><p><button class="primary">Entrar</button></p></form><div class="toolbar"><button type="button" data-access-mode="register">Solicitar acesso</button><button type="button" data-access-mode="recover">Esqueci minha senha</button></div>`);
}
function accessError(e) {
  return ({
    "auth/popup-blocked": "O navegador bloqueou a janela do Google. Permita pop-ups para este site e clique novamente.",
    "auth/popup-closed-by-user": "A janela do Google foi fechada. Nenhuma nova vinculação foi concluída; tente novamente se desejar.",
    "auth/cancelled-popup-request": "Já existe uma tentativa de entrada aberta. Use uma janela do Google por vez.",
    "auth/unauthorized-domain": "O domínio deste site ainda não está autorizado no Firebase Authentication.",
    "auth/operation-not-allowed": "A entrada com Google precisa estar habilitada no Firebase Authentication.",
    "auth/admin-restricted-operation": "O Firebase está impedindo novos cadastros. Peça ao administrador para conferir as configurações de cadastro no Authentication.",
    "auth/web-storage-unsupported": "O navegador bloqueou o armazenamento necessário para a entrada com Google. Tente uma janela comum com o armazenamento do site permitido.",
    "auth/account-exists-with-different-credential": "Este e-mail já usa outra forma de entrada. Entre com seu método atual e use Minha conta → Vincular Google.",
    "auth/credential-already-in-use": "Esta identidade Google já está ligada a outra conta. Nenhuma conta foi mesclada. Entre com a conta original ou escolha outra identidade Google.",
    "auth/email-already-in-use": "Este e-mail já tem conta. Entre com seu método atual e vincule o Google em Minha conta.",
    "auth/provider-already-linked": "O Google já está vinculado a esta conta. Atualize Minha conta para conferir.",
    "auth/requires-recent-login": "Por segurança, saia e entre novamente com seu método atual antes de vincular Google.",
    "auth/invalid-credential": "E-mail ou senha inválidos.",
    "auth/wrong-password": "E-mail ou senha inválidos.",
    "auth/user-not-found": "E-mail ou senha inválidos.",
    "auth/invalid-email": "Confira o endereço de e-mail.",
    "auth/weak-password": "A senha não atende aos requisitos do Firebase. Use uma senha mais forte.",
    "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.",
    "auth/network-request-failed": "Sem conexão com o Firebase. Confira sua internet.",
    "auth/user-disabled": "Esta conta foi desativada. Procure o administrador principal."
  })[e.code] || e.message;
}
async function accessAction(action) {
  if (accessBusy) return;
  accessBusy = true;
  app.querySelectorAll("button").forEach((b) => b.disabled = true);
  try { await action(); }
  catch (e) { toast(accessError(e), true); }
  finally { accessBusy = false; render(); }
}
let accessAuditExpanded = false;
function championshipOperationPicker(operator) {
  const granted = new Set(operator.operatedChampionships || []);
  const groups = new Map();
  for (const c of state.championships || []) {
    const title = championshipTitle(c);
    if (!groups.has(title)) groups.set(title,[]);
    groups.get(title).push(c);
  }
  return `<fieldset><legend>Operar campeonato inteiro</legend>
    <p>Autoriza placar, relógio, cartões e avisos de todas as partidas vinculadas às modalidades e categorias marcadas, incluindo partidas criadas depois.</p>
    ${[...groups].map(([title,items]) => `<section class="championship-operation-group">
      <label class="confirmation-check"><input type="checkbox" data-operated-all ${items.every(c => granted.has(c.id)) ? "checked" : ""}>
        <span><strong>${esc(title)}</strong><br>Todas as modalidades e categorias abaixo</span></label>
      <div>${items.map(c => `<label class="confirmation-check"><input type="checkbox" name="operatedChampionships" value="${esc(c.id)}" ${granted.has(c.id) ? "checked" : ""}>
        <span>${esc(c.sport)} · ${esc(c.category || "Sem categoria")}</span></label>`).join("")}</div>
      </section>`).join("") || "<p>Nenhum campeonato cadastrado.</p>"}
    <p class="muted">Se adicionar outra modalidade ou categoria ao campeonato, revise esta autorização. As permissões de criar partidas e gerenciar cadastros são concedidas nas opções próprias.</p></fieldset>`;
}
function operatorPermissionSummary(operator) {
  const direct = (operator.matches || []).length;
  const operated = (operator.operatedChampionships || []).length;
  const current = state.matches.filter(m => (operator.matches || []).includes(m.id) ||
    (m.championshipId && (operator.operatedChampionships || []).includes(m.championshipId))).length;
  return `<div class="public-notice"><strong>Autorizações de operação salvas</strong>
    <p>${current} partida(s) atual(is) · ${direct} atribuição(ões) individual(is) · ${operated} modalidade(s)/categoria(s) de campeonato</p>
    <p>Operar campeonato inclui as novas partidas vinculadas às opções autorizadas.</p></div>`;
}
function updateOperationSummary(form) {
  const output = form.querySelector("[data-permission-preview]");
  if (!output) return;
  const matches = [...form.querySelectorAll('input[name="assignedMatches"]:checked')].map(input => input.value);
  const championships = [...form.querySelectorAll('input[name="operatedChampionships"]:checked')].map(input => input.value);
  const count = state.matches.filter(m => !m.testData && (form.elements.operateAllPermission?.checked || matches.includes(m.id) || (m.championshipId && championships.includes(m.championshipId)))).length;
  const options = [
    ["operateAllPermission", "Operar tudo"],
    ["hidePublicPermission", "Ocultar jogos do público"],
    ["rosterPermission", "Editar e importar equipes e jogadores"],
    ["championshipPermission", "Criar e editar campeonatos"],
    ["matchCreatePermission", "Criar jogos"],
    ["muralPublishPermission","Publicar no mural"],
    ["externalScores","Publicar placares externos"],
    ["configureExternalMini","Configurar mini placar e janela flutuante"],
    ["externalNews","Publicar notícias externas"],
    ["adjustBars","Personalizar barras"],
    ["gamesViewPermission", "Consultar todos os jogos publicados"],
    ["historyCorrectPermission", "Anular lances nos jogos liberados"],
    ["phaseEditPermission", "Editar grupos e chaves nos campeonatos liberados"],
    ["matchSportCorrectionPermission", "Corrigir modalidade dos jogos liberados"],
  ];
  const chosen = options.filter(([name]) => form.elements[name]?.checked).map(([, label]) => label);
  const followed = form.querySelectorAll('input[name="followedEditions"]:checked').length;
  output.textContent = [
    `Jogos liberados para operar agora: ${count}.`,
    `Categorias de campeonato liberadas para operar: ${championships.length}.`,
    `Campeonatos marcados para consulta: ${followed}.`,
    chosen.length ? `Outras opções marcadas: ${chosen.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
  for(const group of form.querySelectorAll("[data-permission-section]")){
    const badge=group.querySelector("[data-permission-count]");
    if(badge)badge.textContent=group.querySelectorAll('input[type="checkbox"][name]:checked:not([data-operated-all])').length+" selecionado(s)";
  }
}
document.addEventListener("change", event => {
  const form = event.target.closest("#access-user");
  if (!form) return;
  if (event.target.hasAttribute("data-operated-all")) {
    for (const input of event.target.closest(".championship-operation-group").querySelectorAll('input[name="operatedChampionships"]'))
      input.checked = event.target.checked;
  }
  for (const group of form.querySelectorAll(".championship-operation-group")) {
    const items = [...group.querySelectorAll('input[name="operatedChampionships"]')];
    const selected = items.filter(input => input.checked).length;
    const all = group.querySelector("[data-operated-all]");
    all.checked = selected === items.length;
    all.indeterminate = selected > 0 && selected < items.length;
  }
  updateOperationSummary(form);
});
function operatorMatchPicker(operator) {
  const selected = new Set(operator.matches || []);
  const groups = [["scheduled","Agendadas"],["running","Em andamento"],["history","Histórico"]];
  const rows = state.matches.slice().sort((a,b) => new Date(a.date) - new Date(b.date)).map((match) => {
    const group = finalStatuses.includes(match.status) ? "history"
      : ["Agendada","Adiada"].includes(match.status) ? "scheduled" : "running";
    const teams = name(match.home) + " × " + name(match.away);
    const date = format(match.date);
    return `<label class="confirmation-check" data-assignment-row="${group}" data-assignment-hidden="${Boolean(match.publicHidden)}"
      data-assignment-search="${esc(searchText(matchSearchFields(match).flat(Infinity).join(" ")))}"
      ${group === "scheduled" ? "" : 'hidden style="display:none"'}>
      <input type="checkbox" name="assignedMatches" value="${esc(match.id)}" ${selected.has(match.id) ? "checked" : ""}>
      <span><strong>${esc(teams)}</strong> · ${esc(match.status)} · ${esc(date)}
      ${match.publicHidden ? " · Oculta do público" : ""}${selected.has(match.id) ? " · Já atribuída" : ""}
      <br><small>${esc([match.sport,match.competition,match.place].filter(Boolean).join(" · "))}</small></span>
    </label>`;
  }).join("");
  return `<fieldset data-assignment-picker><legend>Operar partidas específicas</legend><p>Use para liberar jogos avulsos ou complementar os campeonatos autorizados acima.</p>
    <div class="row" role="group" aria-label="Situação da partida">${groups.map(([id,label]) =>
      `<button type="button" data-assignment-group="${id}" aria-pressed="${id === "scheduled"}"
        class="${id === "scheduled" ? "primary" : ""}">${label}</button>`).join("")}</div>
    <label>Buscar partida<input type="search" data-assignment-query placeholder="Equipe, Copa, local ou modalidade"></label>
    <label class="confirmation-check"><input type="checkbox" data-assignment-hidden-only><span>Exibir só partidas ocultas do público</span></label>
    <p class="muted" data-assignment-count aria-live="polite">${selected.size} partida(s) selecionada(s)</p>
    <div>${rows}</div>
    <p class="muted" data-assignment-empty ${state.matches.some(m => ["Agendada","Adiada"].includes(m.status)) ? "hidden" : ""}>Nenhuma partida nesta seleção.</p>
    <p class="muted">As marcações são mantidas ao trocar de grupo ou usar a busca.</p>
  </fieldset>`;
}

function updateOperatorMatchPicker(picker) {
  const group = picker.querySelector('[data-assignment-group][aria-pressed="true"]').dataset.assignmentGroup;
  const query = searchText(picker.querySelector("[data-assignment-query]").value);
  const hiddenOnly = picker.querySelector("[data-assignment-hidden-only]").checked;
  let visible = 0;
  for (const row of picker.querySelectorAll("[data-assignment-row]")) {
    const show = row.dataset.assignmentRow === group && matchesSearch(query,[row.dataset.assignmentSearch])
      && (!hiddenOnly || row.dataset.assignmentHidden === "true");
    row.hidden = !show;
    row.style.display = show ? "" : "none";
    visible += Number(show);
  }
  picker.querySelector("[data-assignment-empty]").hidden = visible > 0;
  const count = picker.querySelectorAll('input[name="assignedMatches"]:checked').length;
  picker.querySelector("[data-assignment-count]").textContent = count + " partida(s) selecionada(s)";
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-assignment-group]");
  if (!button) return;
  const picker = button.closest("[data-assignment-picker]");
  for (const tab of picker.querySelectorAll("[data-assignment-group]")) {
    tab.setAttribute("aria-pressed", String(tab === button));
    tab.classList.toggle("primary", tab === button);
  }
  updateOperatorMatchPicker(picker);
});
document.addEventListener("input", (event) => {
  if (event.target.matches('[data-assignment-query],[data-assignment-hidden-only],input[name="assignedMatches"]')) {
    updateOperatorMatchPicker(event.target.closest("[data-assignment-picker]"));
  }
});

let showRemovedOperators = false;
function authorizationSection(id,title,description,content,count,open=false) {
 return `<details class="card" data-permission-section="${id}" ${open?"open":""}><summary><strong>${esc(title)}</strong> · <span data-permission-count>${count} selecionado(s)</span></summary><p class="muted">${esc(description)}</p>${content}</details>`;
}
function operatorAuthorizationGroups(operator,editionOptions) {
 const permissions=operator.permissions||[],checked=id=>permissions.includes(id)?"checked":"";
 const operateAll = `<fieldset class="card"><legend>Autorização geral de operação</legend><label class="confirmation-check"><input type="checkbox" name="operateAllPermission" ${checked("operateAllGames")}><span><strong>Operar tudo</strong> · Operar jogos atuais e futuros, de todas as modalidades e campeonatos, inclusive partidas avulsas.</span></label></fieldset>`;
 const operations=authorizationSection("championships","Operar campeonatos específicos","Use a seleção por categoria quando a autorização geral estiver desmarcada.",championshipOperationPicker(operator),(operator.operatedChampionships||[]).length,true);
 const publication=authorizationSection("publication","Ocultar jogos do público","Vale apenas para jogos que o operador já pode operar, antes do início ou após o encerramento. A republicação é do administrador.",`<label class="confirmation-check"><input type="checkbox" name="hidePublicPermission" ${checked("hidePublicGames")}><span>Permitir ocultar jogos do painel público</span></label>`,Number(permissions.includes("hidePublicGames")));
 const matches=authorizationSection("matches","Operar jogos avulsos","Marque aqui os jogos que quer liberar um a um. Um jogo já liberado pelo campeonato dispensa outra marcação.",operatorMatchPicker(operator),(operator.matches||[]).length);
 const history=authorizationSection("history","Anular lances","Libera anulações com motivo em jogos abertos que o operador já pode operar. O lance original continua no histórico.",`<label class="confirmation-check"><input type="checkbox" name="historyCorrectPermission" ${checked("historyCorrections")}><span>Anular gols, pontos, cartões, faltas, substituições e pedidos de tempo.</span></label>`,permissions.includes("historyCorrections")?1:0);
 const sportCorrection=authorizationSection("matchSportCorrection","Corrigir modalidade","Libera corrigir de Futebol para Futsal em partidas encerradas que o operador já pode operar. Exige informar o motivo.",`<label class="confirmation-check"><input type="checkbox" name="matchSportCorrectionPermission" ${checked("correctMatchSport")}><span>Corrigir modalidade dos jogos liberados.</span></label>`,permissions.includes("correctMatchSport")?1:0);
 const phases=authorizationSection("phases","Editar grupos e chaves","Vale para as categorias marcadas em Operar campeonatos.",
  `<label class="confirmation-check"><input type="checkbox" name="phaseEditPermission" ${checked("editMatchPhases")}><span>Mudar fase, grupo, chave ou rodada.</span></label>`,permissions.includes("editMatchPhases")?1:0);
 const registrations=authorizationSection("records","Fazer cadastros","Cada caixa libera um cadastro. Para operar um jogo criado, marque o jogo ou seu campeonato nas opções acima.",`<label class="confirmation-check"><input type="checkbox" name="rosterPermission" ${checked("rosters")}><span>Criar, editar e importar equipes e jogadores.</span></label><label class="confirmation-check"><input type="checkbox" name="championshipPermission" ${checked("championships")}><span>Criar e editar campeonatos e temporadas.</span></label><label class="confirmation-check"><input type="checkbox" name="matchCreatePermission" ${checked("matchesCreate")}><span>Criar novos jogos.</span></label>`,permissions.filter(id=>["rosters","championships","matchesCreate"].includes(id)).length);
 const viewing=authorizationSection("view","Só consultar jogos","As opções abaixo liberam consulta. Para registrar lances, use Operar campeonatos ou Operar jogos avulsos.",`<fieldset><legend>Campeonatos para consultar</legend>${editionOptions}<label class="confirmation-check"><input type="checkbox" name="gamesViewPermission" ${checked("gamesView")}><span>Consultar todos os jogos publicados.</span></label></fieldset>`,(operator.followedEditions||[]).length+(permissions.includes("gamesView")?1:0));
 return `${operateAll}${authorizationSection("bar-settings","Configurações das barras","Libera os ajustes pela engrenagem, clique direito e toque prolongado.",`<label class="confirmation-check"><input type="checkbox" name="adjustBars" ${checked("adjustBars")}><span>Personalizar barras</span></label>`,permissions.includes("adjustBars")?1:0)}${authorizationSection("match-notices","Avisos oficiais de partida","Autoriza publicar e retirar avisos somente nas partidas liberadas para operação.",`<label class="confirmation-check"><input type="checkbox" name="publishMatchNotices" ${checked("publishMatchNotices")}><span>Publicar avisos oficiais de partida</span></label>`,permissions.includes("publishMatchNotices")?1:0)}${authorizationSection("external-sports","Publicação esportiva externa","Delegue cada tipo de publicação separadamente.",externalAuthorizationOptions.map(item=>`<label class="confirmation-check"><input type="checkbox" name="${item.permission}" ${checked(item.permission)}><span>${item.label}</span></label>`).join(""),externalAuthorizationOptions.filter(item=>permissions.includes(item.permission)).length)}${authorizationSection("mural","Mural de recados","Publicação de recados gerais, independentemente dos jogos.",`<label class="confirmation-check"><input type="checkbox" name="muralPublishPermission" ${checked("muralPublish")}><span>Publicar no mural</span></label>`,permissions.includes("muralPublish")?1:0)}<div class="toolbar"><button type="button" data-permissions-expand="true">Expandir autorizações</button><button type="button" data-permissions-expand="false">Recolher autorizações</button></div>${operations}${matches}${publication}${history}${sportCorrection}${phases}${registrations}${viewing}`;
}
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-permissions-expand]");if(!button||role!=="admin")return;
 for(const group of button.closest("#access-user").querySelectorAll("[data-permission-section]"))group.open=button.dataset.permissionsExpand==="true";
});
function usersView() {
  if (C.demo) return `<div class="card"><h2>Usuários e permissões</h2><p>Esta função utiliza as contas reais do Firebase e não está disponível na demonstração local.</p></div>`;
  const owner = cloud?.mainUID;
  const users = (state.users || []).filter((u) => u.id !== owner && !cloud?.isAdministratorUID?.(u.id) && (showRemovedOperators ? u.deleted === true : u.deleted !== true)).slice().sort((a,b) =>
    Number(b.role === "pending") - Number(a.role === "pending") || (a.name || a.email || a.id).localeCompare(b.name || b.email || b.id));
  const label = (u) => u.deleted === true ? "Acesso removido" : u.removalRequested ? "Exclusão solicitada" : u.role === "pending" ? "Aguardando aprovação" : u.role === "operator" ? u.enabled === false ? "Bloqueado" : "Operador aprovado" : "Perfil antigo — revisar";
  const link = new URL("painel.html", location.href);
  link.search = "?acesso=cadastro";
  const editing = users.find((u) => u.id === managedUserId);
  const followed = editing?.followedEditions || [];
  const editionChoices = [...new Set([...(state.championships || []).map(championshipTitle), ...followed])].sort();
  const editionOptions = editionChoices.map((title) => `<label class="confirmation-check">
    <input type="checkbox" name="followedEditions" value="${esc(title)}" ${followed.includes(title) ? "checked" : ""}>
    <span>${esc(title)}</span></label>`).join("") || "<p>Nenhum campeonato cadastrado.</p>";
  const methodLabel = uid => {
    const record = (state.accountMethods || []).find(item => item.id === uid);
    return record ? record.methods.map(method => method === "google.com" ? "Google" : "E-mail e senha").join(" · ") || "Não informado"
      : "Aguardando próxima entrada";
  };
  const editor = editing && editing.deleted !== true ? `<section class="card"><div class="arena-dialog-heading"><h3>Permissões de ${esc(editing.name || editing.email || "Operador cadastrado")}</h3><button type="button" class="arena-close-x" data-access-cancel aria-label="Fechar edição" title="Fechar edição">×</button></div>
    ${editing.removalRequested ? `<div class="public-notice"><strong>Solicitação de exclusão recebida</strong><p>${esc(editing.removalReason || "")}</p><p>Use Excluir acesso do operador abaixo para concluir. Salvar permissões decide novamente o acesso desta pessoa.</p></div>` : ""}
    <p><strong>Entrada vinculada</strong> · ${esc(methodLabel(editing.id))}</p>
    <p><strong>Telefone de contato</strong> · ${esc(editing.phone || "Não informado no cadastro antigo")}</p><p>${esc(editing.email || "E-mail não registrado no perfil antigo")}<br><small>UID: ${esc(editing.id)}</small></p><form id="access-user"><input type="hidden" name="userId" value="${esc(editing.id)}"><label>Situação do acesso<select name="access"><option value="pending" ${editing.role === "pending" ? "selected" : ""}>Aguardando aprovação</option><option value="active" ${editing.role === "operator" && editing.enabled !== false ? "selected" : ""}>Aprovar / manter operador ativo</option><option value="blocked" ${editing.role === "operator" && editing.enabled === false ? "selected" : ""}>Bloquear acesso</option></select></label><p class="muted">Mesmo aprovado, o operador precisa confirmar o e-mail. Nenhum operador pode promover usuários ou acessar seus relatórios.</p>${operatorPermissionSummary(editing)}${operatorAuthorizationGroups(editing,editionOptions)}
    <p class="public-notice" data-permission-preview aria-live="polite">Estas alterações entram em vigor ao salvar as permissões.</p>
<label>Motivo da alteração<textarea name="reason" required maxlength="500" placeholder="Ex.: responsável pelos jogos da quadra 1"></textarea></label><p><button class="primary">Salvar permissões</button></p></form><hr><details><summary><strong>Excluir acesso do operador</strong></summary><h3>Excluir acesso do operador</h3><p>Remove da lista ativa e revoga partidas, campeonatos e cadastros autorizados. A auditoria é preservada. O login do Firebase Authentication pode ser excluído pelo console do Firebase.</p><form id="remove-operator"><input type="hidden" name="userId" value="${esc(editing.id)}"><label>Motivo da exclusão<textarea name="reason" required minlength="5" maxlength="500"></textarea></label><label>Digite EXCLUIR para confirmar<input name="confirmation" required autocomplete="off"></label><p><button type="submit">Excluir acesso do operador</button></p></form></details></section>` : "";
  const registrationPermissions = (permissions) => [
    permissions.includes("rosters") && "Equipes e jogadores",
    permissions.includes("championships") && "Campeonatos",
    permissions.includes("matchesCreate") && "Novas partidas",
  ].filter(Boolean).join(", ") || "Nenhum";
  const permissionNames={publishMatchNotices:"Publicar avisos oficiais de partida",adjustBars:"Personalizar barras",externalScores:"Publicar placares externos",configureExternalMini:"Configurar mini placar e janela flutuante",externalNews:"Publicar notícias externas",muralPublish:"Publicar no mural",hidePublicGames:"Ocultar jogos do público",operateAllGames:"Operar tudo",rosters:"Equipes e jogadores",championships:"Campeonatos",matchesCreate:"Novas partidas",gamesView:"Acompanhar todos os jogos",historyCorrections:"Anular lances com justificativa",editMatchPhases:"Editar grupos e chaves",correctMatchSport:"Corrigir modalidade dos jogos liberados"};
  const accessAuditRows=(state.accessAudit||[]).slice().sort((a,b)=>(b.at?.toMillis?.()||0)-(a.at?.toMillis?.()||0));
  const accessAuditDate=value=>value?.toDate?.().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})||"Aguardando confirmação do servidor";
  const accessAuditValue=(key,value)=>{
    if(value==null)return "—";
    if(key==="role")return value==="operator"?"Operador":value==="pending"?"Aguardando aprovação":String(value);
    if(key==="enabled")return value?"Ativo":"Bloqueado / sem acesso";
    if(key==="matches")return (value||[]).map(id=>{const m=state.matches.find(item=>item.id===id);return m?`${name(m.home)} × ${name(m.away)} (${m.sport})`:id;}).join(", ")||"Nenhuma";
    if(key==="operatedChampionships")return (value||[]).map(id => {
      const c=state.championships.find(item=>item.id===id);
      return c ? championshipTitle(c)+" · "+c.sport+" · "+(c.category||"Sem categoria") : id;
    }).join(", ") || "Nenhum";
    if(key==="followedEditions")return value.join(", ") || "Nenhum";
    if(key==="permissions")return (value||[]).map(p=>permissionNames[p]||p).join(", ")||"Nenhuma";
    if(typeof value==="object")return JSON.stringify(value);
    return String(value);
  };
  const accessAuditReport=accessAuditRows.map(a=>{
    const before=a.before||{},after=a.after||{},keys=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>!["createdAt","updatedAt","auditId","revision"].includes(k)&&JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null));
    const details=table(["Campo","Antes","Depois"],keys.map(k=>tr([k,accessAuditValue(k,before[k]),accessAuditValue(k,after[k])])));
    return `<details class="event" ${accessAuditExpanded?"open":""}><summary>${esc(accessAuditDate(a.at))} • ${esc(a.action||"Alteração")} • ${esc(after.name||before.name||a.target||"Usuário")}</summary><p>${esc(after.email||before.email||"E-mail não informado")}<br>Motivo: ${esc(a.reason||"Não informado")}<br>UID: ${esc(a.target||"—")}</p>${details}</details>`;
  }).join("")||empty("Nenhuma alteração de permissão registrada.");
  const accessLabel = (u) => u.enabled !== false && u.role === "operator" && (u.permissions||[]).includes("gamesView") ? "Sim" : "Não";
  return `<section class="card"><h2>Usuários e permissões</h2><p><strong>${esc(accountRole())}: ${esc(user?.email || "Wagner")}</strong><br>Sua conta é protegida. Esta tela não permite alterar, bloquear ou remover sua autoridade.</p><label>Link para solicitar acesso<input readonly value="${esc(link.href)}"></label><p><button type="button" data-access-copy>Copiar link de cadastro</button></p><p class="muted">Envie esse link ao novo operador. Para testar outra conta neste computador, use uma janela anônima.</p></section><section class="card"><h3>Solicitações e operadores</h3><div class="toolbar" role="group" aria-label="Situação dos operadores"><button type="button" data-operators-group="current" aria-pressed="${!showRemovedOperators}" class="${!showRemovedOperators ? "primary" : ""}">Atuais</button><button type="button" data-operators-group="removed" aria-pressed="${showRemovedOperators}" class="${showRemovedOperators ? "primary" : ""}">Excluídos</button></div><h4>${showRemovedOperators ? "Operadores excluídos" : "Solicitações e operadores atuais"}</h4>${table(["Pessoa", "Situação", "Métodos de entrada", "Partidas para operar", "Cadastros esportivos", "Acompanha jogos", "Ação"], users.map((u) => `<tr><td>${esc(u.name || "Operador cadastrado")}<br><small>${esc(u.email || u.id)}</small></td><td>${esc(label(u))}</td><td>${esc(methodLabel(u.id))}</td><td>${state.matches.filter(m => (u.matches || []).includes(m.id) || (m.championshipId && (u.operatedChampionships || []).includes(m.championshipId))).length}${u.operatedChampionships?.length ? " · por campeonato" : ""}</td><td>${esc(registrationPermissions(u.permissions||[]))}</td><td>${accessLabel(u)}</td><td><button type="button" data-access-edit="${esc(u.id)}" ${u.deleted ? "disabled" : ""}>Revisar permissões</button></td></tr>`))}${users.length ? "" : empty("Nenhuma solicitação recebida ainda.")}</section>${editor}<section id="accessAuditReport" class="card">${documentReportHeader("Histórico de permissões")}<h3>Últimos 50 registros de permissões</h3><p class="muted">Abra um registro para ver seus detalhes, ou expanda todos para revisar e imprimir o histórico completo.</p><div class="toolbar noprint"><button type="button" data-access-audit-expand>Expandir todos</button><button type="button" data-access-audit-collapse>Recolher todos</button><button type="button" data-access-audit-print>Imprimir / salvar em PDF</button><button type="button" data-access-audit-json>Baixar registros (JSON)</button><button type="button" data-access-audit-excel>Baixar registros (Excel)</button></div><p class="muted">${accessAuditRows.length} de até 50 registros mais recentes.</p>${accessAuditReport}</section>`;
}
// EVENTOS DE INTERFACE — um único ponto de entrada para cada ação.
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const f = e.target,
      d = data(f);
    if ("recordId" in d) {
      d.id = d.recordId;
      delete d.recordId;
    }
    if (f.id === "registration-details") {
      const digits = d.phone.replace(/[^0-9]/g, "");
      if (!d.name.trim() || !/^[+0-9() .-]+$/.test(d.phone) || digits.length < 10 || digits.length > 15)
        throw Error("Preencha o nome completo e um telefone com DDD válido.");
      registrationDraft = {name:d.name.trim(), email:d.email.trim(), phone:d.phone.trim()};
      registrationContact = registrationDraft;
      render();
      return;
    }
    if (["login", "register", "recover", "complete-access", "access-user", "remove-operator", "request-own-removal", "own-contact"].includes(f.id)) {
      await accessAction(async () => {
        if (f.id === "own-contact") {
          await cloud.updateOwnContact({name:d.name, phone:d.phone});
          toast("Dados atualizados e disponíveis para o administrador.");
          return;
        }
        if (f.id === "request-own-removal") {
          if (d.confirmation !== "EXCLUIR") throw Error("Digite EXCLUIR para confirmar.");
          await cloud.requestOwnRemoval(d.reason);
          toast("Solicitação enviada. O acesso foi suspenso.");
          return;
        }
        if (f.id === "remove-operator") {
      if (role !== "admin" || !cloud) throw Error("Ação exclusiva do administrador.");
      if (d.confirmation !== "EXCLUIR") throw Error("Digite EXCLUIR para confirmar.");
      await cloud.removeOperator(d.userId, d.reason);
      const removed = state.users?.find((item) => item.id === d.userId);
      if (removed) Object.assign(removed, {
        deleted: true, enabled: false, matches: [], permissions: [], followedEditions: [],
      });
      managedUserId = "";
      showRemovedOperators = true;
      render();
      toast("Acesso excluído. Operador disponível na aba Excluídos e permissões revogadas.");
      return;
    }
    if (f.id === "login") {
          await cloud.auth.signInWithEmailAndPassword(cloud.authentication, d.email.trim(), d.password);
        } else if (f.id === "register") {
          if (d.password !== d.confirmPassword) throw Error("As duas senhas precisam ser iguais.");
          await cloud.register(d);
          toast("Conta criada. Confira seu e-mail, inclusive a pasta de spam, para confirmar o endereço.");
        } else if (f.id === "recover") {
          await cloud.recoverPassword(d.email);
          toast("Se houver uma conta para esse endereço, você receberá as instruções. Confira também o spam.");
        } else if (f.id === "complete-access") {
          await cloud.requestAccess(d.name, d.phone);
          await cloud.resendVerification();
          toast(user?.emailVerified ? "Solicitação registrada. Aguarde a aprovação do administrador principal." : "Solicitação registrada. Confira a confirmação enviada ao seu e-mail.");
        } else {
          await cloud.manageUser({userId:d.userId, access:d.access,
            matches: new FormData(f).getAll("assignedMatches"), followedEditions: new FormData(f).getAll("followedEditions"), operatedChampionships: new FormData(f).getAll("operatedChampionships"), permissions:[...(f.elements.publishMatchNotices?.checked?["publishMatchNotices"]:[]),...(f.elements.adjustBars?.checked?["adjustBars"]:[]),...externalAuthorizationOptions.filter(item=>f.elements[item.permission]?.checked).map(item=>item.permission),...(f.elements.muralPublishPermission?.checked?["muralPublish"]:[]),...(f.elements.hidePublicPermission.checked?["hidePublicGames"]:[]),...(f.elements.operateAllPermission.checked?["operateAllGames"]:[]),...(f.elements.rosterPermission.checked?["rosters"]:[]),...(f.elements.matchCreatePermission.checked?["matchesCreate"]:[]),...(f.elements.championshipPermission.checked?["championships"]:[]),...(f.elements.gamesViewPermission.checked?["gamesView"]:[]),...(f.elements.historyCorrectPermission.checked?["historyCorrections"]:[]),...(f.elements.phaseEditPermission.checked?["editMatchPhases"]:[]),...(f.elements.matchSportCorrectionPermission.checked?["correctMatchSport"]:[])], reason:d.reason});
          managedUserId = "";
          toast("Permissões salvas e registradas no histórico.");
        }
      });
      return;
    }
    if (f.id === "team-player") {
      if (!canManageRosters()) throw Error("Conta sem acesso aos cadastros.");
      const t=state.teams.find(t=>t.id===selectedTeamId);
      if(!t||t.archived||section!=="teams"||teamProfileTab!=="roster"||!teamPlayerDraft) throw Error("Abra uma equipe ativa para alterar o elenco.");
      const id=teamPlayerDraft.id||"";
      if(id&&!state.players.some(p=>p.id===id&&p.team===t.id)) throw Error("Jogador indisponível nesta equipe. Reabra o cadastro.");
      const record={id,team:t.id,name:d.name.trim(),number:d.number.trim(),position:d.position.trim(),className:d.className.trim(),reserve:lineupValue(d.reserve)};
      teamPlayerDraft=record;
      await dispatch({type:"player",data:record});
      teamPlayerDraft=null;teamHistoryLoaded=false;render();
      toast(id?"Jogador atualizado nesta equipe.":"Jogador adicionado nesta equipe.");
      return;
    }
    if (["team", "player", "match", "settings", "championship"].includes(f.id)) {
      if (f.id === "settings") {
        if (systemLogoBusy) throw Error("Aguarde a preparação do logo antes de salvar.");
        delete d.logoURL;
      }
      if (f.id === "team") {
        delete d.badgeURL;
        d.sports=new FormData(f).getAll("sports");
      }
      if (f.id === "player") d.reserve = lineupValue(d.reserve);
      if (f.id === "match") d.date = new Date(d.date).toISOString();
      if (f.id === "championship") {
        const previous = state.championships.find(item => item.id === d.id);
        if (previous && previous.sport !== d.sport) {
          if (!canChangeChampionshipSport() || String(d.sportChangeReason || "").trim().length < 5)
            throw Error("Informe o motivo da mudança de modalidade com pelo menos 5 caracteres.");
        }
        championshipDraft = {...d};
      }
      await dispatch({ type: f.id, data: d });
      if(f.id==="team"){teamFormVisible=false;teamEditorId="";selectedTeamId=d.id||"";teamProfileTab="data";render();}
      else if (f.id === "championship") { championshipFormOpen = false; editedChampionshipId = ""; championshipDraft=null; render(); }
      else if (f.id === "player") { playerFormOpen=false; editedPlayerId=""; render(); }
      else if (!C.demo) f.reset();
    } else if (f.id === "arena-phase-form") {
      if(C.demo||!canEditMatchPhases(phaseEdition))throw Error("Sem autorização para editar fases nesta edição.");
      if(d.phase&&!phaseOptions.includes(d.phase))throw Error("Fase inválida.");
      await cloud.saveMatchPhase(d.matchId,phaseEdition,d);
      toast("Fase salva.");
    } else if (f.id === "arena-correct-match-sport") {
      const sourceEdition = f.dataset.sourceEdition;
      const matchId = sourceEdition ? d.matchId : f.dataset.matchId;
      const match = state.matches.find(item => item.id === matchId);
      const sameScreen = sourceEdition
        ? editedChampionshipId === sourceEdition && match?.championshipId === sourceEdition
        : selected === matchId;
      if (!match || !sameScreen || !eligibleSportCorrection(match)) throw Error("Esta partida não está disponível para correção de modalidade.");
      if (!confirm("Corrigir " + name(match.home) + " × " + name(match.away) + " de Futebol para Futsal?")) return;
      await dispatch({type:"correctMatchSport",matchId,championshipId:d.championshipId,reason:d.reason});
    } else if (f.id === "championship-link") {
      await dispatch({type:"championshipLink", matchId:selected, championshipId:d.championshipId, reason:d.reason});
    } else if (f.id === "clock-config") {
      const durationMs = Number(d.durationMin) * 60000;
      const displayMs = (Number(d.displayMin) * 60 + Number(d.displaySec)) * 1000;
      if (d.clockMode === "down" && displayMs > durationMs)
        throw Error("O tempo restante precisa caber na duração da etapa.");
      await dispatch({
        type: "clock",
        matchId: selected,
        command: "ajustar",
        mode: d.clockMode,
        baseMs: d.clockMode === "down" ? durationMs - displayMs : displayMs,
        durationMs,
        reason: d.clockReason,
      });
    } else if (f.id === "added-time") {
      await dispatch({type:"addedTime", matchId:selected, minutes:Number(d.addedMinutes)});
    } else if (f.id === "public-notice") {
      if (!canPublishMatchNotice(selected)) throw Error("Sem autorização para publicar aviso nesta partida.");
      await dispatch({ type: "notice", matchId: selected, notice: e.submitter?.value === "clear" ? "" : d.notice });
    } else if(f.id === "operation-roster-add"){
      await dispatch({type:"matchRosterAdd",matchId:selected,playerId:d.playerId,reason:d.reason});
      toast("Jogador incluído no elenco desta partida.");
    } else if(f.id === "operation-roster-guest"){
      await dispatch({type:"matchRosterAdd",matchId:selected,playerId:d.playerId,targetTeam:d.targetTeam,reason:d.reason});
      toast("Reforço incluído no elenco desta partida.");
    } else if(f.id === "operation-roster-note"){
      await dispatch({type:"matchRosterNote",matchId:selected,playerId:d.playerId,note:d.note});
      toast("Observação interna salva.");
    } else if (f.id === "event") {
      if (!["cartão amarelo", "cartão vermelho", "falta", "tempo", "observação"].includes(d.kind)) {
        throw Error("Selecione o tipo de lance.");
      }
      await dispatch({type: "event", matchId: selected, kind: d.kind, side: Number(d.side),
        value: 0, player: d.player, text: d.text});
    } else if (f.id === "match-substitution") {
      if (!d.outgoing || !d.incoming || d.outgoing === d.incoming) {
        throw Error("Selecione atletas diferentes para quem sai e quem entra.");
      }
      await dispatch({type: "event", matchId: selected, kind: "substituição", side: Number(d.side),
        value: 0, player: d.outgoing, playerIn: d.incoming, goalkeeper: d.category === "keeper"});
    } else if (f.id === "match-coach-change") {
      const outgoing = d.outgoing.trim(), incoming = d.incoming.trim();
      if (!outgoing || !incoming || outgoing.localeCompare(incoming, "pt-BR", {sensitivity: "base"}) === 0) {
        throw Error("Informe os nomes de dois técnicos diferentes.");
      }
      await dispatch({type: "event", matchId: selected, kind: "observação", side: Number(d.side),
        value: 0, text: `Troca de técnico — Sai: ${outgoing}; entra: ${incoming}.`});
    }
    else if (f.id === "stage")
      await dispatch({ type: "stage", matchId: selected, stage: d.stage });
    else if (f.id === "notes")
      await dispatch({ type: "notes", matchId: selected, notes: d.notes });
  } catch (e) {
    toast(e.message, true);
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  try {
    if (b.dataset.operationPanel) {
      operationPanel = b.dataset.operationPanel;
      for (const button of document.querySelectorAll("[data-operation-panel]")) {
        const active = button.dataset.operationPanel === operationPanel;
        button.classList.toggle("primary", active);
        button.setAttribute("aria-pressed", String(active));
      }
      $("#mesa-tempo").hidden = operationPanel !== "tempo";
      $("#mesa-avisos").hidden = operationPanel !== "avisos";
      return;
    }
    if (b.dataset.addedMinutes) {
      $("#added-time").elements.addedMinutes.value = b.dataset.addedMinutes;
      return;
    }
    if (b.hasAttribute("data-live-jump")) {
      const matchId = b.dataset.liveJump;
      const match = state.matches.find((item) => item.id === matchId);
      if (!match || !["Ao vivo", "Pausada", "Suspensa"].includes(match.status))
        throw Error("A situação desta partida mudou. Atualize a lista antes de abrir.");
      if (role !== "admin" && !(trainingMode && role === "operator") && !cloud?.canOperate(matchId))
        throw Error("Sua conta não está autorizada a operar esta partida.");
      cloud?.stopHistory();
      selected = matchId;
      quickPlayers = ["", ""];
      section = "matches";
      render();
      requestAnimationFrame(() => scrollBelowPinnedCards(
        document.querySelector("[data-op-score-anchor]") || document.getElementById("view")));
      if (!C.demo && role === "admin") await cloud.loadHistory([matchId], { live: true });
      return;
    }
    if (b.dataset.googleEntry) {
      if (!cloud || accessBusy) return;
      const registerIntent = b.dataset.googleEntry === "register";
      await accessAction(async () => {
        await cloud.enterGoogle({register:registerIntent, registration:registrationDraft});
        toast(registerIntent ? "Conta Google reconhecida. Confira a situação da solicitação de acesso." : "Entrada com Google concluída. Conferindo sua autorização.");
      }); return;
    }
    if (b.hasAttribute("data-google-link")) {
      if (!cloud || accessBusy) return;
      await accessAction(async () => {
        await cloud.linkGoogle();
        toast("Google vinculado à mesma conta. Suas permissões foram preservadas.");
      }); return;
    }
    if (b.hasAttribute("data-my-account")) {
      if (!C.demo && (!user || !role)) return;
      cloud?.stopHistory(); section = "account"; selected = ""; render(); return;
    }
    if (b.hasAttribute("data-account-recover")) {
      if (!user?.email || C.demo) return;
      await accessAction(async () => { await cloud.recoverPassword(user.email); toast("Enviamos as instruções de redefinição de senha para " + user.email + ". Confira também o spam."); }); return;
    }
    if (b.hasAttribute("data-account-exit")) {
      await sairParaApresentacao();
      return;
    }
    if (b.hasAttribute("data-remove-system-logo")) {
      systemLogoVersion++; systemLogoBusy = false; setSystemLogoDraft("");
      if ($("#systemLogoFile")) $("#systemLogoFile").value = "";
      toast("Logo removido da prévia. Clique em Salvar aparência para publicar."); return;
    }
    if (b.dataset.addChampionshipCategory) {
      const edition = (state.championships || []).find((c) => c.id === b.dataset.addChampionshipCategory);
      if (!edition || !canManageChampionships()) return;
      championshipFormOpen = true; editedChampionshipId = "";
      championshipDraft={id:"",name:edition.name,season:edition.season};
      render();
      const form = $("#championship");
      if (form) {
        form.elements.name.value = edition.name;
        form.elements.season.value = edition.season;
        form.scrollIntoView({behavior: "smooth"});
        form.elements.sport.focus({preventScroll: true});
      }
      return;
    }
    if (b.dataset.editChampionship) {
      editedChampionshipId = b.dataset.editChampionship; championshipDraft=null; render();
      $("#championship")?.scrollIntoView({behavior:"smooth"}); return;
    }
    if (b.matches("[data-new-championship],[data-back-championships]")) {
      championshipFormOpen = b.hasAttribute("data-new-championship");
      editedChampionshipId = ""; championshipDraft = null; render();
      if (championshipFormOpen) $("#championship [name=name]")?.focus();
      return;
    }
    if (b.hasAttribute("data-clear-championship-filters")) { championshipQuery = ""; championshipStatus = ""; championshipOrder = "az"; refresh(); return; }
    if (b.dataset.championshipGames) {
      cloud?.stopHistory(); selected = ""; section = "matches";
      listFilters.matches = { ...listDefaults.matches, group:"all", championshipId:b.dataset.championshipGames };
      render(); $("#list-results-matches")?.scrollIntoView({behavior:"smooth"}); return;
    }
    if (b.dataset.listReset) {
      const kind = b.dataset.listReset;
      if (!listDefaults[kind]) return;
      listFilters[kind] = { ...listDefaults[kind] };
      refresh(); return;
    }
    if (b.dataset.listGroup) {
      listFilters.matches.group = b.dataset.listGroup;
      listFilters.matches.status = "";
      refresh(); return;
    }
    if (b.dataset.gamesShortcut) {
      if (!admin || !["admin","operator"].includes(role)) return;
      const groups = {live:{group:"active",status:"Ao vivo"},scheduled:{group:"active",status:"Agendada"},finished:{group:"finished",status:""}};
      const filter = groups[b.dataset.gamesShortcut];
      if (!filter) return;
      cloud?.stopHistory();
      selected = "";
      section = "matches";
      listFilters.matches = {...listDefaults.matches,...filter};
      render();
      document.getElementById("view")?.scrollIntoView({block:"start"});
      return;
    }
    if (b.hasAttribute("data-registration-back")) {
      registrationDraft = null;
      render();
      return;
    }
    if (b.dataset.accessMode) {
      authMode = b.dataset.accessMode;
      render();
      return;
    }
    if (b.hasAttribute("data-access-refresh")) {
      await accessAction(async () => { await cloud.refreshAccess(); toast("Acesso atualizado."); });
      return;
    }
    if (b.hasAttribute("data-access-verify")) {
      await accessAction(async () => { await cloud.resendVerification(); toast("Confira a confirmação no seu e-mail, inclusive no spam."); });
      return;
    }
    if (b.hasAttribute("data-access-exit")) {
      await sairParaApresentacao();
      return;
    }
    if (b.hasAttribute("data-unassigned-games")) {
      if (role !== "admin" || section !== "monitor") return;
      const target=$("#arenaUnassignedGames");
      target?.focus({preventScroll:true});
      scrollBelowPinnedCards(target);
      return;
    }
    if (b.hasAttribute("data-review-account-requests")) {
      if (role !== "admin") return;
      showRemovedOperators = false;
      managedUserId = "";
      section = "users";
      selected = "";
      render();
      document.getElementById("view")?.scrollIntoView({ block: "start" });
      return;
    }
    if (b.dataset.operatorsGroup) {
      showRemovedOperators = b.dataset.operatorsGroup === "removed";
      managedUserId = "";
      render();
      return;
    }
    if (b.dataset.accessEdit) { managedUserId = b.dataset.accessEdit; render(); return; }
    if (b.hasAttribute("data-access-cancel")) { managedUserId = ""; render(); return; }
    if (b.hasAttribute("data-access-copy")) {
      const url = new URL("painel.html?acesso=cadastro", location.href).href;
      try { await navigator.clipboard.writeText(url); toast("Link copiado."); }
      catch { toast("Selecione e copie o endereço exibido no campo Link para solicitar acesso."); }
      return;
    }
    if(b.hasAttribute("data-access-audit-print")){
      if(role!=="admin")throw Error("Histórico exclusivo do administrador principal.");
      const entries=[...document.querySelectorAll("#accessAuditReport details")];
      const previous=entries.map(item=>item.open);
      entries.forEach(item=>item.open=true);
      document.body.classList.add("access-audit-print");
      window.addEventListener("afterprint",()=>{
        document.body.classList.remove("access-audit-print");
        entries.forEach((item,index)=>item.open=previous[index]);
      },{once:true});
      await prepareReportImages("#accessAuditReport");
      window.print();return;
    }
    if(b.hasAttribute("data-access-audit-expand")||b.hasAttribute("data-access-audit-collapse")){
      accessAuditExpanded=b.hasAttribute("data-access-audit-expand");
      document.querySelectorAll("#accessAuditReport details").forEach(item=>item.open=accessAuditExpanded);
      return;
    }
    if(b.hasAttribute("data-access-audit-json")){
      if(role!=="admin")throw Error("Exportação exclusiva do administrador principal.");
      const rows=(state.accessAudit||[]).slice().sort((a,b)=>(b.at?.toMillis?.()||0)-(a.at?.toMillis?.()||0));
      download("historico-permissoes.json",JSON.stringify({formato:"arena-historico-permissoes-v1",geradoEm:new Date().toISOString(),registros:rows},(_key,value)=>value?.toDate?value.toDate().toISOString():value,2));return;
    }
    if(b.hasAttribute("data-access-audit-excel")){
      if(role!=="admin")throw Error("Exportação exclusiva do administrador principal.");
      sheetReady();
      const rows=(state.accessAudit||[]).slice().sort((a,b)=>(b.at?.toMillis?.()||0)-(a.at?.toMillis?.()||0));
      const wb=XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.map(a=>({
        Data:a.at?.toDate?.().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})||"Aguardando confirmação do servidor",
        Ação:a.action||"",Usuário:a.after?.name||a.before?.name||"",Email:a.after?.email||a.before?.email||"",
        UID:a.target||"",Responsável:a.actor||"",Motivo:a.reason||"",...auditChunks("Antes",a.before),...auditChunks("Depois",a.after)
      }))),"Permissões");
      XLSX.writeFile(wb,"historico-permissoes.xlsx");return;
    }
    if (b.dataset.fastEvent || b.dataset.fastAdded || b.dataset.fastNotice) {
      if (!admin || !isOperationSection() || !selected || !["admin","operator"].includes(role))
        throw Error("Abra uma partida autorizada para usar os atalhos.");
      const match = state.matches.find(item => item.id === selected);
      if (!match) throw Error("Partida não encontrada.");
      if (!C.demo && role !== "admin" && !cloud?.canOperate(match.id))
        throw Error("Sua conta não está autorizada a operar esta partida.");
      if (b.dataset.fastEvent) {
        const kind = b.dataset.fastEvent, side = Number(b.dataset.side);
        if (!["cartão amarelo","cartão vermelho","falta"].includes(kind) || ![0,1].includes(side))
          throw Error("Lance inválido.");
        const player = quickPlayers[side] || "";
        const athlete = match.roster.find(item => item.id === player);
        if (kind === "cartão vermelho" && !confirm("Registrar cartão vermelho para "+name([match.home,match.away][side])+
            (athlete ? " · "+athlete.name : " · sem atleta informado")+"?")) return;
        await dispatch({type:"event",matchId:selected,kind,side,value:0,player,text:"Lançamento rápido"});
      } else if (b.dataset.fastAdded) {
        const minutes = Number(b.dataset.fastAdded);
        if (![1,2,3].includes(minutes)) throw Error("Acréscimo inválido.");
        await dispatch({type:"addedTime",matchId:selected,minutes});
      } else {
        const notices = {arbitragem:"Aguardando decisão da arbitragem.",atendimento:"Atendimento em quadra.",retirar:""};
        if (!Object.hasOwn(notices,b.dataset.fastNotice)) throw Error("Aviso inválido.");
        if (!canPublishMatchNotice(selected)) throw Error("Sem autorização para publicar aviso nesta partida.");
        await dispatch({type:"notice",matchId:selected,notice:notices[b.dataset.fastNotice]});
      }
      return;
    }
    if (b.dataset.quick) {
      await dispatch({
        type: "event",
        matchId: selected,
        kind: "ponto",
        side: Number(b.dataset.side),
        value: Number(b.dataset.quick),
        player: quickPlayers[Number(b.dataset.side)] || "",
        text: "Lançamento rápido",
      });
    } else if (b.dataset.clockCommand) {
      await dispatch({
        type: "clock",
        matchId: selected,
        command: b.dataset.clockCommand,
      });
    } else if (b.hasAttribute("data-remove-badge")) {
      setBadgeDraft("");
    } else if(b.dataset.editTeam){openTeamEditor(b.dataset.editTeam);if(b.hasAttribute("data-coaching-edit")) $("#team")?.elements.coach.focus();return;
    } else if (b.dataset.editPlayer || b.dataset.playerForm) {
      if (section!=="players" || !canManageRosters()) return;
      editedPlayerId=b.dataset.editPlayer||"";
      playerFormOpen=b.dataset.playerForm!=="back";
      render();
      if(playerFormOpen) $("#player [name=name]")?.focus();
      else $("#view [data-player-form]")?.focus();
    } else if (b.dataset.section) {
      cloud?.stopHistory();
      section = b.dataset.section;
      playerFormOpen=false; editedPlayerId="";
      championshipFormOpen=false; editedChampionshipId=""; championshipDraft=null;
      if(section==="teams"){selectedTeamId="";teamFormVisible=false;teamEditorId="";}
      selected = "";
      pendingImport = null;
      render();
      if (section === "createMatch") {
        requestAnimationFrame(() => {
          const form = app.querySelector("#match");
          if (!form) return;
          form.querySelector("select, input:not([type=hidden])")?.focus({preventScroll:true});
          scrollBelowPinnedCards(form, "instant");
        });
      }
      if (section === "overview" && !b.closest("#arenaSidebar")) {
        window.scrollTo({top:0, behavior:"instant"});
        app.querySelector(".admin-heading h1")?.focus({preventScroll:true});
      }
      if (["matchSheets","reports"].includes(section) && !C.demo) {
        toast("Carregando históricos para as súmulas…");
        await cloud.loadHistory(state.matches.map((m) => m.id));
      } else if (section === "matches" && !C.demo && role === "admin") {
        const monitored = state.matches
          .filter((m) => !["Agendada", "Adiada"].includes(m.status))
          .map((m) => m.id);
        if (monitored.length) {
          toast("Carregando lances das partidas…");
          await cloud.loadHistory(monitored);
        }
      }
    } else if (b.dataset.open) {
      if (b.hasAttribute("data-cabin-match")) {
        const match = state.matches.find(item => item.id === b.dataset.open);
        if (!canUseCabin(match) || finalStatuses.includes(match.status)) throw Error("Este jogo não está disponível para operação.");
      }
      selected = b.dataset.open;
      cabinKeyboardMatch = "";
      quickPlayers = ["", ""];
      section = b.hasAttribute("data-cabin-match") ? "operation" : "matches";
      render();
      if (!C.demo && role === "admin") await cloud.loadHistory([selected], { live: true });
    } else if (b.hasAttribute("data-back")) {
      cabinKeyboardMatch = "";
      cloud?.stopHistory();
      selected = "";
      render();
    } else if (b.dataset.status) {
      const m = state.matches.find((m) => m.id === selected);
      let reason = "";
      if (
        ["Pausada", "Suspensa", "Adiada", "Cancelada"].includes(
          b.dataset.status,
        )
      ) {
        const d = data($("#interruption"));
        reason = [d.pauseReason, d.pauseDetails]
          .filter(Boolean)
          .join(" — ")
          .slice(0, 300);
      }
      if (
        ["Encerrada", "Homologada", "Cancelada"].includes(m.status) &&
        b.dataset.status !== "Homologada"
      ) {
        reason = prompt("Justificativa para reativar ou reabrir a partida:");
        if (!reason) return;
      }
      if (
        ["Suspensa", "Cancelada", "Adiada"].includes(b.dataset.status) &&
        !confirm(
          "Confirmar " +
            b.dataset.status.toLowerCase() +
            "? O motivo será mostrado ao público.",
        )
      )
        return;
      if (
        ["Encerrada", "Homologada"].includes(b.dataset.status) &&
        !confirm("Confirmar " + b.dataset.status.toLowerCase() + "?")
      )
        return;
      await dispatch({
        type: "status",
        matchId: selected,
        status: b.dataset.status,
        reason,
      });
    } else if (b.dataset.correct) {
      const correctionMatch=b.dataset.correctMatch||selected;
      if(role!=="admin" && (!admin || (!(C.demo&&trainingMode) && !cloud?.canCorrect?.(correctionMatch))))throw Error("O administrador precisa autorizar anulações de lances para esta conta e esta partida.");
      const reason = prompt("Justificativa da anulação (fica registrada no histórico e na súmula):");
      if (reason)
        await dispatch({
          type: "correct",
          matchId: correctionMatch,
          eventId: b.dataset.correct,
          reason,
        });
    } else if (b.hasAttribute("data-set")) {
      if (confirm("Conferiu a parcial e o regulamento? Fechar set?"))
        await dispatch({ type: "set", matchId: selected });
    } else if (b.hasAttribute("data-template")) {
      sheetReady();
      const isPlayer = $("[name=importKind]").value === "player",
        rows = isPlayer
          ? [
              ["Nome", "Equipe", "Número", "Posição", "Reserva"],
              [
                "Jogador exemplo",
                "Nome exato da equipe",
                "10",
                "Atacante",
                "Não",
              ],
            ]
          : [
              ["Nome", "Sigla", "Técnico", "Categoria", "Escudo"],
              ["Equipe exemplo", "EQP", "Técnico exemplo", "Sub-17", ""],
            ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Modelo");
      XLSX.writeFile(
        wb,
        isPlayer ? "modelo-jogadores.xlsx" : "modelo-equipes.xlsx",
      );
    } else if (b.hasAttribute("data-preview")) {
      sheetReady();
      const wb = XLSX.read($("#paste").value, { type: "string", raw: true });
      prepare(
        XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
          header: 1,
          defval: "",
        }),
      );
    } else if (b.hasAttribute("data-confirm-import")) {
      if (pendingImport?.rows.length) {
        const action = pendingImport;
        await dispatch(action);
        pendingImport = null;
        if (!C.demo) toast("Importação concluída.");
      }
    } else if (b.hasAttribute("data-document-clear")) {
      documentPreviewKey = "";
      documentFilters={championship:"",sport:"",status:"",query:"",from:"",to:""};reportFilter="";render();
    } else if (b.hasAttribute("data-document-preview")) {
      if (role !== "admin" || !["matchSheets","reports","auditReports"].includes(section)) return;
      const identity = documentPreviewIdentity();
      if (section === "auditReports") {
        if (C.demo) throw Error("Abra o painel real para consultar os registros.");
        if (!generalAuditLoaded) {
          generalAuditRows = await cloud.auditRows();
          generalAuditLoaded = true;
        }
      } else {
        const matches = documentMatches();
        if (!matches.length) throw Error("Nenhuma partida na seleção.");
        if (!C.demo) await cloud.loadHistory(matches.map(m => m.id));
      }
      if (identity !== documentPreviewIdentity()) return;
      documentPreviewKey = identity;
      render();
      focusDocumentPreview();
    } else if (b.hasAttribute("data-report-pdf")) {
      if (role !== "admin" || section !== "matchSheets" || !documentPreviewReady()) return;
      const identity = documentPreviewIdentity();
      const matches = documentMatches();
      if (!matches.length) throw Error("Nenhuma partida na seleção.");
      toast("Preparando prévia do PDF…");
      const { createReportPDF } = await import("./report-pdf.js?v=logos-esquerda-1");
      const pdf = await createReportPDF(matches.map(m => reportPDFData(m)));
      if (identity === documentPreviewIdentity()) showMatchPDFPreview(pdf);
    } else if (b.hasAttribute("data-report-print")||b.hasAttribute("data-sports-report-pdf")) {
      if (role !== "admin" || !documentPreviewReady()) return;
      await prepareReportImages("#reportOutput");
      if (documentPreviewReady()) window.print();
    } else if (b.hasAttribute("data-match-json")||b.hasAttribute("data-sports-report-json")) {
      if (role !== "admin" || !documentPreviewReady()) return;
      const matches=documentMatches();
      if(!matches.length)throw Error("Não há partidas para exportar nesta seleção.");
      download(b.hasAttribute("data-match-json")?"sumulas-esportivas.json":"relatorio-esportivo.json",JSON.stringify({
        formato:b.hasAttribute("data-match-json")?"arena-sumulas-v1":"arena-relatorio-esportivo-v1",
        geradoEm:new Date().toISOString(),partidas:matches.map(match=>({...match,faseCampeonato:matchPhase(match),
          equipeCasa:{nome:name(match.home),turma:reportTeamClass(match,match.home)},
          equipeVisitante:{nome:name(match.away),turma:reportTeamClass(match,match.away)}
        }))
      },(_key,value)=>value?.toDate?value.toDate().toISOString():value,2));
    } else if (b.hasAttribute("data-report-excel")) {
      if (role !== "admin" || !documentPreviewReady()) return;
      exportExcel();
    } else if (b.hasAttribute("data-audit-view")) {
      if (role !== "admin" || C.demo)
        throw Error("O relatório oficial de alterações exige a conta de administrador conectada ao Firebase.");
      generalAuditBusy=true;render();
      try {
        generalAuditRows=await cloud.auditRows();
        generalAuditLoaded=true;
      } finally {
        generalAuditBusy=false;render();
      }
    } else if (b.hasAttribute("data-audit-pdf")||b.hasAttribute("data-audit-json")) {
      if(role!=="admin"||C.demo)throw Error("O relatório oficial exige a conta de administrador conectada ao Firebase.");
      if (!generalAuditLoaded || !documentPreviewReady()) return;
      if(b.hasAttribute("data-audit-pdf")){await prepareReportImages("#generalAuditOutput");window.print();}
      else download("relatorio-geral-alteracoes.json",JSON.stringify({formato:"arena-auditoria-v1",geradoEm:new Date().toISOString(),alteracoes:filteredAuditRows()},(_key,value)=>value?.toDate?value.toDate().toISOString():value,2));
    } else if (b.hasAttribute("data-audit-excel")) {
      if (role !== "admin")
        throw Error("Exportação exclusiva do administrador principal.");
      if (C.demo)
        throw Error(
          "Auditoria oficial está disponível após conectar ao Firebase.",
        );
      sheetReady();
      if (!generalAuditLoaded || !documentPreviewReady()) return;
      const rows = filteredAuditRows(),
        wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          rows.map((r) => ({
            ID: r.ID,
            Data: r.at?.toDate?.().toLocaleString("pt-BR") || "",
            Usuário: responsibleLabel(r),
            UID: r.actor,
            Entidade: r.entity,
            Registro: r.target,
            Revisão: r.revision,
            Ação: r.detail.type,
            Detalhes: r.detail.text,
            Motivo: r.detail.reason,
            ...auditChunks("Antes", r.before),
            ...auditChunks("Depois", r.after),
          })),
        ),
        "Auditoria",
      );
      const byEntity=Object.entries(rows.reduce((counts,r)=>{
        const label={settings:"Configurações",teams:"Equipes",players:"Jogadores",matches:"Partidas",championships:"Campeonatos",users:"Acessos"}[r.entity]||r.entity||"Outros";
        counts[label]=(counts[label]||0)+1;return counts;
      },{})).map(([entidade,quantidade])=>({Entidade:entidade,Quantidade:quantidade}));
      XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet([
        {Informação:"Gerado em",Valor:new Date().toLocaleString("pt-BR")},
        {Informação:"Total de alterações",Valor:rows.length},
        ...byEntity.map(r=>({Informação:`Alterações em ${r.Entidade}`,Valor:r.Quantidade}))
      ]),"Resumo");
      XLSX.writeFile(wb, "auditoria-esportiva.xlsx");
    } else if (b.hasAttribute("data-backup") && role === "admin")
      download("arena-copia.json", JSON.stringify(state, null, 2));
    else if (b.id === "logout") await sairParaApresentacao();
  } catch (e) {
    toast(e.message, true);
  }
});
document.addEventListener("change", async (e) => {
  try {
    if (e.target.id === "systemLogoFile") {
      const file = e.target.files[0]; if (!file) return;
      const version = ++systemLogoVersion;
      systemLogoBusy = true; toast("Preparando logo do sistema…");
      try {
        const value = await compactLogo(file);
        if (version === systemLogoVersion && $("#settings")) { setSystemLogoDraft(value); toast("Logo pronto. Clique em Salvar aparência para publicar."); }
      } finally { if (version === systemLogoVersion) systemLogoBusy = false; }
      return;
    }
    if (e.target.name === "logoURL") {
      systemLogoVersion++; systemLogoBusy = false;
      const value = e.target.value.trim();
      if (value && (!/^https:\/\//i.test(value) || value.length > 1500)) throw Error("Use um endereço HTTPS de até 1500 caracteres.");
      setSystemLogoDraft(value); return;
    }
    if (e.target.dataset.championshipFilter === "order") {
      championshipOrder = e.target.value; updateChampionshipList(); return;
    }
    if (e.target.dataset.championshipFilter === "status") {
      championshipStatus = e.target.value; updateChampionshipList(); return;
    }
    if (e.target.closest("#match") && e.target.name === "championshipId") {
      syncChampionshipDraft(); return;
    }
    if (e.target.dataset.quickPlayer !== undefined) {
      quickPlayers[Number(e.target.dataset.quickPlayer)] = e.target.value;
      return;
    }
    if (e.target.id === "badgeFile") {
      const file = e.target.files[0];
      if (file) {
        toast("Preparando imagem…");
        setBadgeDraft(await compactLogo(file));
        toast("Imagem pronta. Clique em Salvar equipe para publicar.");
      }
      return;
    }
    if (e.target.name === "badgeURL") {
      setBadgeDraft(e.target.value.trim());
      return;
    }
    if (e.target.id === "filter") {
      publicFilter = e.target.value;
      render();
    }
    if (e.target.name === "audit-search") {
      generalAuditSearch=e.target.value;
      documentPreviewKey = "";
      $("#generalAuditOutput").innerHTML=auditReportPreview();
      const actions=$("[data-document-preview]")?.nextElementSibling;
      if(actions)actions.hidden=true;
    }
    if (e.target.name?.startsWith("document-")) {
      const key=e.target.name.slice(9);
      if (Object.hasOwn(documentFilters,key)) documentFilters[key]=e.target.value;
      documentPreviewKey = "";
      reportFilter="";render();
    }
    if (e.target.name === "reportMatch") {
      reportFilter = e.target.value;
      documentPreviewKey = "";
      render();
      $("[name=reportMatch]")?.focus({preventScroll:true});
    }
    if (e.target.name === "importKind") {
      pendingImport = null;
      $("#preview").innerHTML = "";
      $("#importFile").value = "";
    }
    if (e.target.id === "importFile") {
      pendingImport = null;
      $("#preview").innerHTML = "";
      sheetReady();
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 3 * 1024 * 1024)
        throw Error("Arquivo muito grande. Máximo: 3 MB.");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", raw: true });
      prepare(
        XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
          header: 1,
          defval: "",
        }),
      );
    }
    if (e.target.name === "side") {
      const form = e.target.closest("#event, #match-substitution");
      const match = state.matches.find(item => item.id === selected);
      if (form && match) {
        const side = Number(e.target.value);
        const fields = form.id === "event" ? [["player", "Sem atleta"]] :
          [["outgoing", "Selecione quem sai"], ["incoming", "Selecione quem entra"]];
        for (const [fieldName, placeholder] of fields) {
          form.elements[fieldName].innerHTML = matchPlayerOptions(match, side, placeholder);
        }
      }
    }
  } catch (e) {
    toast(e.message, true);
  }
});
window.addEventListener("offline", () => {if(!C.demo)setConnectionStatus("offline");});
window.addEventListener("online", () => {if(!C.demo)setConnectionStatus("aguardando confirmação do servidor");});

function setBadgeDraft(value) {
  const f = $("#team");
  if (!f) return;
  f.elements.badge.value = value;
  f.elements.badgeURL.value = value.startsWith("https://") ? value : "";
  $("#badgePreview").innerHTML =
    badge({
      name: f.elements.name.value || "Time",
      short: f.elements.short.value || "TIME",
      badge: value,
    }) + '<button type="button" data-remove-badge>Remover imagem</button>';
}
async function compactLogo(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw Error("Escolha imagem PNG, JPG ou WebP.");
  if (file.size > 5 * 1024 * 1024) throw Error("A imagem deve ter até 5 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(Error("Não foi possível abrir a imagem."));
      im.src = url;
    });
    if (img.naturalWidth * img.naturalHeight > 24000000)
      throw Error(
        "Imagem muito grande. Use uma versão com menos de 24 megapixels.",
      );
    for (const size of [224, 160, 112, 80]) {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d"),
        ratio = Math.min(size / img.naturalWidth, size / img.naturalHeight),
        w = img.naturalWidth * ratio,
        h = img.naturalHeight * ratio;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      for (const format of ["image/webp", "image/png"]) {
        const value = canvas.toDataURL(format, 0.82);
        if (value.length <= 40000) return value;
      }
    }
    throw Error("Não foi possível compactar esta imagem. Tente outra.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
const watermark = document.createElement("div");
watermark.className = "watermark";
watermark.textContent = "WagnerBIZZA";
document.body.append(watermark);
if ($("footer"))
  $("footer").textContent = "Arena • Central esportiva • WagnerBIZZA";
// 13 — PREFERÊNCIAS LOCAIS E AJUDA. Nunca altera placares ou permissões.
const preferenceKey = "arena-preferencias-v1";
const preferenceDefaults = { theme: "dark", text: "normal", contrast: false, motion: false, help: true };
function readPreferences(saved) {
  try {
    const p = saved || JSON.parse(localStorage.getItem(preferenceKey) || "null") || {};
    return {theme:["dark","light","auto"].includes(p.theme)?p.theme:"dark",text:["normal","large","larger"].includes(p.text)?p.text:"normal",contrast:p.contrast===true,motion:p.motion===true,help:p.help!==false};
  } catch { return {...preferenceDefaults}; }
}
let preferences = readPreferences();
function applyPreferences() {
  const root = document.documentElement;
  applyAppearance(getAppearance().theme || preferences.theme);
  for (const control of document.querySelectorAll("[data-pref=theme]")) control.value = getAppearance().theme || preferences.theme;
  for (const control of document.querySelectorAll("[data-brand-color]")) control.value = getAppearance().brand || "blue";
  root.dataset.textSize = preferences.text;
  root.classList.toggle("high-contrast",preferences.contrast);
  root.classList.toggle("reduce-motion",preferences.motion);
  root.dataset.contextHelp = String(preferences.help);
}
function savePreferences() {
  applyPreferences();
  try {
    if (admin && !C.demo && user?.uid && role) savePersonalTools({...readPersonalTools(), reading:preferences});
    else localStorage.setItem(preferenceKey,JSON.stringify(preferences));
  }
  catch { toast("Preferência aplicada nesta página. O navegador não permitiu salvá-la."); }
}
function helpFor(el) {
  if(el.matches("[data-quick]"))return "Acrescenta a pontuação indicada à equipe. Confira a equipe e o atleta antes de registrar.";
  if(el.matches("[data-correct]"))return "Anula este lançamento com justificativa, preservando a auditoria. Disponível ao administrador e ao operador da partida autorizada.";
  if(el.matches("[data-status]"))return "Altera a situação do jogo. Interrupções e reaberturas podem exigir justificativa.";
  if(el.matches("[data-clock-command]"))return "Inicia ou para apenas o cronômetro. Os segundos na tela não geram gravações a cada segundo.";
  if(el.matches("[data-open]"))return "Abre os controles desta partida. O acesso depende das permissões da sua conta.";
  if(el.matches("[data-google-link]"))return "Vincula Google à conta atual, mantendo o mesmo usuário. Escolha a identidade correta na janela do Google.";
  if(el.matches("[data-google-entry]"))return "Abre a janela do Google. Novos operadores continuam dependendo da aprovação do administrador.";
  if(el.matches("[data-list-filter]"))return "Filtra apenas a visualização. Não altera ou exclui nenhum cadastro.";
  if(el.matches("[data-list-group]"))return "Alterna entre partidas em andamento, finalizadas e todas. Os registros são preservados.";
  if(el.matches("[data-backup]"))return "Baixa uma cópia JSON para consulta. Esta versão ainda não possui restauração automática.";
  if(el.matches("[data-access-edit]"))return "Permite ao administrador aprovar, bloquear, atribuir partidas e conceder permissões específicas de cadastro esportivo.";
  const key=el.dataset.section;
  const sections={cleanup:"Prévia, cópia e exclusão de partidas de teste. Exclusivo do administrador principal.",standings:"Classificação do futebol calculada pelos jogos encerrados ou homologados de cada campeonato.",overview:"Resumo dos jogos atuais e consulta das finalizadas.",championships:"Cadastro de campeonatos e temporadas. Acesso do administrador ou de operadores autorizados.",createMatch:"Cadastro de uma nova partida. Acesso do administrador ou de operadores autorizados.",teams:"Cadastro e edição de equipes, técnicos, categorias e escudos.",players:"Cadastro do elenco, número, posição e titular ou reserva.",matches:"Acompanhamento dos jogos; placar e lances só podem ser alterados em partidas atribuídas.",imports:"Importa equipes ou jogadores por planilha ou texto, com prévia antes de confirmar.",matchSheets:"Visualiza e exporta súmulas em PDF ou JSON. Exclusivo do administrador principal.",reports:"Visualiza resultados e exporta relatórios esportivos em PDF, Excel ou JSON.",auditReports:"Consulta todas as alterações administrativas e exporta em PDF, Excel ou JSON.",certificates:"Emite certificados e baixa a visualização em PDF ou seus dados em JSON.",settings:"Aparência pública do sistema: logo, título, cores e capa.",users:"Solicitações de acesso, aprovação, bloqueio, partidas atribuídas e permissões específicas.",account:"Identificação da conta conectada e formas de entrada vinculadas."};
  if(sections[key])return sections[key];
  if(el.tagName==="INPUT"||el.tagName==="TEXTAREA"||el.tagName==="SELECT"){
    const label=el.closest("label")?.childNodes[0]?.textContent?.trim()||el.getAttribute("aria-label")||"este campo";
    return `${el.required?"Campo obrigatório. ":""}${label}.${el.maxLength>0?" Limite de "+el.maxLength+" caracteres.":""}`;
  }
  const text=el.textContent.trim();
  const known={"Salvar aparência":"Publica a aparência na central, no cadastro e no painel público.","Estornar":"Corrige um lançamento com justificativa, preservando o histórico.","Salvar vínculo com justificativa":"Vincula a partida ao campeonato da mesma modalidade e registra a justificativa.","Limpar filtros":"Restaura os filtros iniciais desta lista. Não apaga dados.","Criar partida":"Programa uma partida com cópia do elenco cadastrado naquele momento.","Cadastrar campeonato":"Cria uma edição do campeonato. A modalidade fica fixa após salvar.","Preparar prévia":"Analisa os dados antes da importação. Confira os resultados antes de confirmar."};
  return known[text]||"";
}
let helpTarget=null;
function hideContextHelp(){
  const tip=document.getElementById("arenaContextHelp"); if(tip)tip.hidden=true;
  if(helpTarget){const ids=(helpTarget.getAttribute("aria-describedby")||"").split(" ").filter(id=>id&&id!=="arenaContextHelp");if(ids.length)helpTarget.setAttribute("aria-describedby",ids.join(" "));else helpTarget.removeAttribute("aria-describedby");}
  helpTarget=null;
}
function showContextHelp(target){
  hideContextHelp();if(!preferences.help||!target)return;
  const content=helpFor(target);if(!content)return;
  const tip=document.getElementById("arenaContextHelp");if(!tip)return;
  helpTarget=target;tip.textContent=content;tip.hidden=false;
  target.setAttribute("aria-describedby",[target.getAttribute("aria-describedby"),"arenaContextHelp"].filter(Boolean).join(" "));
}
function setupAccessibility(){
  applyPreferences();
  const main=document.querySelector("main");if(main){main.id="mainContent";main.tabIndex=-1;}
  document.body.insertAdjacentHTML("afterbegin",'<a class="skip-link" href="#mainContent">Pular para o conteúdo principal</a>');
  const region=document.createElement("section");region.className="accessibility-bar noprint";
  region.innerHTML=`<details id="arenaPreferences"><summary>Aparência, acessibilidade e ajuda</summary><div class="preference-controls"><label>Tema<select data-pref="theme"><option value="dark">Escuro</option><option value="light">Claro</option><option value="auto">Automático — seguir dispositivo</option></select></label><label>Cor do nome da Arena<select data-brand-color><option value="blue">Azul Arena</option><option value="text">Branco ou escuro, conforme o tema</option><option value="violet">Roxo</option><option value="amber">Âmbar</option></select></label><label>Tamanho do texto<select data-pref="text"><option value="normal">Padrão</option><option value="large">Maior</option><option value="larger">Muito maior</option></select></label><label class="preference-check"><input type="checkbox" data-pref="contrast">Contraste reforçado</label><label class="preference-check"><input type="checkbox" data-pref="motion">Reduzir movimentos</label><label class="preference-check"><input type="checkbox" data-pref="help">Mostrar ajuda contextual</label><button type="button" data-reset-preferences>Restaurar preferências</button></div><p>Preferências deste navegador. Use Tab para navegar, Enter para ativar e Esc para fechar a ajuda. No celular, toque em Ajuda da função e depois no controle desejado.</p><button type="button" data-touch-help aria-pressed="false">Ajuda da função: desativada</button><p id="touchHelpStatus" role="status"></p></details>`;
  document.getElementById("mode")?.after(region);
  for(const el of region.querySelectorAll("[data-pref]")){if(el.type==="checkbox")el.checked=preferences[el.dataset.pref];else el.value=preferences[el.dataset.pref];}
  applyPreferences();
  const tip=document.createElement("div");tip.id="arenaContextHelp";tip.role="tooltip";tip.hidden=true;document.body.append(tip);
  let touchHelp=false;
  document.addEventListener("change",e=>{const k=e.target.dataset.pref;if(e.target.hasAttribute("data-brand-color")){setAppearance({brand:e.target.value});applyPreferences();return;}if(!Object.hasOwn(preferenceDefaults,k))return;if(k==="theme")setAppearance({theme:e.target.value});preferences[k]=e.target.type==="checkbox"?e.target.checked:e.target.value;hideContextHelp();savePreferences();});
  document.addEventListener("pointerover",e=>{if(e.pointerType!=="touch")showContextHelp(e.target.closest("button,input,select,textarea,summary"));});
  document.addEventListener("pointerout",e=>{if(helpTarget&&!helpTarget.contains(e.relatedTarget))hideContextHelp();});
  document.addEventListener("focusin",e=>showContextHelp(e.target));
  document.addEventListener("focusout",hideContextHelp);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){hideContextHelp();touchHelp=false;const b=document.querySelector("[data-touch-help]");if(b){b.setAttribute("aria-pressed","false");b.textContent="Ajuda da função: desativada";}}});
  document.addEventListener("click",e=>{
    const b=e.target.closest("button,input,select,textarea");if(!b)return;
    if(b.hasAttribute("data-touch-help")){touchHelp=!touchHelp;b.setAttribute("aria-pressed",String(touchHelp));b.textContent="Ajuda da função: "+(touchHelp?"ativada":"desativada");return;}
    if(b.hasAttribute("data-reset-preferences")){preferences={...preferenceDefaults};setAppearance({theme:"dark",brand:"blue"});savePreferences();for(const el of region.querySelectorAll("[data-pref]")){if(el.type==="checkbox")el.checked=preferences[el.dataset.pref];else el.value=preferences[el.dataset.pref];}hideContextHelp();return;}
    if(touchHelp&&!b.closest(".accessibility-bar")&&!b.closest("#arenaTutorial")&&!b.closest("#sessionIdentity")){e.preventDefault();e.stopImmediatePropagation();document.getElementById("touchHelpStatus").textContent=helpFor(b)||"Este controle não possui uma explicação adicional.";showContextHelp(b);}
  },true);
  watchAppearance(applyPreferences);
}
setupAccessibility();

// 14 — Tour visual. Navega somente na interface; não envia comandos nem grava dados.
let tutorialIndex = 0, tutorialReturnFocus = null, tutorialContext = null;
function tutorialSteps() {
  const step=(title,body,target,area=null,game=false)=>({title,body,target,area,game});
  const common=[
    step("Sua identidade", "Confira a conta e o perfil no cabeçalho. O tour apenas explica: os controles destacados não são acionados. Use Próximo, Anterior ou o índice para explorar.", "#sessionIdentity, #systemBrand"),
  ];
  if (!admin) return [
    step("Painel público", "Acompanhe partidas sem entrar em uma conta. Os dados publicados são atualizados pela organização.", "#hero"),
    step("Modalidade", "Filtre os jogos pela modalidade. O filtro muda a consulta na tela, sem alterar resultados.", "#filter"),
    step("Atalhos e números", "Os indicadores abrem jogos ao vivo, agenda, resultados e equipes.", ".public-metrics"),
    step("Abas de acompanhamento", "Jogos atuais, Ao vivo, Agenda, Resultados, Equipes, Classificação e Diversão organizam o conteúdo público.", ".public-navigation"),
    step("Placar e situação", "O placar pertence às duas equipes mostradas. Ao vivo é a situação da partida; o relógio pode estar parado. Chegar a zero não encerra automaticamente o jogo.", ".match-card .score, #publicHubContent"),
    step("Tempo e acréscimos", "A organização publica os minutos e inicia a contagem separadamente. Tempo esgotado aguarda a decisão de encerramento.", ".match-card [data-clock], .match-card, #publicHubContent"),
    step("Lances anteriores", "Abra Ver lances anteriores para consultar os acontecimentos publicados. Recentes e Anteriores rolam a lista; Carregar lances mais antigos busca outro grupo. Motivos privados e responsáveis da auditoria não são divulgados.", "[data-timeline-toggle], .match-events, .match-card, #publicHubContent"),
    step("Compartilhar e QR code", "Compartilhe o endereço público. Os recursos disponíveis permitem copiar o link e baixar o QR code, inclusive com o logo.", "#publicTools, header"),
    step("Leitura e ajuda", "Tema, tamanho do texto, contraste e movimentos são preferências deste navegador. As setas laterais vão ao topo e ao fim da página.", ".accessibility-float, #arenaPageNavigation, header"),
  ];
  if (!C.demo && (!user || !role)) return [
    ...common,
    step("Entrar ou solicitar acesso", "Use e-mail e senha ou Google. Novo operador informa nome, e-mail e telefone e aguarda aprovação. Uma conta existente deve vincular Google por Minha conta.", "#login, #app"),
    step("Confirmação e aprovação", "Confirme o e-mail quando solicitado. O administrador aprova o acesso e libera partidas ou campeonatos; criar conta não concede operação automaticamente.", "#app"),
    step("Recuperação e segurança", "Use a recuperação de senha quando necessário. A demonstração com dados fictícios é aberta em outra aba, pelo Treinamento.", "#app"),
  ];
  const steps=[...common,
    step("Visão geral e atalhos", "Use os botões de navegação e os atalhos para encontrar as áreas. A busca de funções ajuda a localizar controles.", ".arena-toolbar, #view", "overview"),
    step("Meus atalhos e favoritos", "Escolha as funções no topo. Clique com o botão direito ou segure uma aba para fixar, favoritar e escolher a cor. As preferências são desta conta e deste navegador; as permissões continuam valendo.", ".personal-shortcuts, #view", "overview"),
    step("Localizar partidas", "Pesquise equipe, competição ou local e filtre por modalidade, situação e campeonato. Todas inclui os jogos encerrados.", "#view", "matches"),
    step("Placar da partida", "Confira equipes, modalidade, etapa e situação antes de operar. Se não houver partida acessível, o tour informa a ausência; use o Treinamento para praticar.", ".console-score .score, #view", "matches", true),
    step("Iniciar ou retomar", "O atalho inicia o jogo e o relógio conforme a situação atual. Retomar preserva o tempo acumulado. Não reinicie um período esgotado sem configurar a próxima decisão.", ".match-guide, #view", "matches", true),
    step("Gol ou ponto rápido", "Selecione o atleta quando desejar e use o valor da equipe correta. Basquete possui valores próprios. O lançamento real só fica disponível nas condições autorizadas.", ".quick-grid, #view", "matches", true),
    step("Cartões e faltas rápidos", "Amarelo, vermelho e falta usam a equipe e o atleta selecionados. Vermelho exige conferência. Outros acontecimentos ficam no formulário de lances.", ".quick-buttons, #view", "matches", true),
    step("Interrupção e etapa", "Pausar ou suspender para o relógio e publica o motivo indicado. Atualizar etapa não zera o tempo automaticamente. Encerrar é uma decisão separada.", "[data-status], #view", "matches", true),
    step("Acréscimos", "Defina os minutos e publique. O anúncio aparece no painel, mas a contagem começa em Iniciar acréscimos. Ao zerar, confira a decisão da arbitragem e encerre ou ajuste conforme necessário.", "#added-time, [name=addedMinutes], #view", "matches", true),
    step("Configuração do relógio", "Pare o relógio, escolha modo e duração, informe o tempo já decorrido e o motivo e salve. Os atalhos de duração apenas preenchem; confirme em Salvar ajuste.", "#clockSettings, #view", "matches", true),
    step("Avisos ao público", "Use a seção Avisos ao público e os atalhos da mesa para comunicar decisões. A mensagem publicada é pública. Não escreva dados pessoais ou orientações internas nesse campo.", "[data-op-panel=notices], #view", "matches", true),
    step("Histórico público e auditoria", "Lances anteriores mostra a publicação esportiva. O administrador consulta também a auditoria privada e pode publicar lances antigos. A quantidade exibida é definida em Configurações.", "[data-timeline-toggle], #view", "matches", true),
  ];
  if (role==="admin" || canManageRosters()) steps.push(
    step("Equipes", "Cadastre nome, sigla, técnico e escudo. O perfil da equipe reúne elenco e informações. Arquivar preserva os vínculos; alterações atuais não reescrevem súmulas antigas.", "#view", "teams"),
    step("Jogadores", "Informe equipe, nome, camisa, posição e titular ou reserva. Confira o elenco antes de criar a partida, pois a súmula guarda a escalação daquele momento.", "#view", "players"),
    step("Importar com prévia", "Escolha equipes ou jogadores, carregue os dados e confira a prévia. Só a confirmação importa os registros. O tour nunca confirma importação.", "#view", "imports"));
  if (role==="admin" || canManageChampionships()) steps.push(step("Campeonatos e fichas", "Cadastre temporada, modalidade e categoria. Use as fichas de inscrição com camisa e posição. Encerrar um campeonato impede novas partidas vinculadas, sem encerrar os jogos existentes.", "#view", "championships"));
  if (role==="admin" || canCreateMatches()) steps.push(step("Cadastrar partida", "Vincule o campeonato, escolha equipes diferentes e informe data e local. O vínculo identifica a competição e ajuda a conceder operação por campeonato.", "#view", "createMatch"));
  if (role==="admin") steps.push(
    step("Anulação e correção", "Anular lance com motivo preserva o original. Operadores autorizados corrigem jogos abertos; o administrador também retifica partidas encerradas e sets fechados. Para acrescentar lances que não foram registrados, o administrador reabre com motivo. O tour não altera registros.", "#view", "matches", true),
    step("Classificação", "Confira a classificação dos campeonatos de futebol e futsal disponíveis e a situação das partidas usadas no cálculo.", "#view", "standings"),
    step("Operadores e partidas", "Monitore os operadores e as partidas. Aprovação e atribuição são controles distintos; acompanhar um campeonato não equivale a operar.", "#view", "monitor"),
    step("Usuários e permissões", "Aprove, bloqueie e conceda operação por partida ou campeonato inteiro. A exclusão de acesso preserva auditoria e não apaga automaticamente o login do Firebase Authentication.", "#view", "users"),
    step("Súmulas", "Filtre campeonato, modalidade, situação, período e equipe. A súmula inclui elenco, lances, interrupções, acréscimos e responsáveis disponíveis. PDF, impressão e JSON usam a seleção.", "#view", "matchSheets"),
    step("Relatórios esportivos", "Use os mesmos filtros e exporte resultados e detalhes. O Excel separa os dados em abas. O histórico deve estar carregado antes de gerar o documento.", "#view", "reports"),
    step("Auditoria geral", "Consulte alterações e pesquise nome, UID, campeonato, equipe ou acontecimento. Antes e depois ajudam a conferir o que mudou. Esses detalhes são administrativos.", "#view", "auditReports"),
    step("Certificados", "Preencha participante, participação, evento e emissão. O código identifica a emissão, mas não representa validação pública online. O sistema não mantém um arquivo permanente das emissões.", "#view", "certificates"),
    step("Identidade e documentos", "Configure título, logo, cor, capa e limites de lances. Salvar aparência publica a mudança. Os logos e preferências da ficha de inscrição são locais a este navegador.", "#view", "settings"),
    step("Lixeira de registros", "Prepare os registros antigos, selecione os testes e confira os vínculos. Reservar os mantém no banco, exclusivos do administrador. Contas e senhas são preservadas. Restaurar reativa as permissões antigas dos registros.", "#view", "testData"),
    step("Credenciais de eventos", "Emita identificações por evento com pessoa, função e validade. Consulte, imprima e revogue os crachás. Eles não concedem permissões de login e não têm validação pública online.", "#view", "credentials"),
    step("Limpeza e lixeira", "A limpeza exige conferência e cópia. Partidas elegíveis podem ser recuperadas por 30 dias. A purga definitiva é separada e remove os detalhes; não use sem revisar.", "#view", "cleanup"));
  steps.push(step("Minha conta", "Confira os dados pessoais e os métodos de entrada. Vincule Google à conta existente, mantendo a identidade. Conflitos entre contas precisam ser tratados sem criar cadastros duplicados.", "#view", "account"),
    step("Treinamento e suporte", "Treinamento abre dados fictícios em outra aba. Pratique iniciar, lançar, pausar, publicar acréscimos e encerrar. Este tour não executou nenhuma dessas ações.", "#view", "documentation"));
  return steps;
}
let tutorialFrame=0, tutorialStep=null, tutorialOpenedDetails=[];
function tutorialTarget(selector) {
  for(const part of selector.split(",")){const el=$(part.trim());if(el && !el.closest("[hidden]") && el.getClientRects().length)return el;}
  return null;
}
function positionTutorial() {
  const dialog=$("#arenaTutorial");
  if(!dialog?.open || !tutorialStep)return;
  const panel=$("#arenaTourPanel"), svg=$("#arenaTourShade"), ring=$("#arenaTourRing");
  const w=window.innerWidth,h=window.innerHeight;
  svg.setAttribute("viewBox",`0 0 ${w} ${h}`);
  const target=tutorialTarget(tutorialStep.target);
  const r=target?.getBoundingClientRect();
  const panelTop=panel.getBoundingClientRect().top-12;
  const x=r?Math.max(6,r.left-6):0,y=r?Math.max(6,r.top-6):0;
  const right=r?Math.min(w-6,r.right+6):0,bottom=r?Math.min(panelTop,r.bottom+6):0;
  const visible=r && right>x && bottom>y;
  $("#arenaTourMask").setAttribute("d",`M0 0H${w}V${h}H0Z`+(visible?` M${x} ${y}H${right}V${bottom}H${x}Z`:""));
  ring.hidden=!visible;
  if(visible)Object.assign(ring.style,{left:x+"px",top:y+"px",width:(right-x)+"px",height:(bottom-y)+"px"});
}
function drawTutorial() {
  for(const d of tutorialOpenedDetails)if(d.isConnected)d.open=false;
  tutorialOpenedDetails=[];
  const steps=tutorialSteps();tutorialIndex=Math.max(0,Math.min(tutorialIndex,steps.length-1));
  const step=steps[tutorialIndex];tutorialStep=step;
  if(step.area && admin){section=step.area;selected="";
    if(step.game)operationPanel=step.title==="Avisos ao público"?"avisos":"tempo";
    if(step.game){const match=state.matches.find(m=>m.status==="Ao vivo"&&(role==="admin"||C.demo||cloud?.canOperate(m.id)))||state.matches.find(m=>role==="admin"||C.demo||cloud?.canOperate(m.id));selected=match?.id||"";}
    render();
  }
  const target=tutorialTarget(step.target);
  if(target)for(let d=target.closest("details");d;d=d.parentElement?.closest("details")){if(!d.open){d.open=true;tutorialOpenedDetails.push(d);}}
  $("#arenaTutorialProgress").textContent=`Passo ${tutorialIndex+1} de ${steps.length}`;
  $("#arenaTutorialTitle").textContent=step.title;
  $("#arenaTutorialBody").textContent=step.body+(step.game&&!selected?" Nenhuma partida autorizada está disponível nesta sessão.":"");
  const index=$("#arenaTourIndex");index.innerHTML=steps.map((s,i)=>`<option value="${i}" ${i===tutorialIndex?"selected":""}>${i+1}. ${esc(s.title)}</option>`).join("");
  $("#arenaTutorialPrevious").disabled=tutorialIndex===0;
  $("#arenaTutorialNext").textContent=tutorialIndex===steps.length-1?"Concluir":"Próximo";
  if(target){const r=target.getBoundingClientRect(),available=Math.max(80,window.innerHeight-$("#arenaTourPanel").getBoundingClientRect().height-40);window.scrollTo({top:Math.max(0,window.scrollY+r.top-Math.max(16,(available-Math.min(r.height,available))/2)),behavior:"instant"});}
  cancelAnimationFrame(tutorialFrame);tutorialFrame=requestAnimationFrame(positionTutorial);
  $("#arenaTutorialTitle").focus({preventScroll:true});
}
function setupTutorial() {
  const bar=$(".accessibility-bar");if(!bar)return;
  const open=document.createElement("button");open.type="button";open.dataset.openTutorial="";open.textContent="Demonstração guiada das funções";bar.append(open);
  const dialog=document.createElement("dialog");dialog.id="arenaTutorial";dialog.className="arena-visual-tour noprint";
  dialog.setAttribute("aria-labelledby","arenaTutorialTitle");dialog.setAttribute("aria-describedby","arenaTutorialBody");
  dialog.innerHTML='<svg id="arenaTourShade" aria-hidden="true" preserveAspectRatio="none"><path id="arenaTourMask" fill-rule="evenodd"/></svg><div id="arenaTourRing" aria-hidden="true" hidden></div><section id="arenaTourPanel"><div class="arena-dialog-heading"><p id="arenaTutorialProgress" aria-live="polite"></p><button type="button" class="arena-close-x" id="arenaTutorialClose" aria-label="Fechar guia" title="Fechar guia">×</button></div><h2 id="arenaTutorialTitle" tabindex="-1"></h2><p id="arenaTutorialBody"></p><label>Ir para uma função<select id="arenaTourIndex"></select></label><p class="muted">Demonstração explicativa. Nenhum botão do jogo é acionado.</p><div class="toolbar"><button type="button" id="arenaTutorialPrevious">Anterior</button><button type="button" id="arenaTutorialNext" class="primary">Próximo</button></div></section>';
  document.body.append(dialog);
  open.addEventListener("click",()=>{hideContextHelp();tutorialReturnFocus=document.body.classList.contains("has-account-menu")?$("#accountMenuToggle"):$("#publicTools > summary")||document.activeElement;tutorialContext={section,selected,operationPanel,scroll:window.scrollY,role};tutorialIndex=0;dialog.showModal();drawTutorial();});
  $("#arenaTutorialPrevious").addEventListener("click",()=>{tutorialIndex--;drawTutorial();});
  $("#arenaTutorialNext").addEventListener("click",()=>{if(tutorialIndex>=tutorialSteps().length-1)dialog.close();else{tutorialIndex++;drawTutorial();}});
  $("#arenaTourIndex").addEventListener("change",e=>{tutorialIndex=Number(e.target.value);drawTutorial();});
  $("#arenaTutorialClose").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{cancelAnimationFrame(tutorialFrame);tutorialStep=null;for(const d of tutorialOpenedDetails)if(d.isConnected)d.open=false;tutorialOpenedDetails=[];if(tutorialContext){section=tutorialContext.section;selected=tutorialContext.selected;operationPanel=tutorialContext.operationPanel;render();window.scrollTo({top:tutorialContext.scroll,behavior:"instant"});tutorialContext=null;}hideContextHelp();if(tutorialReturnFocus?.isConnected)tutorialReturnFocus.focus({preventScroll:true});});
  const reposition=()=>{cancelAnimationFrame(tutorialFrame);tutorialFrame=requestAnimationFrame(()=>{if(dialog.open && tutorialContext?.role!==role){dialog.close();return;}positionTutorial();});};
  window.addEventListener("resize",reposition,{passive:true});
  window.addEventListener("scroll",reposition,{passive:true});
  new MutationObserver(reposition).observe(app,{childList:true,subtree:true});
}
setupTutorial();

// 15 — TREINAMENTO ISOLADO. O parâmetro só ativa dados locais fictícios.
// Não altera window.CONFIG e não abre conexão com Firebase neste modo.
function trainingSeed() {
  let s = D.fresh();
  s = D.reduce(s,{type:"settings",data:{title:"Arena — Treinamento",subtitle:"Dados fictícios para aprender sem alterar o evento real.",color:"#15c3ed",banner:"",logo:""}});
  for(const [name,short,coach] of [["Treino Azul","AZL","Técnico fictício Azul"],["Treino Verde","VER","Técnico fictício Verde"]]) s=D.reduce(s,{type:"team",data:{name,short,coach,category:"Demonstração",badge:""}});
  for(const t of s.teams) for(let i=1;i<=2;i++) s=D.reduce(s,{type:"player",data:{name:`Atleta fictício ${t.short} ${i}`,team:t.id,number:String(i+6),position:"Treinamento",reserve:i===2}});
  for(const sport of ["Futebol","Basquete"]){
    s=D.reduce(s,{type:"championship",data:{name:`Copa Treino ${sport}`,season:"Demonstração",sport,category:"Treinamento",status:"Planejado"}});
    s=D.reduce(s,{type:"match",data:{sport,championshipId:s.championships.at(-1).id,home:s.teams[0].id,away:s.teams[1].id,date:new Date().toISOString(),place:"Local fictício de treinamento",referees:"Arbitragem fictícia",stage:"1"}});
    const m=s.matches.at(-1);m.score=[0,0];m.clock=M.emptyClock();m.publicNotice="";m.rosterTeams=Object.fromEntries(m.roster.map(p=>[p.id,p.team]));
  }
  return s;
}
function trainingStore(value) {
  try { localStorage.setItem(key,JSON.stringify(value)); }
  catch { throw Error("O navegador não permitiu salvar o treino local. Nenhum dado real foi alterado."); }
}
function setupTraining() {
  const bar=document.querySelector(".accessibility-bar");if(!bar)return;
  if(!trainingMode){
    const link=document.createElement("a");link.className="button";link.style.margin="8px 0 0 8px";
    const url=new URL("painel.html",location.href);url.search="?demonstracao=1";
    link.href=url.href;link.target="_blank";link.rel="noopener";link.dataset.trainingEntry="";link.textContent="Treinamento — dados fictícios";bar.append(link);return;
  }
  const banner=document.createElement("section");banner.className="card noprint";banner.style.cssText="margin:16px 5%;border:3px solid #ba891a";
  banner.innerHTML='<div class="brand" id="trainingBrand"></div><h2>Treinamento de partida</h2><p>Escolha um perfil e pratique com dados fictícios salvos neste navegador.</p><div class="toolbar"><label>Simular perfil<select id="trainingRole"><option value="admin">Administrador</option><option value="operator">Operador</option><option value="operator-rosters">Operador com cadastros</option><option value="operator-matches">Operador que cria partidas</option><option value="operator-championships">Operador que gerencia campeonatos</option><option value="operator-games-view">Operador que acompanha jogos</option></select></label><button type="button" id="trainingReset">Reiniciar apenas o treino</button><a class="button" id="trainingCentral">Voltar à central real</a><a class="button" id="trainingPublic" target="_blank" rel="noopener">Ver painel público do treino</a></div><p class="muted">Na Cabine de Operação, selecione um jogo de treino, inicie o cronômetro e registre um lance. Depois, confira o placar no painel público do treino.</p>';
  bar.after(banner);
  const central=new URL("painel.html",location.href);central.search="";document.getElementById("trainingCentral").href=central.href;
  const pub=new URL("index.html",location.href);pub.search="?demonstracao=1";document.getElementById("trainingPublic").href=pub.href;
  for(const link of document.querySelectorAll("header a")) {const url=new URL(link.href,location.href);if(url.origin===location.origin){url.search="?demonstracao=1";link.href=url.href;}}
  document.getElementById("trainingRole").addEventListener("change",e=>{role=e.target.value==="admin"?"admin":"operator";operatorPermissions=e.target.value==="operator-rosters"?["rosters"]:e.target.value==="operator-matches"?["matchesCreate"]:e.target.value==="operator-championships"?["championships"]:e.target.value==="operator-games-view"?["gamesView"]:[];section="overview";selected="";render();toast("Perfil simulado: "+(role==="admin"?"administrador":"operador")+". Dados apenas de treinamento.");});
  document.getElementById("trainingReset").addEventListener("click",()=>{
    if(!confirm("Reiniciar somente os dados fictícios deste treino? Os dados reais não serão alterados."))return;
    try{const seed=trainingSeed();trainingStore(seed);state=seed;selected="";section="overview";pendingImport=null;quickPlayers=["",""];render();toast("Treino reiniciado com dados fictícios.");}catch(e){toast(e.message,true);}
  });
}
setupTraining();

// 16 — CLASSIFICAÇÃO DE FUTEBOL E FUTSAL. Calculada sem novas gravações no Firebase.
// Critérios desta versão: pontos, vitórias, saldo de gols e gols pró.
let standingChampionship = "";
const rankedSports = ["Futebol","Futsal"];
function footballTable(matches, sport = "Futebol") {
  const teams = new Map();
  const ensure=id=>{if(!teams.has(id))teams.set(id,{id,points:0,played:0,wins:0,draws:0,losses:0,gf:0,ga:0,gd:0});return teams.get(id);};
  let counted=0,invalid=0;
  for(const m of matches){
    if(m.sport!==sport||m.status==="Cancelada"||!m.home||!m.away||m.home===m.away)continue;
    const home=ensure(m.home),away=ensure(m.away);
    if(!["Encerrada","Homologada"].includes(m.status))continue;
    const score=D.score(m);
    if(score.length!==2||!score.every(n=>Number.isInteger(n)&&n>=0)){invalid++;continue;}
    counted++;
    for(const [t,gf,ga] of [[home,score[0],score[1]],[away,score[1],score[0]]]){
      t.played++;t.gf+=gf;t.ga+=ga;t.gd=t.gf-t.ga;
      if(gf>ga){t.wins++;t.points+=3;}else if(gf===ga){t.draws++;t.points++;}else t.losses++;
    }
  }
  const comparison=(a,b)=>b.points-a.points||b.wins-a.wins||b.gd-a.gd||b.gf-a.gf;
  const rows=[...teams.values()].sort((a,b)=>comparison(a,b)||name(a.id).localeCompare(name(b.id),"pt-BR"));
  rows.forEach((r,i)=>{r.position=i&&comparison(r,rows[i-1])===0?rows[i-1].position:i+1;r.tied=rows.some(other=>other!==r&&comparison(r,other)===0);});
  return {rows,counted,invalid};
}
function standingChampionships(){
  const choices = new Map();
  const add = (id, sport, title) => {
    if (!D.SPORTS.includes(sport)) return;
    const key = JSON.stringify([id,sport]);
    if (!choices.has(key)) choices.set(key,{key,id,sport,title:(title || "Campeonato") + " · " + sport});
  };
  if (admin && role === "admin") {
    for (const c of state.championships || []) {
      if (!c.testData) add(c.id,c.sport,[championshipTitle(c),c.category].filter(Boolean).join(" · "));
    }
  }
  for (const match of state.matches) {
    if (!match.testData && (admin || !match.publicHidden)) add(match.championshipId || "",match.sport,match.championshipId ? match.competition : "Partidas avulsas");
  }
  return [...choices.values()].sort((a,b)=>a.title.localeCompare(b.title,"pt-BR"));
}
function standingFor(choice){
  const matches = choice ? state.matches.filter(match=>
    (match.championshipId || "") === choice.id && match.sport === choice.sport && !match.testData && (admin || !match.publicHidden)
  ) : [];
  return {...footballTable(rankedSports.includes(choice?.sport) ? matches : [],choice?.sport),choice,matches};
}
function disputeTable(matches){
  const ordered = matches.slice().sort((a,b)=>String(a.date || "").localeCompare(String(b.date || "")));
  const headers = ["Equipe 1","Equipe 2","Data e horário","Local","Situação","Placar","Parciais","Ação"];
  return ordered.length ? table(headers,ordered.map(match => {
    const score = match.status === "Cancelada" || ["Agendada","Adiada"].includes(match.status)
      ? "—" : gameResult(match).join(" × ");
    const action = admin
      ? (canUseCabin(match) ? `<button type="button" data-open="${esc(match.id)}">Abrir partida</button>` : "")
      : `<button type="button" data-public-dispute="${esc(match.id)}">Ver partida</button>`;
    const fields = [name(match.home),name(match.away),match.date ? format(match.date) : "A definir",
      match.place || "A definir",match.status,score,(match.sets || []).map(set=>set.score.join(" × ")).join(" / ") || "—"];
    return `<tr>${fields.map(value=>`<td>${esc(value)}</td>`).join("")}<td>${action}</td></tr>`;
  })) : empty("Ainda não há disputas nesta edição e modalidade.");
}
function standingGroup(choice){
  const {rows,counted,invalid,matches}=standingFor(choice);
  const disputes = `<h3>Disputas da edição e modalidade</h3>${disputeTable(matches)}`;
  if (!rankedSports.includes(choice?.sport) || !choice.id) return disputes;
  return `<p class="muted" role="status">${counted} partida(s) computada(s). ${rows.length} equipe(s) identificada(s) nas partidas não canceladas desta edição e modalidade.</p>${invalid?'<p class="public-notice">Há resultado inválido fora do cálculo. O administrador deve conferir os registros.</p>':""}${rows.length?table(["Posição","Equipe","Sigla","Categoria da equipe","Pontos","Jogos","Vitórias","Empates","Derrotas","Gols pró","Gols contra","Saldo"],rows.map(r=>tr([r.position+"º"+(r.tied?" (empate)":""),name(r.id),team(r.id).short || "—",team(r.id).category || "—",r.points,r.played,r.wins,r.draws,r.losses,r.gf,r.ga,r.gd]))):empty("Ainda não há equipes em partidas desta edição e modalidade.")}<p class="muted">Desempate: pontos, vitórias, saldo e gols pró. Equipes com os mesmos critérios compartilham a posição.</p>${admin&&role==="admin"&&rows.length?`<button type="button" data-standing-excel="${esc(choice.key)}">Exportar classificação em Excel</button>`:""}${disputes}`;
}
function standingOutput(choices = standingChampionships()){
  if (!choices.some(choice => choice.key === standingChampionship)) standingChampionship = "";
  const visible = standingChampionship ? choices.filter(choice => choice.key === standingChampionship) : choices;
  return visible.map(choice => `<section class="card"><h3>${esc(choice.title)}</h3>${standingGroup(choice)}</section>`).join("")
    || empty("Nenhuma disputa disponível.");
}
function standingsPanel(){
  const choices=standingChampionships();
  if(!admin&&!choices.length)return "";
  const output=standingOutput(choices);
  return `<section class="card"><h2>Disputas e classificação</h2><p>Consulte jogos e resultados por edição e modalidade. Em campeonatos de futebol e futsal, a tabela usa 3 pontos por vitória e 1 por empate.</p><label>Edição e modalidade<select id="standingChampionship" ${!choices.length?"disabled":""}><option value="" ${standingChampionship?"":"selected"}>Todas as modalidades e edições</option>${choices.map(({key,title})=>`<option value="${esc(key)}" ${key===standingChampionship?"selected":""}>${esc(title)}</option>`).join("")||'<option>Nenhuma disputa disponível</option>'}</select></label><p class="muted">Equipes com partidas vinculadas à edição e à modalidade aparecem na tabela. Somente partidas encerradas ou homologadas somam resultados.</p><div id="standingOutput">${output}</div></section>`;
}
document.addEventListener("change",e=>{if(e.target.id!=="standingChampionship")return;standingChampionship=e.target.value;$("#standingOutput").innerHTML=standingOutput();});
document.addEventListener("click",e=>{
  const button = e.target.closest("[data-standing-excel]");
  if(!button)return;
  try{
    if(role!=="admin")throw Error("Exportação exclusiva do administrador.");sheetReady();
    const {rows,counted,choice}=standingFor(standingChampionships().find(row=>row.key===button.dataset.standingExcel));const title=choice?.title||"Classificação";
    if (!choice?.id || !rankedSports.includes(choice.sport)) throw Error("Selecione um campeonato de futebol ou futsal para exportar a classificação.");
    const data=rows.map(r=>({Posição:r.position,Equipe:name(r.id),Sigla:team(r.id).short||"",Categoria:team(r.id).category||"",Pontos:r.points,Jogos:r.played,Vitórias:r.wins,Empates:r.draws,Derrotas:r.losses,"Gols pró":r.gf,"Gols contra":r.ga,Saldo:r.gd,"Empate técnico":r.tied?"Sim":"Não"}));
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data),"Classificação");
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([["Campeonato",title],["Partidas computadas",counted],["Pontuação","Vitória 3; empate 1; derrota 0"],["Situações","Encerrada e Homologada"],["Desempate","Pontos, vitórias, saldo e gols pró. Igualdade mantém empate técnico."],["Gerado em",new Date().toLocaleString("pt-BR")]]),"Critérios");
    XLSX.writeFile(wb,"classificacao-"+(choice?.sport || "futebol").toLowerCase()+".xlsx");
  }catch(error){toast(error.message,true);}
});

// 17 — Limpeza de partidas de teste: prévia, cópia e confirmação explícita.
let cleanupPlan=null,cleanupBusy=false,cleanupCopied=false;
function cleanupPanel(){
 const eligible=state.matches.filter(m=>!m.championshipId&&!["Ao vivo","Pausada","Suspensa"].includes(m.status)&&!m.clock?.running);
 const p=cleanupPlan,m=p?.before;
 return `<section class="card"><h2>Lixeira e retenção de partidas</h2><p><strong>Partidas vinculadas a campeonatos são preservadas na limpeza de testes.</strong> Partidas avulsas elegíveis podem ser movidas para a lixeira e recuperadas por 30 dias. O placar público é removido durante esse período. A purga definitiva após o prazo apaga a partida e os detalhes da súmula/auditoria, mantendo somente um registro resumido da remoção.</p><p><strong>Partidas ao vivo, pausadas, suspensas ou com relógio rodando não podem ser removidas.</strong> Antes de mover, baixe e confira uma cópia local.</p><label>Partida para conferir<select id="cleanupMatch">${eligible.map(m=>`<option value="${esc(m.id)}" ${p?.matchId===m.id?"selected":""}>${esc(name(m.home)+" × "+name(m.away)+" • "+m.sport+" • "+format(m.date)+" • "+m.status)}</option>`).join("")||'<option value="">Nenhuma partida disponível</option>'}</select></label><button type="button" data-cleanup-preview ${cleanupBusy||!eligible.length?"disabled":""}>Conferir partida antes de mover</button>${m?`<div class="public-notice"><h3>Prévia da lixeira</h3><p>${esc(name(m.home))} × ${esc(name(m.away))}<br>${esc(m.sport)} • ${esc(format(m.date))} • ${esc(m.status)}<br>${esc(m.competition||"Sem campeonato")}<br>Placar: ${esc(D.score(m).join(" × "))}<br>ID: ${esc(m.id)}</p><p>O jogo poderá ser recuperado por 30 dias. Depois desse prazo, a purga definitiva exige uma ação separada e não pode ser desfeita.</p><button type="button" data-cleanup-copy ${cleanupBusy?"disabled":""}>Baixar cópia desta partida</button><form id="cleanupConfirm"><label>Motivo para mover à lixeira<textarea name="cleanupReason" minlength="5" maxlength="500" required></textarea></label><label>Digite LIXEIRA para confirmar<input name="cleanupWord" autocomplete="off" required></label><label class="confirmation-check"><input type="checkbox" name="cleanupSaved" required><span>Baixei e conferi a cópia desta partida.</span></label><button type="submit" ${cleanupBusy||!cleanupCopied?"disabled":""}>Mover para a lixeira por 30 dias</button></form><button type="button" data-cleanup-cancel ${cleanupBusy?"disabled":""}>Cancelar prévia</button></div>`:""}<hr>${removedHistoryPanel()}<hr><button type="button" data-cleanup-history>Baixar histórico resumido (JSON)</button><p class="muted">A lixeira preserva uma cópia até o vencimento. A purga libera armazenamento, mas remove os detalhes completos da auditoria daquela partida.</p></section>`;
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-cleanup-preview],[data-cleanup-copy],[data-cleanup-cancel],[data-cleanup-history]");
 if(!b||cleanupBusy)return;
 try{
  if(role!=="admin")throw Error("Limpeza exclusiva do administrador principal.");
  if(b.hasAttribute("data-cleanup-cancel")){cleanupPlan=null;cleanupCopied=false;render();return;}
  if(b.hasAttribute("data-cleanup-copy")){
   if(!cleanupPlan)throw Error("Gere uma prévia primeiro.");
   download("arena-copia-partida-"+cleanupPlan.matchId+".json",JSON.stringify(cleanupPlan.backup,null,2));
   cleanupCopied=true;render();toast("Confira o arquivo baixado antes de confirmar a exclusão.");return;
  }
  if(b.hasAttribute("data-cleanup-history")){
   const logs=C.demo?(state.cleanupAudit||[]):await cloud.cleanupHistory();
   download("arena-historico-exclusoes.json",JSON.stringify(logs,null,2));return;
  }
  const id=$("#cleanupMatch").value;if(!id)throw Error("Escolha uma partida.");
  cleanupBusy=true;cleanupPlan=null;cleanupCopied=false;
  if(C.demo){
   const m=state.matches.find(m=>m.id===id);if(!m)throw Error("Partida indisponível.");
   if(["Ao vivo","Pausada","Suspensa"].includes(m.status)||m.clock?.running)throw Error("Encerre ou cancele antes de limpar.");
   const before=JSON.parse(JSON.stringify(m));cleanupPlan={matchId:id,before,createdAt:Date.now(),backup:{format:"arena-demonstracao-partida-v1",match:before}};
  }else cleanupPlan=await cloud.previewCleanup(id);
 }catch(error){toast(error.message,true);}finally{cleanupBusy=false;render();}
});
document.addEventListener("submit",async e=>{
 if(e.target.id!=="cleanupConfirm")return;e.preventDefault();if(cleanupBusy)return;
 try{
  if(role!=="admin"||!cleanupPlan||!cleanupCopied)throw Error("Gere uma prévia e confira a cópia antes de excluir.");
  const f=e.target,reason=f.elements.cleanupReason.value.trim(),word=f.elements.cleanupWord.value;
  if(!f.elements.cleanupSaved.checked||word!=="LIXEIRA"||reason.length<5||reason.length>500)throw Error("Confira a cópia, preencha o motivo e digite LIXEIRA exatamente.");
  cleanupBusy=true;const plan=cleanupPlan;
  if(C.demo){
   const m=state.matches.find(m=>m.id===plan.matchId);
   if(!m||JSON.stringify(m)!==JSON.stringify(plan.before)||Date.now()-plan.createdAt>600000)throw Error("A partida mudou ou a prévia expirou. Gere uma nova prévia.");
  state.cleanupAudit=state.cleanupAudit||[];state.cleanupAudit.push({target:m.id,entity:"matches",reason,before:m,after:null,at:new Date().toISOString(),actor:"demonstração",state:"lixeira",expiresAt:new Date(Date.now()+30*24*60*60*1000),home:m.home,away:m.away,sport:m.sport,competition:m.competition||"",status:m.status,score:m.score});
   state.matches=state.matches.filter(x=>x.id!==m.id);
   if(trainingMode)trainingStore(state);else localStorage.setItem(key,JSON.stringify(state));
   render();
  }else await cloud.deleteTestMatch(plan,reason,word);
  removedRequest++;removedHistory=[];removedLoaded=false;removedLoading=false;removedError="";
  cleanupPlan=null;cleanupCopied=false;selected="";toast("Partida movida para a lixeira. Recuperação disponível por 30 dias.");
 }catch(error){toast(error.message,true);}finally{cleanupBusy=false;render();}
});

// 18 — Mostrar/ocultar senha. Só muda a exibição do campo nesta tela.
function passwordEye(visible) {
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${visible?'<path d="m3 3 18 18"/>':""}</svg>`;
}
document.addEventListener("click", e => {
  const button=e.target.closest("[data-toggle-password]");
  if(!button||button.disabled)return;
  const input=document.getElementById(button.getAttribute("aria-controls"));
  if(!input?.hasAttribute("data-private-password"))return;
  const visible=input.type==="password";
  input.type=visible?"text":"password";
  button.setAttribute("aria-pressed",String(visible));
  const label=document.querySelector(`label[for="${input.id}"]`)?.textContent||"senha";
  button.setAttribute("aria-label",(visible?"Ocultar ":"Mostrar ")+label.toLowerCase());
  button.innerHTML=passwordEye(visible)+`<span>${visible?"Ocultar":"Mostrar"}</span>`;
});

// 19 — Histórico de exclusões na tela. Consulta somente; não restaura ou exclui registros.
let removedHistory=[],removedLoaded=false,removedLoading=false,removedQuery="",removedSport="",removedContext="",removedRequest=0,removedError="";
function removedContextKey(){return (C.demo?key:(user?.uid||"anônimo"))+":"+role;}
function resetRemovedContext(){
 const next=removedContextKey();if(next===removedContext)return;
 removedContext=next;removedRequest++;removedHistory=[];removedLoaded=false;removedLoading=false;removedQuery="";removedSport="";removedError="";
}
function removedTime(value){
 if(value?.toMillis)return value.toMillis();
 if(value&&typeof value==="object"&&Number.isFinite(value.seconds??value._seconds))return (value.seconds??value._seconds)*1000;
 const n=Date.parse(value);return Number.isFinite(n)?n:0;
}
function removedDate(value){const n=removedTime(value);return n?new Date(n).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}):"Data não informada";}
function removedTeam(id){return state.teams.find(t=>t.id===id)?.name||id||"Equipe não informada";}
function removedRows(){
 const logs=C.demo?(state.cleanupAudit||[]):removedHistory;
 const q=searchText(removedQuery);
 return logs.filter(r=>{
  const m=r.before||r;
  return (!removedSport||m.sport===removedSport)&&(!q||matchesSearch(q,[matchSearchFields(m),removedTeam(m.home),removedTeam(m.away),r.reason,r.target,r.actor,removedDate(r.at)]));
 }).slice().sort((a,b)=>removedTime(b.at)-removedTime(a.at));
}
function removedResults(){
 if(role!=="admin")return "";
 if(removedLoading)return '<p role="status">Consultando histórico…</p>';
 if(removedError)return `<p role="alert">${esc(removedError)} Use Atualizar histórico para tentar novamente.</p>`;
 if(!removedLoaded)return '<p class="muted">Clique em Ver partidas excluídas para consultar o histórico privado.</p>';
 const rows=removedRows(),now=Date.now();
 return `<p role="status">${rows.length} registro(s) nesta visualização. Jogos na lixeira podem ser recuperados por 30 dias. ${C.demo?"Dados locais da demonstração.":"Dados da última consulta; use Atualizar lixeira para buscar alterações."}</p>${rows.length?`<div class="trash-list">${rows.map(r=>{
  const m=r.before||r,score=Array.isArray(m.score)?m.score.join(" × "):"—",expires=removedTime(r.expiresAt),legacy=!r.state,state=r.state||(r.before?"antiga":"purgado");
  const labels={lixeira:"Na lixeira",restaurada:"Recuperada",purgando:"Purga pendente",purgado:"Purgada definitivamente",antiga:"Registro antigo"};
  const canRestore=state==="lixeira"&&expires>now&&!!r.before;
  const canPurge=(state==="lixeira"&&!!r.before&&!r.before.championshipId&&expires>0&&expires<=now)||state==="purgando";
  const actions=`${canRestore?`<button type="button" data-trash-restore="${esc(r.target)}">Recuperar</button>`:""}${canPurge?`<button type="button" class="danger-button" data-trash-purge="${esc(r.target)}">${state==="purgando"?"Retomar purga":"Purgar definitivamente"}</button>`:""}`;
  const expiry=state==="lixeira"?(expires>now?`Recuperável até ${esc(removedDate(r.expiresAt))}`:(r.before?.championshipId?"Prazo vencido; histórico da partida preservado":"Prazo vencido; aguardando purga manual")):state==="purgando"?"Purga iniciada; pode ser retomada":"";
  return `<article class="trash-record"><div class="trash-record-heading"><div><strong>${esc(removedTeam(m.home))} × ${esc(removedTeam(m.away))}</strong><small>${esc(m.sport||"—")} • ${esc(m.competition||"Sem campeonato")} • ${esc(score)}</small></div><span class="trash-state trash-state-${esc(state)}">${esc(labels[state]||state)}</span></div><p>Removida em ${esc(removedDate(r.at))}${expiry?` • ${expiry}`:""}</p><p>Motivo: ${esc(r.reason||"Não informado")}${r.purgeReason?`<br>Motivo da purga: ${esc(r.purgeReason)}`:""}</p>${legacy?'<small>Exclusão anterior à lixeira recuperável; este registro não tem prazo de restauração.</small>':""}<div class="trash-record-actions">${actions||"<small>Sem ações disponíveis.</small>"}</div><small>Responsável: ${esc(r.actor==="demonstração"?"Demonstração":r.actor===user?.uid?"Administrador principal":r.actor||"Não informado")}</small></article>`;
 }).join("")}</div>`:empty(removedQuery||removedSport?"Nenhuma exclusão corresponde aos filtros.":"Nenhuma partida na lixeira.")}`;
}
function removedHistoryPanel(){
 resetRemovedContext();
 return `<section aria-labelledby="removedHistoryHeading"><h3 id="removedHistoryHeading">Lixeira e histórico de remoções</h3><p>Consulta exclusiva do administrador principal. Recupere jogos dentro de 30 dias. Depois do prazo, purgue manualmente para liberar o snapshot e os detalhes da auditoria; fica apenas o registro resumido da remoção.</p><button type="button" data-removed-load ${removedLoading?"disabled":""}>${removedLoaded||removedError?"Atualizar lixeira":"Ver lixeira"}</button><div class="formgrid"><label>Buscar no histórico<input type="search" data-removed-query value="${esc(removedQuery)}" placeholder="Equipe, campeonato, motivo, data ou identificador"></label><label>Modalidade no histórico<select data-removed-sport><option value="">Todas as modalidades</option>${["Futebol","Futsal","Basquete","Vôlei","Vôlei de praia","Handebol"].map(s=>`<option value="${esc(s)}" ${s===removedSport?"selected":""}>${esc(s)}</option>`).join("")}</select></label></div><div id="removedResults">${removedResults()}</div></section>`;
}
let trashActionBusy=false;
document.addEventListener("click",async e=>{
 const restore=e.target.closest("[data-trash-restore]"),purge=e.target.closest("[data-trash-purge]");
 if((!restore&&!purge)||trashActionBusy)return;
 if(role!=="admin")return;
 const button=restore||purge,id=button.dataset.trashRestore||button.dataset.trashPurge;
 try{
  const item=removedRows().find(row=>row.target===id);
  if(!item)throw Error("Registro não encontrado. Atualize a lixeira.");
  if(restore){
   if(!confirm("Recuperar esta partida? Ela voltará aos painéis com o placar e a súmula preservados."))return;
   const reason=prompt("Justificativa para recuperar a partida (5 a 500 caracteres):");if(reason===null)return;
   if(C.demo){
    if(item.state!=="lixeira"||removedTime(item.expiresAt)<=Date.now()||!item.before)throw Error("Prazo de recuperação encerrado ou partida indisponível.");
    const restored={...item.before,_revision:(item.before._revision||0)+1,_updatedBy:"demonstração"};
    state.matches.push(restored);item.before=null;item.after=null;item.state="restaurada";item.restoredBy="demonstração";item.restoredAt=new Date().toISOString();
    state.demoAudit=state.demoAudit||[];state.demoAudit.push({target:id,entity:"matches",actor:"demonstração",at:new Date().toISOString(),detail:{type:"recuperação",reason},before:null,after:restored});trainingMode?trainingStore(state):localStorage.setItem(key,JSON.stringify(state));
   }else await cloud.restoreDeletedMatch(id,reason);
   toast("Partida recuperada e publicada novamente.");
  }else{
   if(C.demo)throw Error("A purga definitiva não está disponível na demonstração.");
   if(!confirm("Esta ação é irreversível. A partida e os detalhes completos da auditoria serão apagados; ficará apenas o registro resumido da remoção. Continuar?"))return;
   const reason=prompt("Justificativa da purga definitiva (5 a 500 caracteres):",item.purgeReason||"");if(reason===null)return;
   await cloud.purgeDeletedMatch(id,reason);
   toast("Purga concluída. A partida não pode mais ser recuperada.");
  }
  removedLoaded=false;removedHistory=[];removedError="";refresh();
  if(!C.demo){const rows=await cloud.cleanupHistory();removedHistory=rows;removedLoaded=true;refresh();}
 }catch(error){toast(error.message,true);}
 finally{trashActionBusy=false;}
});
document.addEventListener("click",async e=>{
 if(!e.target.closest("[data-removed-load]")||removedLoading||role!=="admin")return;
 resetRemovedContext();const context=removedContextKey(),request=++removedRequest;
 removedLoading=true;removedError="";refresh();
 try{
  const rows=C.demo?(state.cleanupAudit||[]):await cloud.cleanupHistory();
  if(request!==removedRequest||context!==removedContextKey()||role!=="admin")return;
  removedHistory=rows;removedLoaded=true;
 }catch(error){if(request===removedRequest){removedLoaded=false;removedError="Não foi possível consultar o histórico. Confira a conexão e seu acesso de administrador.";}}
 finally{if(request===removedRequest){removedLoading=false;refresh();}}
});
document.addEventListener("input",e=>{if(!e.target.hasAttribute("data-removed-query")||role!=="admin")return;removedQuery=e.target.value;const out=$("#removedResults");if(out)out.innerHTML=removedResults();});
document.addEventListener("change",e=>{if(!e.target.hasAttribute("data-removed-sport")||role!=="admin")return;removedSport=e.target.value;const out=$("#removedResults");if(out)out.innerHTML=removedResults();});

// 20 — Menu da conta e preferências. Apenas navegação; conserva autenticação/permissões.
function accountMenuMarkup(){
 const label=C.demo?"Demonstração local":accountName();
 return `<div class="account-summary"><strong>${esc(label)}</strong><small class="arena-header-role">${esc(accountRole())}</small><small class="arena-header-connection" data-connection-label></small></div><div class="account-dropdown"><button type="button" id="accountMenuToggle" data-account-menu-toggle aria-expanded="false" aria-controls="accountPopover" aria-label="Minha conta"><span class="arena-compact-action-icon">${arenaIcon("account")}</span><span class="arena-compact-action-label">Minha conta</span> <span data-connection-dot class="connection-dot" aria-hidden="true"></span><span aria-hidden="true">▾</span></button><div id="accountPopover" class="account-popover" hidden><div class="account-menu-identity"><strong>${esc(label)}</strong>${!C.demo?`<span>${esc(user?.email||"Sem e-mail informado")}</span>`:""}<small>${esc(accountRole())}</small></div>${connectionAccountPanel()}<nav aria-label="Opções da conta">${C.demo||role?'<button type="button" class="account-feature" data-my-account><strong>Minha conta e segurança</strong><small>Perfil, acesso, senha e vínculo com Google</small></button>':'<button type="button" data-access-refresh>Atualizar situação do acesso</button>'}<button type="button" class="account-feature" data-open-accessibility><strong>Aparência e acessibilidade</strong><small>Tema, tamanho do texto, contraste e movimentos</small></button>${role==="admin"?'<button type="button" data-account-settings>Configurações do sistema</button>':""}<button type="button" data-section="profiles">Trocar perfil / conta</button><button type="button" class="account-feature" data-account-guide><strong>Ajuda e guia de uso</strong><small>Orientações passo a passo para o seu perfil</small></button><a class="button account-feature" href="${esc(new URL("painel.html?demonstracao=1",location.href).href)}" target="_blank" rel="noopener"><strong>Treinamento</strong><small>Pratique em outra aba com dados fictícios</small></a>${C.demo?`<a class="button" href="${esc(new URL("painel.html",location.href).href)}">Sair da demonstração</a>`:'<button type="button" data-account-exit>Sair da conta</button>'}</nav></div></div>`;
}
function closeAccountMenu(focus=false){
 const toggle=$("#accountMenuToggle"),panel=$("#accountPopover");
 if(panel)panel.hidden=true;if(toggle)toggle.setAttribute("aria-expanded","false");
 if(focus)toggle?.focus();
}
function setupAccountTools(){
 const region=document.querySelector(".accessibility-bar"),details=$("#arenaPreferences");
 if(!region||!details)return;
 const dialog=document.createElement("dialog");dialog.id="arenaPreferencesDialog";
 dialog.setAttribute("aria-labelledby","arenaPreferencesTitle");
 dialog.innerHTML='<div class="preferences-dialog-heading"><h2 id="arenaPreferencesTitle" tabindex="-1">Aparência e acessibilidade</h2><button type="button" class="arena-close-x" data-close-accessibility aria-label="Fechar aparência e acessibilidade" title="Fechar aparência e acessibilidade">×</button></div>';
 for(const child of [...details.children])if(child.tagName!=="SUMMARY")dialog.append(child);
 details.remove();region.append(dialog);
 const icon='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><circle cx="12" cy="4" r="2"/><path d="M3 8h18M12 7v7m0 0-5 7m5-7 5 7"/></svg>';
 region.insertAdjacentHTML("afterbegin",`<button type="button" class="preferences-entry" data-open-accessibility>${icon}<span>Preferências de leitura</span></button><button type="button" class="accessibility-float" data-open-accessibility aria-label="Abrir opções de acessibilidade" title="Acessibilidade">${icon}</button>`);
 const headerActions=document.querySelector("header .header-actions"),openPanel=headerActions?.querySelector('a[href="index.html"]');
 if(admin&&headerActions&&openPanel)openPanel.before(region.querySelector(".preferences-entry"));
 let returnFocus=null;
 const openPreferences=source=>{hideContextHelp();closeAccountMenu();returnFocus=source?.closest("#accountPopover")?$("#accountMenuToggle"):source?.closest("#publicTools")?$("#publicTools > summary"):source; if(!dialog.open)dialog.showModal();$("#arenaPreferencesTitle").focus();};
 dialog.addEventListener("close",()=>{hideContextHelp();if(returnFocus?.isConnected)returnFocus.focus();});
 document.addEventListener("click",e=>{
  const toggle=e.target.closest("[data-account-menu-toggle]");
  if(toggle){hideContextHelp();const panel=$("#accountPopover"),open=toggle.getAttribute("aria-expanded")!=="true";panel.hidden=!open;toggle.setAttribute("aria-expanded",String(open));return;}
  const accessibility=e.target.closest("[data-open-accessibility]");
  if(accessibility){openPreferences(accessibility);return;}
  if(e.target.closest("[data-close-accessibility]")){dialog.close();return;}
  if(e.target.closest("[data-account-settings]")){
   if(role!=="admin")return;closeAccountMenu();cloud?.stopHistory();section="settings";selected="";render();$("#view h2")?.scrollIntoView({block:"start"});return;
  }
  if(e.target.closest("[data-account-guide]")){closeAccountMenu();document.querySelector("[data-open-tutorial]")?.click();return;}
  if(!e.target.closest(".account-dropdown"))closeAccountMenu();
  else if(e.target.closest("#accountPopover button,#accountPopover a"))closeAccountMenu();
 });
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#accountPopover")&&!$("#accountPopover").hidden){e.preventDefault();closeAccountMenu(true);}});
 document.addEventListener("focusin",e=>{if(!e.target.closest("#sessionIdentity"))closeAccountMenu();});
}
setupAccountTools();

// Monitor administrativo: nunca envia ações de cadastro ou operação ao Firebase.
function systemDiagnosticHelp(row) {
 const assets=["system-check.js","painel.html","index.html","style.css","domain.js","spark-model.js","spark-store.js","report-pdf.js","vendor/arena-qrcode.js","vendor/jspdf.umd.min.js","vendor/jspdf.plugin.autotable.min.js"];
 const file=row.id?.startsWith("asset-")?row.id.slice(6):(!row.id||row.id==="monitor-load"?"system-check.js":"");
 if(assets.includes(file)){
  const path=".\\"+file.replaceAll("/","\\");
  return `<p>O navegador pode buscar novamente o arquivo, mas não consegue publicar arquivos no GitHub. Se continuar ausente ou incorreto, confira se <strong>${esc(file)}</strong> existe na pasta do projeto. No terminal, inclua e conclua o commit desse arquivo:</p><pre><code>${esc('git add -- '+path+'\ngit commit -m "Publica arquivo do diagnostico" -- '+path)}</code></pre><p>Depois execute SINCRONIZAR-ARENA. Aguarde a publicação e clique em Verificar correção. Se o arquivo não existir, recupere-o do patch correspondente antes de executar esses comandos.</p>`;
 }
 if(row.id?.startsWith("server-"))return '<p>Tentar corrigir repetirá apenas a consulta ao servidor. Confira a conexão e a conta administrativa. Se o Firebase recusar a leitura, revise as regras publicadas; este botão não muda permissões. Uma área vazia permanece pendente até existir um cadastro válido.</p>';
 if(row.id==="branding")return '<p>Confira título e cor em Configurações, salve e volte ao monitor para verificar novamente. O diagnóstico não altera sua identidade visual.</p>';
 if(row.id==="permissions")return '<p>Confira com uma conta de operador e com um visitante, ou use um emulador separado. Esta verificação não tenta assumir outra identidade nem ampliar acessos.</p>';
 if(row.id==="visual")return '<p>Abra um PDF, confira os logos, leia um QR code e teste computador e celular. A aparência e a câmera precisam de conferência manual.</p>';
 if(row.id==="writes")return '<p>A gravação real precisa ser validada com dados fictícios autorizados ou em um emulador. Este monitor usa somente simulações e consultas de leitura.</p>';
 return '<p>Repita as simulações para confirmar a falha. Se persistir, baixe o relatório e envie para revisão. Os testes usam dados temporários; não corrigem automaticamente regras de negócio ou cadastros reais.</p>';
}
function systemDiagnosticActions(row,index) {
 if(!["failed","manual"].includes(row.status))return "";
 const disabled=systemCheckBusy?"disabled":"";
 return `<div class="toolbar">${row.status==="failed"?`<button type="button" data-system-check-retry="${index}" ${disabled}>Tentar corrigir</button><button type="button" data-system-check-retry="${index}" ${disabled}>Verificar correção</button>`:row.id?.startsWith("server-")?`<button type="button" data-system-check-retry="${index}" ${disabled}>Verificar novamente</button>`:""}</div><details><summary>Como corrigir / conferir</summary>${systemDiagnosticHelp(row)}</details>`;
}
function systemDiagnosticResults() {
 const r=systemCheckReport;
 if(!r)return '<p>Pronto para iniciar. Nenhuma verificação executada nesta sessão.</p>';
 const labels={pending:"Aguardando",running:"⏳ Em andamento",passed:"✅ Passou",failed:"❌ Falhou",manual:"⚠️ Conferência pendente"};
 const count=status=>r.rows.filter(row=>row.status===status).length;
 const done=r.rows.filter(row=>!["pending","running"].includes(row.status)).length;
 return `<p role="status">${r.finishedAt?(r.cancelled?"Verificação interrompida":"Verificação concluída"):"Verificação em andamento"} • ${done} de ${r.rows.length}</p><label>Progresso <progress max="${r.rows.length||1}" value="${done}">${done}/${r.rows.length}</progress></label>
 <p><strong>${count("passed")} passaram • ${count("failed")} falharam • ${count("manual")} precisam de conferência</strong></p><p class="muted">${esc(r.mode)}. Os resultados representam somente os testes listados; não certificam o sistema inteiro.</p>
 <div class="tablewrap"><table><thead><tr><th>Grupo / verificação</th><th>Resultado</th><th>Detalhes</th></tr></thead><tbody>${r.rows.map((row,index)=>`<tr><td>${esc(row.group)}<small class="cell-sub">${esc(row.title)}</small></td><td>${esc(labels[row.status]||row.status)}</td><td>${esc(row.detail)}${row.durationMs?`<small class="cell-sub">${row.durationMs} ms</small>`:""}${row.attempts?`<small class="cell-sub">Tentativas: ${row.attempts}</small>`:""}${systemDiagnosticActions(row,index)}</td></tr>`).join("")}</tbody></table></div>`;
}
function systemDiagnosticsView() {
 return `<section class="card"><h2>Verificar sistema</h2><p>Execute simulações locais e consultas pequenas ao servidor. Nenhum cadastro, partida, conta, permissão ou histórico real é criado, alterado ou excluído.</p>
 <p>Os testes locais usam dados fictícios em memória. As consultas verificam a leitura de uma amostra de até um registro por área usando sua conta administrativa. Não testam a gravação no Firebase nem substituem a validação de permissões com outra identidade.</p>
 <div class="toolbar"><button type="button" class="primary" data-system-check-start ${systemCheckBusy?"disabled":""}>${systemCheckBusy?"Verificando…":"Iniciar verificação"}</button><button type="button" data-system-check-stop ${!systemCheckBusy?"disabled":""}>Interromper após consulta atual</button><button type="button" data-system-check-json ${!systemCheckReport||systemCheckBusy?"disabled":""}>Baixar relatório (JSON)</button><button type="button" data-system-check-text ${!systemCheckReport||systemCheckBusy?"disabled":""}>Baixar relatório (texto)</button></div>
 <p class="muted">Tentar corrigir busca arquivos sem usar a cópia em cache ou repete uma consulta. Não publica no GitHub, não altera regras e não apaga dados. Cada falha mostra uma orientação específica.</p>
 <p class="muted">A verificação pode levar até alguns minutos, conforme a conexão. Você pode sair desta aba e voltar ao monitor. Os resultados ficam nesta sessão e não são enviados para outras pessoas.</p></section><section class="card" id="systemDiagnosticMonitor" aria-label="Monitor de verificação">${systemDiagnosticResults()}</section>`;
}
function updateSystemDiagnosticMonitor() {
 if(role!=="admin"||section!=="systemCheck")return;
 const out=$("#systemDiagnosticMonitor");if(out)out.innerHTML=systemDiagnosticResults();
 for(const button of document.querySelectorAll("[data-system-check-start],[data-system-check-stop],[data-system-check-json],[data-system-check-text]"))button.disabled=button.hasAttribute("data-system-check-stop")?!systemCheckBusy:systemCheckBusy||(!button.hasAttribute("data-system-check-start")&&!systemCheckReport);
}
document.addEventListener("click",async event=>{
 const button=event.target.closest("[data-system-check-start],[data-system-check-stop],[data-system-check-json],[data-system-check-text],[data-system-check-retry]");
 if(!button||!admin||role!=="admin")return;
 if(button.hasAttribute("data-system-check-stop")){systemCheckAbort?.abort();return;}
 if(button.hasAttribute("data-system-check-json")||button.hasAttribute("data-system-check-text")){
  if(systemCheckBusy||!systemCheckReport)return;
  if(button.hasAttribute("data-system-check-json"))download("arena-diagnostico.json",JSON.stringify(systemCheckReport,null,2));
  else download("arena-diagnostico.txt",["ARENA — VERIFICAÇÃO DO SISTEMA",systemCheckReport.scope,"Início: "+systemCheckReport.startedAt,"Fim: "+systemCheckReport.finishedAt,...systemCheckReport.rows.map(row=>`[${({passed:"PASSOU",failed:"FALHOU",manual:"CONFERIR"})[row.status]||row.status}] ${row.group} / ${row.title}: ${row.detail}`)].join("\n"),"text/plain;charset=utf-8");
  return;
 }
 if(systemCheckBusy)return;
 const retry=button.hasAttribute("data-system-check-retry"),row=retry?systemCheckReport?.rows[Number(button.dataset.systemCheckRetry)]:null;
 if(retry&&!row)return;
 const onlyIds=row?.id && (row.id.startsWith("asset-")||row.id.startsWith("server-")||row.id==="branding")?[row.id]:null;
 const previous=onlyIds?JSON.parse(JSON.stringify(systemCheckReport)):null;
 const owner=user?.uid,controller=new AbortController();systemCheckAbort=controller;systemCheckBusy=true;systemCheckReport=previous;updateSystemDiagnosticMonitor();
 const valid=()=>role==="admin"&&user?.uid===owner;
 try{
  const moduleURL=new URL("./system-check.js",location.href);
  if(retry)moduleURL.searchParams.set("verificar",String(Date.now()));
  const {runSystemChecks}=await import(moduleURL.href);
  if(!valid()){controller.abort();return;}
  await runSystemChecks({D,M,onlyIds,training:C.demo,settings:{...state.settings},signal:controller.signal,
   readServer:!C.demo&&cloud?kind=>cloud.diagnosticRead(kind):null,
   fetchAsset:async file=>{const url=new URL(file,location.href);if(retry)url.searchParams.set("verificar",String(Date.now()));if(url.origin!==location.origin)throw Error("Arquivo fora do site.");const response=await fetch(url,{cache:"no-store",signal:controller.signal});if(!response.ok)throw Error("Arquivo não carregou: HTTP "+response.status);return response.text();},
   onUpdate:report=>{if(!valid()){controller.abort();return;}
    if(previous){const byId=new Map(report.rows.map(item=>[item.id,item]));systemCheckReport={...previous,finishedAt:report.finishedAt,cancelled:report.cancelled,lastVerifiedAt:new Date().toISOString(),rows:previous.rows.map(old=>byId.has(old.id)?{...byId.get(old.id),attempts:(old.attempts||1)+1}:old)};}
    else systemCheckReport=report;
    updateSystemDiagnosticMonitor();}
  });
 }catch(error){if(valid()){systemCheckReport={version:1,startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),scope:"Diagnóstico não concluído.",mode:"Carregamento do monitor",rows:[{id:"monitor-load",group:"Monitor",title:"Iniciar verificação",status:"failed",detail:"Não foi possível carregar o monitor. Confira se system-check.js foi publicado e recarregue a página.",durationMs:0}]};toast(systemCheckReport.rows[0].detail,true);}}
 finally{if(systemCheckAbort===controller){systemCheckBusy=false;systemCheckAbort=null;if(valid())updateSystemDiagnosticMonitor();}}
});

// 21 — Organização da central. Permissões continuam validadas pelo Firebase.
const workspaceDefinitions=[
 {id:"mural",title:"Comunicação pública",intro:"Previsão, jogos, recados, equipes e fotos",sections:["publicWeather","publicLive","mural","externalSports","publicTeamsArea","participantGallery"]},
 {id:"audience",title:"Audiência",intro:"Visitas ao painel público, contador e favoritas da torcida",sections:["audience","audienceAppearance","audienceFavorites"]},
 {id:"games",title:"Jogos",intro:"Operação, agenda e resultados",sections:["overview","operation","matches","createMatch","standings"]},
 {id:"records",title:"Cadastros",intro:"Equipes, jogadores, comissões técnicas e importação",sections:["teams","players","coachingStaff","imports"]},
 {id:"championships",title:"Campeonatos",intro:"Temporadas e inscrições",sections:["championships","registrationSheets","imageAuthorization"]},
 {id:"reports",title:"Relatórios",intro:"Súmulas, resultados e auditoria",sections:["reportCenter","matchSheets","reports","auditReports","accessHistory"]},
 {id:"documents",title:"Certificados",intro:"Certificados",sections:["certificates"]},
 {id:"sharing",title:"QR codes e links",intro:"Compartilhar o painel e os eventos",sections:["qrCodes"]},
 {id:"credentials",title:"Credenciais",intro:"Identificação da organização e dos eventos",sections:["credentials"]},
 {id:"administration",title:"Acessos",intro:"Permissões e operadores",sections:["users","monitor"]},
 {id:"maintenance",title:"Backups e suporte",intro:"Guias, testes e recuperação",sections:["systemCheck","documentation","testData","cleanup"]}
];
function allowedWorkspaceSections(group){return group.sections.filter(id=>id==="audienceAppearance"?canAdjustBars():id==="mural"?canManageMural():id==="externalSports"?canManageExternal():role==="admin"||["overview","operation","matches","reportCenter","audience","documentation","qrCodes","profiles","preferences"].includes(id)||(canManageRosters()&&["teams","players","coachingStaff","imports"].includes(id))||(canManageChampionships()&&id==="championships")||(canPrepareRegistrationSheets()&&["registrationSheets","imageAuthorization"].includes(id))||(canCreateMatches()&&id==="createMatch"));}
function publicCommunicationView(id) {
 const publicLink = (area, label) => {
  const url = new URL(publicPanelURL());
  url.searchParams.set("area",area);
  return `<a class="button" href="${esc(url.href)}" target="_blank" rel="noopener">${label} ↗</a>`;
 };
 if(id==="publicWeather")return `<section class="card"><h2>Barra de previsão do tempo</h2>
  <p>A previsão aparece no topo do painel público. Abra os ajustes de aparência e animação da barra.</p>
  <div class="toolbar"><button type="button" data-game-bar-settings="weather">Configurar previsão</button>${publicLink("active","Abrir painel público")}</div></section>`;
 if(id==="publicLive")return `<section class="card"><h2>Jogos ao vivo</h2><p>Confira a situação das partidas e abra a cabine para atualizar os jogos.</p>
  <div class="toolbar"><button type="button" data-section="operation">Abrir cabine de operação</button>${publicLink("live","Ver jogos ao vivo no painel público")}</div></section>${liveStatusPanel("admin")}`;
 return `<section class="card"><h2>Equipes no painel público</h2><p>Abra o cadastro para gerenciar as equipes ou confira como elas aparecem para o público.</p>
  <div class="toolbar"><button type="button" data-section="teams">Gerenciar equipes</button>${publicLink("teams","Ver equipes no painel público")}</div></section>`;
}
function publicPanelURL(edition="") {
 const url=new URL("./index.html",location.href);
 if(trainingMode)url.searchParams.set("demonstracao","1");
 if(edition)url.searchParams.set("campeonato",edition);
 return url.href;
}
function qrPrintOptions(title, url) {
 return `<details>
  <summary>Ajustar PDF do QR Code</summary>
  <form data-qr-print-options onsubmit="return false">
   <div class="grid">
    <label>Orientação da folha<select name="orientation"><option value="portrait">Retrato (A4)</option><option value="landscape">Paisagem (A4)</option></select></label>
    <label>Lado do QR Code (mm)<input type="number" name="side" min="30" max="180" value="130" required></label>
    <label>Tamanho do título (pt)<input type="number" name="titleSize" min="10" max="36" value="20" required></label>
    <label>Tamanho das instruções (pt)<input type="number" name="instructionsSize" min="8" max="24" value="13" required></label>
   </div>
   <label>Título<input name="title" maxlength="150" value="${esc(title)}"></label>
   <label>Instruções<textarea name="instructions" maxlength="320" rows="3">Abra a câmera do celular e aponte para o QR Code.
Toque no link que aparecer para acompanhar os jogos.</textarea></label>
   <p class="muted">Deixe o título ou as instruções em branco para ocultá-los. Para manter o tamanho na impressão, use escala de 100%.</p>
   <div class="toolbar">
    <button type="button" data-share-qr="${esc(url)}" data-qr-pdf data-qr-pdf-preview>Prévia do PDF</button>
    ${state.settings.logo ? `<button type="button" data-share-qr="${esc(url)}" data-qr-pdf data-qr-pdf-preview data-qr-logo>Prévia com logo</button>` : ""}
    <button type="reset">Restaurar padrão</button>
   </div>
  </form>
 </details>`;
}
function qrCodesView() {
 const editions=new Map();
 for(const c of state.championships||[])if(!c.testData)editions.set(championshipTitle(c),c.sport||"");
 for(const match of state.matches)if(!match.testData&&!match.publicHidden&&match.competition)editions.set(match.competition,match.sport||"");
 const cards=[["Painel Público do Arena",publicPanelURL(),"Todos os jogos publicados"],...[...editions].sort((a,b)=>a[0].localeCompare(b[0],"pt-BR")).map(([title,sport])=>[title,publicPanelURL(title),sport])];
 return `<section class="card"><h2>Central de QR codes e links</h2><p>Compartilhe o painel público ou a página de um campeonato. Os links não concedem acesso à operação.</p><p class="muted">A prévia usa QR code sem logo. O botão Com logo incorpora o logo principal configurado no Arena.</p></section><div class="grid arena-qr-grid">${cards.map(([title,url,detail])=>`<article class="card"><h3>${esc(title)}</h3><p class="muted">${esc(detail)}</p><div class="arena-qr-preview" data-qr-preview="${esc(url)}"><span>Preparando QR code…</span></div><label>Link público<input readonly value="${esc(url)}" aria-label="Link de ${esc(title)}"></label>${qrPrintOptions(title, url)}<div class="toolbar"><button type="button" data-share-copy="${esc(url)}">Copiar link</button><a class="button" href="${esc(url)}" target="_blank" rel="noopener">Abrir página</a><button type="button" class="primary" data-share-qr="${esc(url)}" data-qr-pdf>Baixar PDF centralizado</button>${state.settings.logo?`<button type="button" data-share-qr="${esc(url)}" data-qr-pdf data-qr-logo>Baixar PDF com logo</button>`:""}<button type="button" data-share-qr="${esc(url)}">Baixar QR code</button>${state.settings.logo?`<button type="button" data-share-qr="${esc(url)}" data-qr-logo>Baixar com logo</button>`:""}</div></article>`).join("")}</div>`;
}
async function renderQRPreviews() {
 const nodes=[...app.querySelectorAll("[data-qr-preview]")];
 try {
  const {qrSvg}=await import("./vendor/arena-qrcode.js");
  for(const node of nodes){if(!node.isConnected)continue;const img=document.createElement("img");img.alt="QR code do link público";img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(qrSvg(node.dataset.qrPreview,""));node.replaceChildren(img);}
 }catch{for(const node of nodes)if(node.isConnected)node.textContent="Prévia indisponível. Confira a pasta vendor e tente baixar novamente.";}
}
function registrationSheetsView() {
 const rows=(state.championships||[]).filter(c=>!c.testData).slice().sort(alphabetical);
 return `<section class="card"><h2>Fichas de inscrição</h2><p>Escolha o campeonato para preparar sua ficha, imprimir ou salvar em PDF.</p>${role==="admin"?'<button type="button" data-section="settings">Configurar identidade da ficha</button>':""}</section><div class="grid">${rows.map(c=>`<article class="card"><h3>${esc(championshipTitle(c))}</h3><p>${esc(c.sport)} • ${esc(c.category||"Sem categoria")}</p><button type="button" class="primary" data-registration-sheet="${esc(c.id)}">Preparar ficha de inscrição</button><button type="button" data-championship-games="${esc(c.id)}">Ver partidas</button>${recordTrashButton("championships", c.id)}</article>`).join("")||empty(role==="admin" ? "Nenhum campeonato cadastrado. Cadastre um campeonato para preparar a ficha." : "Nenhum campeonato carregado para esta conta. O administrador deve autorizar a operação do campeonato em Usuários e permissões. Campeonatos reservados como teste não aparecem aqui.")}</div>`;
}
function permissionHistoryView() {
 const holder=document.createElement("div");holder.innerHTML=usersView();
 return holder.querySelector("#accessAuditReport")?.outerHTML||empty("Nenhum histórico de permissões disponível.");
}
function personalPreferencesView() {
 return `<section class="card"><h2>Configurações pessoais</h2><p>Ajuste a leitura e seus atalhos neste navegador.</p><div class="toolbar"><button type="button" data-open-accessibility>Aparência e acessibilidade</button><button type="button" data-personal-settings>Meus atalhos e favoritos</button><button type="button" data-arena-reminder-settings>Ajustes de lembretes</button><button type="button" data-section="account">Dados da minha conta</button><button type="button" data-section="profiles">Trocar perfil / conta</button></div></section>`;
}
function profilesView() {
 const trainingURL=new URL("./painel.html?demonstracao=1",location.href).href;
 return `<section class="card"><h2>Perfil e conta de acesso</h2><p><strong>${esc(C.demo?"Treinamento isolado":accountName())}</strong><br>${esc(C.demo?(role==="admin"?"Administrador simulado":"Operador simulado"):accountRole())}</p><p>O perfil real é definido pela autorização da conta. Para entrar com outro acesso, use Trocar conta.</p><div class="toolbar"><button type="button" data-section="account">Minha conta</button><a class="button" href="${esc(publicPanelURL())}" target="_blank" rel="noopener">Ver painel público</a>${!C.demo?'<button type="button" data-profile-switch-account>Trocar conta</button>':""}</div></section><section class="card"><h2>Treinamento de perfis</h2><p>Pratique com dados fictícios, sem alterar resultados e permissões reais.</p>${trainingMode?`<div class="toolbar">${[["admin","Administrador"],["operator","Operador"],["operator-rosters","Operador com cadastros"],["operator-matches","Operador que cria jogos"],["operator-championships","Operador de campeonatos"],["operator-games-view","Operador que acompanha jogos"]].map(([id,label])=>`<button type="button" data-profile-training="${id}">${label}</button>`).join("")}</div>`:`<a class="button" href="${esc(trainingURL)}" target="_blank" rel="noopener">Abrir treinamento de perfis</a>`}</section>`;
}
document.addEventListener("click",async event=>{
 const choice=event.target.closest("[data-profile-training]");
 if(choice){
  if(!trainingMode)return;
  const select=document.getElementById("trainingRole"),value=choice.dataset.profileTraining;
  if(!select||![...select.options].some(option=>option.value===value))return;
  select.value=value;select.dispatchEvent(new Event("change",{bubbles:true}));return;
 }
 if(!event.target.closest("[data-profile-switch-account]"))return;
 try {
  if(C.demo||!cloud||!user)throw Error("Use uma conta conectada na central real para trocar o acesso.");
  if(busy||accessBusy)throw Error("Aguarde a operação atual antes de trocar de conta.");
  if(!confirm("Sair da conta atual para entrar com outra conta no Arena?"))return;
  await cloud.auth.signOut(cloud.authentication);
  window.location.replace("painel.html");
 }catch(error){toast(error.message,true);}
});

function frequentWorkspaceShortcuts(allowed) {
 const games = [["live","Ao vivo"],["scheduled","Agendadas"],["finished","Finalizadas"]];
 const registrations = [
  ["createMatch","Nova partida"],["teams","Equipes"],["players","Jogadores"],
  ["championships","Campeonatos e fichas"],["users","Operadores"],
 ];
 return `<nav class="frequent-shortcuts noprint" aria-label="Atalhos frequentes">
  <div class="toolbar">${allowed.has("matches") ? games.map(([group,label]) =>
   `<button type="button" data-games-shortcut="${group}">${label}</button>`).join("") : ""}
  ${registrations.filter(([id]) => allowed.has(id)).map(([id,label]) =>
   `<button type="button" data-section="${id}">${label}</button>`).join("")}
  <a class="button" href="./index.html" target="_blank" rel="noopener">Painel público ↗</a>
  <button type="button" data-share-qr="${esc(new URL("./index.html",location.href).href)}" ${state.settings.logo ? "data-qr-logo" : ""}>Baixar QR code${state.settings.logo ? " com logo" : ""}</button>
  </div></nav>`;
}
function arenaIcon(name) {
 const paths={reminderBell:"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",gear:"M10 3h4l.6 2.8 1.7 1 2.7-.9 2 3.5-2.1 1.9v1.9l2.1 1.9-2 3.5-2.7-.9-1.7 1L14 21h-4l-.6-2.8-1.7-1-2.7.9-2-3.5 2.1-1.9v-1.9L3 8.9l2-3.5 2.7.9 1.7-1Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",shareAction:"M8 12l8-6m-8 6 8 6 M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0",star:"M12 3l2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.3-.9L12 3Z",unpin:"M9 3h6v6l4 4v2H5v-2l4-4V3Zm3 12v6 M3 3l18 18",training:"M8 3h8m-6 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8",pin:"M9 3h6v6l4 4v2H5v-2l4-4V3Zm3 12v6",reports:"M4 3h12l4 4v14H4Z M8 16v-3 M12 16V9 M16 16v-5",championships:"M8 3h8v7a4 4 0 0 1-8 0V3Z M8 5H4v3a4 4 0 0 0 4 4 M16 5h4v3a4 4 0 0 1-4 4 M12 14v7 M8 21h8",sharing:"M15 6l-6 4 M9 14l6 4 M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M21 4a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M21 20a3 3 0 1 1-6 0 3 3 0 0 1 6 0",credentials:"M8 3h8v5H8Z M5 6H3v16h18V6h-2 M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M7 20v-1a5 5 0 0 1 10 0v1",calendar:"M5 5h14v16H5Z M8 2v6 M16 2v6 M5 10h14",live:"M9 8l7 4-7 4Z M5 5a10 10 0 0 0 0 14 M19 5a10 10 0 0 1 0 14",results:"M4 4h16v16H4Z M8 9l2 2 5-5 M8 16h8",add:"M12 4v16 M4 12h16",players:"M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-3a6 6 0 0 1 12 0v3 M19 11v8 M15 15h8",upload:"M12 16V3 M7 8l5-5 5 5 M4 16v5h16v-5",certificate:"M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12 M8 14l-1 8 5-3 5 3-1-8",history:"M4 5v5h5 M4 10a8 8 0 1 1 1 9 M12 7v6l4 2",search:"M21 21l-6-6 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",overview:"M3 10 12 3l9 7v11h-6v-7H9v7H3Z",games:"M4 4h16v16H4z M8 4v16 M16 4v16 M4 10h16 M4 14h16",records:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.87",documents:"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M8 13h8 M8 17h6",administration:"M12 3 3 7v6c0 5 9 9 9 9s9-4 9-9V7Z M8 12l3 3 5-6",account:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 22v-3a8 6 0 0 1 16 0v3",menu:"M4 6h16 M4 12h16 M4 18h16",close:"M6 6l12 12 M18 6 6 18",help:"M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3 M12 18h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",reports:"M4 3h16v18H4z M8 16v-3 M12 16V8 M16 16v-6",championships:"M8 3h8v7a4 4 0 0 1-8 0V3Z M8 5H4v3a4 4 0 0 0 4 4 M16 5h4v3a4 4 0 0 1-4 4 M12 14v7 M8 21h8",sharing:"M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h6v6h-6z",credentials:"M4 4h16v17H4z M9 2h6v5H9z M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M8 18a4 3 0 0 1 8 0",maintenance:"M12 3v3 M12 18v3 M3 12h3 M18 12h3 M6 6l2 2 M16 16l2 2 M6 18l2-2 M16 8l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0",profiles:"M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M2 21v-2a6 5 0 0 1 12 0v2 M16 6h6l-3-3 M22 6l-3 3 M22 16h-6l3 3 M16 16l3-3",collapse:"M14 6l-6 6 6 6",qr:"M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h3v3h3v3h-6z",cup:"M8 3h8v7a4 4 0 0 1-8 0V3Z M8 5H4v3a4 4 0 0 0 4 4 M16 5h4v3a4 4 0 0 1-4 4 M12 14v7 M8 21h8"};
 return `<svg class="arena-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.documents}"/></svg>`;
}
function arenaSectionIcon(id) {
 const names={overview:"overview",matches:"games",createMatch:"add",standings:"championships",teams:"records",players:"players",imports:"upload",championships:"championships",registrationSheets:"documents",matchSheets:"documents",reports:"reports",auditReports:"history",accessHistory:"history",certificates:"certificate",qrCodes:"qr",credentials:"credentials",monitor:"games",users:"records",documentation:"help",testData:"maintenance",cleanup:"maintenance"};
 return arenaIcon(names[id]||"documents");
}
function workspaceNavigation(sections){
 const labels=Object.fromEntries(sections),visible=workspaceDefinitions.filter(g=>allowedWorkspaceSections(g).length);
 const personal=readPersonalTools();
 const seen=new Set(["overview","account","operation"]);
 const brand=$("#systemBrand")?.innerHTML||esc(systemDisplayName());
 const publicHref=trainingMode?"./index.html?demonstracao=1":"./index.html";
 const footerItem=(id,label,icon)=>`<button type="button" data-section="${id}" title="${esc(label)}" aria-label="${esc(label)}" class="${section===id?"is-current":""}" ${section===id?'aria-current="page"':""}>${arenaIcon(icon)}<span>${esc(label)}</span></button>`;
 const groups=visible.map(group=>{
   const ids=allowedWorkspaceSections(group).filter(id=>!seen.has(id)&&!personal.hidden.includes(id));ids.forEach(id=>seen.add(id));if(!ids.length)return "";
   const active=ids.includes(section),open=arenaOpenGroups.has(group.id)?arenaOpenGroups.get(group.id):active;
   return `<details class="arena-side-group" data-layout-group="${group.id}" ${open?"open":""}><summary title="${esc(group.title)}" aria-label="${esc(group.title)}">${arenaIcon(group.id)}<span>${esc(group.title)}</span></summary><nav aria-label="${esc(group.title)}">${ids.map(id=>`<button type="button" data-section="${id}" title="${esc(labels[id]||id)}" class="arena-side-item ${section===id?"is-current":""}" ${personal.disabled.includes(id)?'aria-disabled="true"':""} ${section===id?'aria-current="page"':""}>${arenaSectionIcon(id)}<span>${esc(labels[id]||id)}</span></button>${id==="matches"?`<div class="arena-side-scopes" aria-label="Filtrar jogos"><button type="button" data-games-shortcut="live">${arenaIcon("live")}<span>Ao vivo</span></button><button type="button" data-games-shortcut="scheduled">${arenaIcon("calendar")}<span>Agenda</span></button><button type="button" data-games-shortcut="finished">${arenaIcon("results")}<span>Resultados</span></button></div>`:""}`).join("")}</nav></details>`;
 }).join("");
 return `<aside id="arenaSidebar" class="arena-sidebar noprint ${navigationQuery.trim()?"arena-search-active":""}" aria-label="Navegação da central" tabindex="-1"><div class="arena-sidebar-brand"><a href="./apresentacao.html" class="arena-side-brand-link" aria-label="${esc(systemDisplayName())}" title="${esc(systemDisplayName())}">${brand}</a><button type="button" data-layout-rail aria-label="Recolher barra lateral" title="Recolher barra lateral" aria-expanded="true" aria-controls="arenaSidebar">${arenaIcon("collapse")}</button><button type="button" data-layout-close aria-label="Fechar menu">${arenaIcon("close")}</button></div><div class="arena-side-search"><button type="button" class="arena-side-search-launch" data-side-search-open aria-label="Pesquisar funções" title="Pesquisar funções (Ctrl+K)">${arenaIcon("search")}</button><label for="sideFunctionSearch" class="arena-icon-action">${arenaIcon("search")} Pesquisar no menu</label><div class="arena-side-search-field"><input id="sideFunctionSearch" type="search" value="${esc(navigationQuery)}" placeholder="Buscar função…" autocomplete="off" aria-controls="arenaSideSearchResults" aria-keyshortcuts="Control+k Meta+k"><button type="button" data-clear-navigation-search data-side-clear aria-label="Limpar pesquisa do menu" title="Limpar pesquisa">${arenaIcon("close")}</button></div></div><div class="arena-sidebar-nav"><div id="arenaSideSearchResults" aria-live="polite">${navigationSearchResults()}</div><p class="arena-side-caption">ESPAÇO DE TRABALHO</p><button type="button" title="Início" aria-label="Início" class="arena-side-home ${section==="overview"?"is-current":""}" data-section="overview" ${section==="overview"?'aria-current="page"':""}>${arenaIcon("overview")}<span>Início</span></button>${personal.hidden.includes("operation")?"":`<button type="button" class="arena-side-item ${section==="operation"?"is-current":""}" data-section="operation" title="Cabine de Operação" ${section==="operation"?'aria-current="page"':""} ${personal.disabled.includes("operation")?'aria-disabled="true"':""}>${arenaIcon("live")}<span>Cabine de Operação</span></button>`}${groups}</div><div class="arena-sidebar-footer">${footerItem("account","Minha conta","account")}${footerItem(role==="admin"?"settings":"preferences","Configurações","maintenance")}${footerItem("profiles","Trocar perfil / conta","profiles")}<button type="button" data-account-guide title="Demonstração e ajuda" aria-label="Demonstração e ajuda">${arenaIcon("help")}<span>Demonstração e ajuda</span></button><a class="button" href="${esc(publicHref)}" target="_blank" rel="noopener" title="Abrir painel público" aria-label="Abrir painel público">${arenaIcon("games")}<span>Abrir painel público</span></a><small>${esc(C.demo?"Treinamento isolado":accountName())}<br>${esc(accountRole())}</small></div></aside><div class="arena-drawer-backdrop noprint" data-layout-close ${arenaDrawerOpen?"":"hidden"}></div><button type="button" class="arena-sidebar-resize noprint" aria-label="Ajustar largura da barra lateral" title="Arraste ou use as setas esquerda e direita">↔</button>`;
}
function workspaceTools(){
 return `<section class="navigation-finder arena-function-search noprint" data-custom-area="search" aria-label="Encontrar função"><label for="functionSearch" class="arena-icon-action">${arenaIcon("search")} Encontrar uma função</label><div class="navigation-search-row"><input id="functionSearch" type="search" placeholder="Ex.: relógio, jogador, súmula ou permissões" value="${esc(navigationQuery)}" autocomplete="off" aria-controls="navigationSearchResults"><button type="button" data-clear-navigation-search>Limpar busca</button>${gameBarSettingsButton("search")}</div><div id="navigationSearchResults" aria-live="polite">${navigationSearchResults()}</div></section><section class="card arena-ui-customization noprint" data-custom-area="navigation" aria-label="Atalhos e personalização"><div class="arena-toolbar"><span class="arena-current-profile">${esc(panelDisplayName())}</span><button type="button" data-account-guide>${arenaIcon("help")} Guia das funções</button>${gameBarSettingsButton("navigation")}</div>${personalTopShortcuts()}${section==="overview"?overviewPersonalization():""}</section>`;
}
function openSideFunctionSearch() {
 arenaRailCollapsed=false;
 if(window.matchMedia("(max-width: 767px)").matches)arenaDrawerOpen=true;
 applyArenaDrawer();
 requestAnimationFrame(()=>$("#sideFunctionSearch")?.focus({preventScroll:true}));
}
function syncArenaRail() {
 document.body.classList.toggle("arena-rail-collapsed",arenaRailCollapsed);
 if(arenaRailCollapsed && window.matchMedia("(min-width: 768px)").matches)for(const group of document.querySelectorAll(".arena-side-group[open]")){group.open=false;arenaOpenGroups.set(group.dataset.layoutGroup,false);}
 for(const button of document.querySelectorAll("[data-layout-rail]")){const label=arenaRailCollapsed?"Expandir barra lateral":"Recolher barra lateral";button.setAttribute("aria-label",label);button.title=label;button.setAttribute("aria-expanded",String(!arenaRailCollapsed));}
}
function toggleArenaRail() {
 arenaRailCollapsed=!arenaRailCollapsed;
 try{localStorage.setItem("arena-barra-fechada-pela-seta-v1",arenaRailCollapsed?"1":"0");}catch{}
 syncArenaRail();
}
function syncArenaLayout() {
 document.body.classList.add("arena-layout-v2");
 const ready=admin && (C.demo || (user && role));
 document.body.classList.toggle("arena-central-ready",Boolean(ready));
 const inOperation=Boolean(ready&&(section==="operation"||(isOperationSection()&&selected)));
 if(inOperation && !document.body.classList.contains("arena-operation-page") &&
    matchMedia("(max-width: 767px)").matches && $("#arenaWeather")) $("#arenaWeather").open=false;
 document.body.classList.toggle("arena-operation-page",inOperation);
 let toggle=$("#arenaMenuToggle");
 if(admin&&!toggle){toggle=document.createElement("button");toggle.id="arenaMenuToggle";toggle.type="button";toggle.dataset.layoutMenu="";toggle.className="arena-menu-toggle noprint";toggle.setAttribute("aria-controls","arenaSidebar");document.querySelector("header")?.prepend(toggle);}
 if(toggle){toggle.hidden=!ready;toggle.setAttribute("aria-label","Abrir menu da central");toggle.setAttribute("aria-expanded",String(arenaDrawerOpen));toggle.innerHTML=arenaIcon("menu")+"<span>Menu</span>";}
 if(!ready){arenaDrawerOpen=false;releaseArenaInert();}
}
function releaseArenaInert(){for(const [el,value] of arenaInertNodes)el.inert=value;arenaInertNodes=[];document.body.classList.remove("arena-drawer-open");}
function applyArenaDrawer() {
 releaseArenaInert();
 syncArenaRail();
 const side=$("#arenaSidebar"),mobile=window.matchMedia("(max-width: 767px)").matches;
 if(!side)return;
 const open=arenaDrawerOpen&&mobile;document.body.classList.toggle("arena-drawer-open",open);
 side.setAttribute("role",open?"dialog":"complementary");if(open)side.setAttribute("aria-modal","true");else side.removeAttribute("aria-modal");
 $("#arenaMenuToggle")?.setAttribute("aria-expanded",String(open));
 const shade=document.querySelector(".arena-drawer-backdrop");if(shade)shade.hidden=!open;
 if(open){for(const el of [...app.children,...[...document.body.children].filter(el=>!el.contains(app)&&!["SCRIPT","STYLE"].includes(el.tagName))]){
   if(el===side||el.classList.contains("arena-drawer-backdrop"))continue;
   arenaInertNodes.push([el,el.inert]);el.inert=true;
  }
  if(!side.contains(document.activeElement))requestAnimationFrame(()=>{if(arenaDrawerOpen)side.querySelector("[data-layout-close]")?.focus({preventScroll:true});});
 }
}
document.addEventListener("click",event=>{
 if(event.target.closest("[data-side-search-open]")){openSideFunctionSearch();return;}
 const rail=event.target.closest("[data-layout-rail]");
 if(rail){toggleArenaRail();return;}
 const groupSummary=event.target.closest(".arena-side-group > summary");
 if(groupSummary && arenaRailCollapsed && window.matchMedia("(min-width: 768px)").matches){event.preventDefault();arenaRailCollapsed=false;syncArenaRail();groupSummary.parentElement.open=true;}
 const button=event.target.closest("[data-layout-menu],[data-layout-close]");
 if(button){arenaDrawerOpen=button.hasAttribute("data-layout-menu")?!arenaDrawerOpen:false;applyArenaDrawer();if(!arenaDrawerOpen)$("#arenaMenuToggle")?.focus({preventScroll:true});return;}
 const action=event.target.closest("[data-section],[data-games-shortcut],[data-account-guide],[data-workspace]");
 if(action){const id=action.dataset.section;const group=id&&workspaceDefinitions.find(g=>g.sections.includes(id));if(id||action.dataset.gamesShortcut){for(const g of workspaceDefinitions)arenaOpenGroups.set(g.id,id!=="overview"&&g.id===(group?.id||(action.dataset.gamesShortcut?"games":"")));}arenaDrawerOpen=false;applyArenaDrawer();}
},true);
document.addEventListener("toggle",event=>{
 const group=event.target;if(!group.matches?.("[data-layout-group]")||!group.isConnected)return;
 arenaOpenGroups.set(group.dataset.layoutGroup,group.open);
 if(group.open)for(const other of document.querySelectorAll(".arena-side-group[open]")){if(other!==group){other.open=false;arenaOpenGroups.set(other.dataset.layoutGroup,false);}}
},true);
document.addEventListener("keydown",event=>{
 if(!arenaDrawerOpen)return;
 if(event.key==="Escape"){event.preventDefault();arenaDrawerOpen=false;applyArenaDrawer();$("#arenaMenuToggle")?.focus({preventScroll:true});}
 if(event.key==="Tab"){
  const side=$("#arenaSidebar"),items=[...(side?.querySelectorAll("button,a[href],summary")||[])].filter(el=>!el.disabled && el.getClientRects().length);
  if(!items.length)return;const first=items[0],last=items.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 }
},true);
window.addEventListener("resize",()=>{if(window.matchMedia("(min-width: 768px)").matches)arenaDrawerOpen=false;applyArenaDrawer();},{passive:true});
function documentationView(){
 const central=new URL("painel.html",location.href);central.search="";
 const pub=new URL("index.html",location.href);pub.search="";
 return `<section class="card"><span class="tag">GUIAS E DOCUMENTOS</span><h2>Backups e suporte</h2><p>As funções de documentos estão separadas por finalidade. Escolha abaixo para abrir a visualização e as opções próprias de cada tipo. Os arquivos são preparados na hora; a emissão de certificados não fica arquivada no sistema.</p><div class="documentation-grid">${role==="admin"?`<article><h3>Cópia dos dados carregados</h3><p>Baixa um JSON para consulta. A recuperação de partidas é feita na lixeira do Arena.</p><button type="button" data-backup>Baixar cópia JSON</button></article><article><h3>Recuperação de partidas</h3><p>Consulte a lixeira e recupere partidas elegíveis durante o prazo de retenção.</p><button type="button" data-section="cleanup">Abrir lixeira de partidas</button></article>`:""}<article><h3>Treinamento</h3><p>Pratique com partidas fictícias em uma aba separada.</p><a class="button" href="painel.html?demonstracao=1" target="_blank" rel="noopener">Abrir treinamento</a></article>${role==="admin"?'<article><h3>Súmulas</h3><p>Visualize partidas, imprima ou salve em PDF e baixe os dados em JSON.</p><button type="button" data-section="matchSheets">Abrir súmulas</button></article><article><h3>Relatórios esportivos</h3><p>Resultados das partidas com saída em PDF, Excel ou JSON.</p><button type="button" data-section="reports">Abrir relatórios</button></article><article><h3>Relatório geral de alterações</h3><p>Consulte o histórico administrativo e exporte em PDF, Excel ou JSON.</p><button type="button" data-section="auditReports">Abrir relatório geral</button></article><article><h3>Certificados</h3><p>Preencha os dados e visualize, imprima ou salve como PDF. Baixe os dados do certificado em JSON.</p><button type="button" data-section="certificates">Abrir certificados</button></article><article><h3>Limpeza de testes</h3><p>Remova somente a partida conferida, após baixar a cópia. Histórico e contas são preservados. Não é uma lixeira e não há restauração automática.</p><button type="button" data-section="cleanup">Abrir limpeza de testes</button></article><article><h3>Compartilhar ou entregar o sistema</h3><p>Para colaboração, aprove contas e atribua partidas. Para outra organização independente, use uma cópia do código com GitHub e Firebase próprios. Transferir esta instalação exige revisar a propriedade e o UID principal no código e nas regras; transferir só o repositório não troca esse administrador.</p></article>':""}<article><h3>Operar uma partida</h3><ol><li>Em Jogos → Acompanhar jogos, abra uma partida atribuída à sua conta.</li><li>Inicie o jogo, confira as equipes e registre os lances.</li><li>Use pausas e avisos para informar interrupções. Ao terminar, encerre a partida.</li></ol><button type="button" data-section="matches">Acompanhar jogos</button></article><article><h3>Usar em outro computador</h3><p>Abra o link da central em um navegador com internet. Entre com sua conta Google vinculada ou e-mail e senha. Não é necessário instalar VS Code ou GitHub para operar os jogos.</p><p><a href="${esc(central.href)}" target="_blank" rel="noopener">Abrir central</a> · <a href="${esc(pub.href)}" target="_blank" rel="noopener">Abrir painel público</a></p></article><article><h3>Conta e leitura</h3><p>No menu Minha conta, confira o perfil, os métodos de entrada e a redefinição de senha. Aparência e acessibilidade muda tema, texto e contraste apenas neste navegador.</p><button type="button" data-open-accessibility>Abrir acessibilidade</button></article></div></section>`;
}
function operatorMonitor(){
 if(role!=="admin")return "";
 const people=(state.users||[]).filter(u=>!u.deleted && u.id!==(cloud?.mainUID||user?.uid) && !cloud?.isAdministratorUID?.(u.id));
 const operators=people.filter(u=>u.role==="operator"&&u.enabled!==false),pending=people.filter(u=>u.role==="pending");
 const assigned=new Set(state.matches.filter(m=>operators.some(u=>((u.permissions||[]).includes("operateAllGames")&&!m.testData)||(u.matches||[]).includes(m.id)||(m.championshipId&&(u.operatedChampionships||[]).includes(m.championshipId)))).map(m=>m.id));
 const operational=state.matches.filter(m=>!["Encerrada","Homologada","Cancelada"].includes(m.status));
 const unassigned=operational.filter(m=>!assigned.has(m.id));
 return `<section class="card"><span class="tag">ADMINISTRAÇÃO</span><h2>Operadores e distribuição de partidas</h2><p>Acompanhe as aprovações e quem tem autorização em cada jogo. “Aprovado” indica permissão de acesso; não indica que a pessoa esteja conectada neste momento.</p><div class="admin-metrics"><button type="button" class="card overview-shortcut" data-section="users"><strong>${operators.length}</strong><span>Operadores aprovados</span></button><button type="button" class="card overview-shortcut" data-review-account-requests><strong>${pending.length}</strong><span>Solicitações pendentes</span></button><button type="button" class="card overview-shortcut" data-unassigned-games><strong>${unassigned.length}</strong><span>Partidas em aberto sem operador</span></button></div><button type="button" data-section="users">Gerenciar acessos e atribuições</button>${table(["Pessoa","E-mail","Situação do acesso","Partidas existentes atribuídas"],people.map(u=>tr([u.name||"Operador",u.email||"Não informado",u.role==="pending"?"Aguardando aprovação":u.role==="operator"?(u.enabled===false?"Bloqueado":"Aprovado"):"Revisar perfil",state.matches.filter(m=>(u.matches||[]).includes(m.id)||(m.championshipId&&(u.operatedChampionships||[]).includes(m.championshipId))).map(m=>`${name(m.home)} × ${name(m.away)} (${m.status})`).join("; ")||"Nenhuma"]))) }${people.length?"":empty(C.demo?"A demonstração não contém contas reais de operadores.":"Nenhum operador cadastrado.")}<h3>Relatórios e documentos</h3><p class="muted">A visualização de operadores continua atualizando em tempo real. Para gerar documentos administrativos, escolha o relatório desejado:</p><div class="toolbar"><button type="button" data-section="matchSheets">Súmulas</button><button type="button" data-section="reports">Relatórios esportivos</button><button type="button" data-section="auditReports">Relatório geral de alterações</button><button type="button" data-section="certificates">Certificados</button></div></section><section class="card" id="arenaUnassignedGames" tabindex="-1"><h3>Partidas em aberto sem operador atribuído</h3>${unassigned.length?table(["Partida","Modalidade","Situação","Local"],unassigned.map(m=>tr([name(m.home)+" × "+name(m.away),m.sport,m.status,m.place||"A definir"]))):empty("Todas as partidas em aberto possuem operador aprovado atribuído, ou não há partidas em aberto.")}<p class="muted">O administrador principal continua autorizado a operar todas as partidas.</p></section>`;
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-workspace]");if(!b)return;
 const group=workspaceDefinitions.find(g=>g.id===b.dataset.workspace),allowed=group&&allowedWorkspaceSections(group);
 if(!allowed?.length)return;
 const target=allowed.includes(section)?section:allowed[0];cloud?.stopHistory();selected="";pendingImport=null;if(target==="teams"){selectedTeamId="";teamFormVisible=false;teamEditorId="";}section=target;render();
});

// 22 — Painel público: estatísticas dos jogos publicados e diversão apenas local.
const publicMatchId = !admin ? new URLSearchParams(location.search).get("partida") : "";
const publicFollowKey = "arena-acompanhar-v1";
let followedPublic = new Set();
try {
 const saved = JSON.parse(localStorage.getItem(publicFollowKey));
 if (Array.isArray(saved)) followedPublic = new Set(saved.filter(entry=>typeof entry==="string"));
} catch {}
function arenaPublicLink(area,edition=publicEdition,matchId="") {
 const url = new URL(publicPanelURL(edition));
 if(area)url.searchParams.set("area",area);
 if(matchId)url.searchParams.set("partida",matchId);
 return url.href;
}
function publicFollowButton(kind,id) {
 const token=kind+":"+id, saved=followedPublic.has(token);
 return `<button type="button" data-public-follow="${esc(token)}" aria-pressed="${saved}">${saved?"Acompanhando":kind==="team"?"Acompanhar equipe":"Acompanhar partida"}</button>`;
}
function visibleArenaPublicMatch(m){return !m.testData&&!m.publicHidden;}
function publicMatchCards(rows,notice) {
 return rows.length?`<div class="grid">${rows.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(m=>matchCard(m)).join("")}</div>`:empty(notice);
}
function publicMatchSheet() {
 const match=state.matches.find(m=>m.id===publicMatchId&&visibleArenaPublicMatch(m));
 return `<section class="card"><h2>Ficha da partida</h2><div class="toolbar"><a class="button" href="${esc(arenaPublicLink("active"))}">Voltar aos jogos</a>${match?'<button type="button" data-copy-match-sheet>Copiar link da partida</button>':""}</div></section>`+
  (match?matchCard(match):empty("Partida indisponível ou ainda não publicada."));
}
function publicFollowingView() {
 const matches=state.matches.filter(m=>visibleArenaPublicMatch(m)&&(followedPublic.has("match:"+m.id)||[m.home,m.away].some(id=>followedPublic.has("team:"+id))));
 const teams=state.teams.filter(t=>!t.archived&&!t.testData&&followedPublic.has("team:"+t.id));
 return `<section class="card"><h2>Meu acompanhamento</h2><p>As escolhas ficam salvas neste navegador.</p><ul>${teams.map(t=>`<li>${esc(t.name)} ${publicFollowButton("team",t.id)}</li>`).join("")}</ul></section>`+publicMatchCards(matches,"Escolha uma partida ou equipe para acompanhar.");
}
function publicEditionView() {
 const matches=state.matches.filter(m=>visibleArenaPublicMatch(m)&&m.championshipId&&m.competition);
 if(!publicEdition){
  const editions=[...new Set(matches.map(m=>m.competition))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  return `<section class="card"><h2>Campeonatos</h2><div class="toolbar">${editions.map(edition=>`<a class="button" href="${esc(arenaPublicLink("edition",edition))}">${esc(edition)}</a>`).join("")||"<p>Nenhuma edição com partidas publicadas.</p>"}</div></section>`;
 }
 const rows=matches.filter(m=>!publicFilter||publicFilter===m.sport);
 return `<section class="card"><h2>${esc(publicEdition)}</h2><a class="button" href="${esc(arenaPublicLink("edition",""))}">Ver outras edições</a></section>`+
 '<h3>Agenda e jogos em andamento</h3>'+publicMatchCards(rows.filter(m=>!finalStatuses.includes(m.status)),"Nenhuma partida atual nesta seleção.")+
 '<h3>Resultados</h3>'+publicMatchCards(rows.filter(m=>finalStatuses.includes(m.status)),"Nenhum resultado nesta seleção.")+standingsPanel();
}
document.addEventListener("click",async event=>{
 const calendarButton = event.target.closest("[data-arena-calendar]");
 if(calendarButton){
  const match = state.matches.find(m => m.id === calendarButton.dataset.arenaCalendar && visibleArenaPublicMatch(m));
  if(match)openArenaCalendar(match);
  else toast("Partida indisponível.",true);
  return;
 }
 if(admin)return;
 if(event.target.closest("[data-copy-match-sheet]")){
  const match=state.matches.find(m=>m.id===publicMatchId&&visibleArenaPublicMatch(m));
  if(!match)return;
  const url=arenaPublicLink("",publicEdition,match.id);
  try { await navigator.clipboard.writeText(url);toast("Link da partida copiado."); }
  catch { window.prompt("Copie o link da partida",url); }
  return;
 }
 const button=event.target.closest("[data-public-follow]");
 if(!button)return;
 const token=button.dataset.publicFollow;
 if(followedPublic.has(token))followedPublic.delete(token);
 else followedPublic.add(token);
 try { localStorage.setItem(publicFollowKey,JSON.stringify([...followedPublic])); }
 catch { toast("A escolha vale apenas enquanto a página estiver aberta.",true); }
 if(publicArea!=="following"){button.outerHTML=publicFollowButton(...token.split(/:(.*)/s).slice(0,2));return;}
 const hub=$("#publicHubContent");
 if(!hub)return;
 hub.innerHTML=publicFollowingView();
 const heading=hub.querySelector("h2");
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
});
const requestedPublicArea = new URLSearchParams(location.search).get("area");
let publicArea=publicMatchId?"match":!admin&&["active","live","teams","gallery","edition","following"].includes(requestedPublicArea)?requestedPublicArea:"active",sportChallengeIndex=0,sportChallengeAnswer="",quizHits=0,quizAttempts=0;
let quizTopic="Todos";
const sportChallenges=[
 {question:"O placar estava 2 × 1 e a equipe visitante marcou. Como fica?",answers:["3 × 1","2 × 2","2 × 1"],correct:1,explanation:"O gol visitante acrescenta um ao segundo número: 2 × 2."},
 {question:"Um time marcou 3 gols e sofreu 1. Qual é o saldo de gols?",answers:["+2","+4","−2"],correct:0,explanation:"Saldo é gols marcados menos sofridos: 3 − 1 = +2."},
 {question:"O relógio marca 12:45. Após 15 segundos, qual será o tempo?",answers:["12:60","13:15","13:00"],correct:2,explanation:"Quinze segundos completam o minuto: 13:00."},
 {question:"Qual jogador tem a função de proteger o gol no futebol?",answers:["Goleiro","Levantador","Pivô"],correct:0,explanation:"O goleiro atua na defesa do gol."},
 {question:"Em qual modalidade a cesta é usada para pontuar?",answers:["Vôlei","Basquete","Futebol"],correct:1,explanation:"A cesta faz parte do basquete."},
 {question:"Qual destas modalidades tem uma rede dividindo a quadra?",answers:["Futebol","Basquete","Vôlei"],correct:2,explanation:"No vôlei, a rede separa os dois lados da quadra."},
 {"topic":"Matemática","question":"O jogo começou às 14h20 e durou 40 minutos. A que horas terminou?","answers":["14h40","15h00","15h20"],"correct":1,"explanation":"Somar 40 minutos a 14h20 resulta em 15h00."},
 {"topic":"Matemática","question":"Uma equipe fez 4 pontos em cada um de 3 períodos. Quantos pontos fez?","answers":["7","9","12"],"correct":2,"explanation":"São três grupos de quatro: 4 × 3 = 12."},
 {"topic":"Matemática","question":"O placar está 5 × 3. Quantos gols separam as equipes?","answers":["2","3","8"],"correct":0,"explanation":"A diferença é 5 − 3 = 2."},
 {"topic":"Matemática","question":"Metade de 20 participantes está em cada equipe. Quantos há por equipe?","answers":["5","10","15"],"correct":1,"explanation":"20 dividido por 2 é igual a 10."},
 {"topic":"Matemática","question":"Restam 2 minutos e 30 segundos. Quantos segundos são?","answers":["120","130","150"],"correct":2,"explanation":"Dois minutos são 120 segundos; mais 30 são 150."},
 {"topic":"Matemática","question":"Um time marcou 6 gols e sofreu 2. Qual é o saldo?","answers":["+4","+8","−4"],"correct":0,"explanation":"Saldo é a diferença: 6 − 2 = +4."},
 {"topic":"Matemática","question":"Quatro equipes jogam uma vez contra cada uma das outras. Quantos jogos acontecem?","answers":["4","6","12"],"correct":1,"explanation":"Cada par se enfrenta uma vez: 4 × 3 ÷ 2 = 6."},
 {"topic":"Matemática","question":"Uma equipe tinha 8 pontos e marcou mais 3. Qual é o novo total?","answers":["5","10","11"],"correct":2,"explanation":"A soma é 8 + 3 = 11."},
 {"topic":"Convivência","question":"Qual atitude representa respeito ao adversário?","answers":["Cumprimentar e competir com respeito","Provocar após cada erro","Impedir o cumprimento final"],"correct":0,"explanation":"Competir e respeitar o adversário são atitudes compatíveis."},
 {"topic":"Convivência","question":"Você discorda de uma marcação. Qual é a atitude mais adequada?","answers":["Insultar a arbitragem","Usar o diálogo respeitoso pelos canais do evento","Abandonar a organização do jogo"],"correct":1,"explanation":"O diálogo respeitoso ajuda a resolver divergências sem agressões."},
 {"topic":"Convivência","question":"Qual conduta ajuda a manter o espaço esportivo organizado?","answers":["Deixar lixo na quadra","Esconder os materiais","Recolher materiais e resíduos após o uso"],"correct":2,"explanation":"Cuidar do espaço compartilhado facilita as próximas atividades."},
 {"topic":"Convivência","question":"Uma pessoa está sendo excluída da atividade. O que favorece a participação?","answers":["Conversar e buscar formas acessíveis de incluí-la","Ignorar a situação","Criar barreiras sem conversar"],"correct":0,"explanation":"Conversar e adaptar a atividade quando possível favorece a participação."},
 {"topic":"Convivência","question":"O adversário fez uma boa jogada. Qual atitude combina com espírito esportivo?","answers":["Desmerecer a jogada","Reconhecer o mérito","Incentivar ofensas"],"correct":1,"explanation":"Reconhecer uma boa jogada demonstra respeito."},
 {"topic":"Vôlei","question":"No vôlei de quadra oficial, quantos jogadores de cada equipe ficam em jogo?","answers":["5","7","6"],"correct":2,"explanation":"O vôlei de quadra tem seis jogadores por equipe em jogo."},
 {"topic":"Vôlei","question":"Em qual sentido os jogadores rodam ao recuperar o direito de sacar?","answers":["Horário","Anti-horário","Sem ordem"],"correct":0,"explanation":"O rodízio no vôlei de quadra é feito no sentido horário."},
 {"topic":"Vôlei","question":"Qual ação coloca a bola em jogo no início de uma disputa?","answers":["Bloqueio","Saque","Manchete"],"correct":1,"explanation":"O saque coloca a bola em jogo, enviando-a ao campo adversário."},
 {"topic":"Futebol","question":"No futebol, qual peça do equipamento identifica a equipe visualmente?","answers":["Rede","Placar","Camisa de jogo"],"correct":2,"explanation":"A camisa faz parte do uniforme e ajuda a identificar os participantes."},
 {"topic":"Futebol","question":"No futebol de campo, receber a bola diretamente de um lateral causa impedimento?","answers":["Não","Sempre","Apenas no primeiro tempo"],"correct":0,"explanation":"Não há infração de impedimento ao receber a bola diretamente de um arremesso lateral."}
];
function publicStatistics(){
 const games=state.matches.filter(m=>!publicFilter||m.sport===publicFilter),ended=games.filter(m=>["Encerrada","Homologada"].includes(m.status));
 const football=ended.filter(m=>m.sport==="Futebol"),goals=football.reduce((sum,m)=>sum+(m.score||[0,0]).reduce((a,n)=>a+(Number.isFinite(n)?n:0),0),0),teams=new Set(games.flatMap(m=>[m.home,m.away]).filter(Boolean));
 const metrics = [
  ["live", games.filter(m => m.status === "Ao vivo").length, "Jogos ao vivo"],
  ["schedule", games.filter(m => ["Agendada","Adiada"].includes(m.status)).length, "Jogos programados"],
  ["results", ended.length, "Jogos concluídos"],
  ["teams", teams.size, "Equipes nas partidas"],
 ];
 return `<nav class="public-metrics" aria-label="Atalhos dos jogos publicados">${metrics.map(([area,count,label]) =>
  `<button type="button" class="metric-shortcut" data-public-area="${area}" aria-pressed="${publicArea === area}">
    <strong>${count}</strong><span>${label}</span></button>`).join("")}</nav>
  ${!publicFilter||publicFilter==="Futebol"?`<p class="muted public-goals">Futebol: ${goals} gol(s) em ${football.length} partida(s) encerrada(s) ou homologada(s).</p>`:""}`;

}
function quizQuestions(){return sportChallenges.filter(q=>quizTopic==="Todos"||(q.topic||"Geral")===quizTopic);}
function currentSportChallenge(){const questions=quizQuestions();return questions[sportChallengeIndex%questions.length];}
function publicChallenge(){
 const q=currentSportChallenge(),answered=sportChallengeAnswer!=="";
 return `<section class="card sport-challenge"><span class="tag">INTERVALO ESPORTIVO</span><h2>Quiz esportivo e convivência</h2><div class="arena-quiz-controls"><label>Tema<select data-quiz-topic>${["Todos","Geral","Matemática","Convivência","Vôlei","Futebol"].map(topic=>`<option ${topic===quizTopic?"selected":""}>${topic}</option>`).join("")}</select></label><button type="button" data-quiz-restart>Recomeçar quiz</button></div><p>Desafio ${sportChallengeIndex%quizQuestions().length+1} de ${quizQuestions().length} · ${esc(q.topic||"Geral")}</p><p>Uma brincadeira para aprender enquanto acompanha as partidas. Suas respostas ficam apenas nesta página.</p><p class="quiz-score">Seu placar: <strong>${quizHits} acerto(s) em ${quizAttempts} resposta(s)</strong></p><h3>${esc(q.question)}</h3><div class="toolbar">${q.answers.map((a,i)=>`<button type="button" data-sport-answer="${i}" ${answered?"disabled":""}>${esc(a)}</button>`).join("")}</div>${answered?`<p role="status"><strong>${Number(sportChallengeAnswer)===q.correct?"Acertou!":"Vamos aprender!"}</strong> ${esc(q.explanation)}</p><button type="button" data-sport-next>Próximo desafio</button>`:""}</section>`;
}
const canManageMural=()=>!C.demo && (role==="admin" || (role==="operator" && operatorPermissions.includes("muralPublish")));
let muralRows=[], muralStop, muralScope="", muralError="", muralLoaded=false, muralEditing="", muralBusy=false;
const muralDefaults={title:"Bem-vindo à Arena!",subtitle:"Acompanhe placares, próximos jogos e recados da comunidade.",seconds:10,accent:"#15c3ed",auto:true,results:true,agenda:true,partners:true,news:false,sequence:"interleave",transition:"random",ballMotion:"random",ballSeconds:3,viewportHeight:360,maxItems:12};
let muralNews=[],muralNewsRequested=false;
let muralSettings={...muralDefaults},muralSettingsStop,muralSlide=0,muralPaused=false,muralNext=0;
const muralMotion=matchMedia("(prefers-reduced-motion: reduce)");
function abrirPinballArena(origem) {
 if (document.getElementById("arena-pinball")) return;
 const chave = "arena-pinball-raquete-v1";
 const largura = 480, altura = 500, raio = 8, raqueteY = 465;
 const fases = [
  ["Aquecimento",[[90,120],[240,100],[390,120],[155,205],[325,205]]],
  ["Travessia",[[90,95],[165,135],[240,175],[315,215],[390,255]]],
  ["Muralha",[[70,125],[155,125],[240,125],[325,125],[410,125]]],
  ["Diamante",[[240,80],[115,160],[365,160],[240,160],[240,240]]],
  ["Corredores",[[125,95],[355,95],[125,195],[355,195],[240,270],[240,120]]],
  ["Onda",[[65,115],[135,180],[205,235],[275,235],[345,180],[415,115]]],
  ["Arquibancada",[[90,95],[240,95],[390,95],[90,225],[240,225],[390,225],[240,160]]],
  ["Final da Arena",[[90,95],[240,95],[390,95],[140,175],[340,175],[90,255],[240,255],[390,255]]]
 ];
 const totalFases = fases.length;
 const dificuldades = {
  iniciante:{vidas:5, largura:118, velocidade:215},
  classico:{vidas:3, largura:94, velocidade:255},
  desafio:{vidas:2, largura:76, velocidade:315}
 };
 const temModo = nome => Object.hasOwn(dificuldades,nome);
 const limitar = (v,min,max) => Math.min(max,Math.max(min,v));
 const nova = dificuldade => ({
  dificuldade, fase:1, pontos:0, vidas:dificuldades[dificuldade].vidas, combo:0, largo:false,
  alvos:fases[0][1].map(()=>true), bola:{x:240,y:390,vx:145,vy:-dificuldades[dificuldade].velocidade}, raquete:240
 });
 let dados = {};
 try { dados = JSON.parse(localStorage.getItem(chave) || "{}") || {}; } catch {}
 const pontosValidos = valor => Number.isSafeInteger(valor) && valor >= 0;
 const recordes = Object.fromEntries(Object.keys(dificuldades).map(nome=>{
  const anterior = dados.recordes?.[nome] ?? (nome === "classico" ? dados.recorde : 0);
  return [nome,pontosValidos(anterior) ? anterior : 0];
 }));
 const salvo = dados.partida;
 if (salvo && !salvo.dificuldade) Object.assign(salvo,{dificuldade:"classico",combo:0,largo:false});
 const centrosDaFase = fase => fases[fase-1]?.[1] || [];
 const valido = salvo && temModo(salvo.dificuldade) && centrosDaFase(salvo.fase).length > 0
  && Number.isInteger(salvo.vidas) && salvo.vidas >= 1 && salvo.vidas <= dificuldades[salvo.dificuldade].vidas
  && pontosValidos(salvo.pontos) && Number.isFinite(salvo.raquete)
  && Array.isArray(salvo.alvos) && salvo.alvos.length === centrosDaFase(salvo.fase).length && salvo.alvos.every(v=>typeof v === "boolean")
  && [salvo.bola?.x,salvo.bola?.y,salvo.bola?.vx,salvo.bola?.vy].every(Number.isFinite);
 let jogo = valido ? salvo : nova("classico");
 let modo = valido ? "pausa" : "inicio", quadro = 0, anterior = 0, esquerda = false, direita = false;
 const meiaRaquete = () => (dificuldades[jogo.dificuldade].largura + (jogo.largo ? 36 : 0)) / 2;
 const velocidade = () => dificuldades[jogo.dificuldade].velocidade + 17*(jogo.fase-1);
 const tipoAlvo = i => i === 1 ? "largo" : i === 3 && jogo.fase % 2 === 0 ? "vida" : "normal";
 const dialog = document.createElement("dialog");
 dialog.id = "arena-pinball";
 dialog.className = "card";
 dialog.setAttribute("aria-labelledby","arena-pinball-titulo");
 dialog.innerHTML = `
  <style>
    #arena-pinball { color:var(--text,#eef5fc); background:var(--panel,#14202b); border:1px solid var(--line,#304252); border-radius:16px; padding:clamp(12px,2vw,22px); box-sizing:border-box; width:min(620px,calc(100vw - 20px)); max-height:calc(100dvh - 20px); overflow:auto }
    #arena-pinball::backdrop { background:#041018dc }
    #arena-pinball h2 { margin:0 }
    #arena-pinball .pinball-cabecalho { display:flex; justify-content:space-between; align-items:center; gap:10px }
    #arena-pinball canvas { display:block; width:min(100%,calc(max(220px, 100dvh - 245px) * .96)); height:auto; margin:8px auto; border:1px solid var(--accent,#15c3ed); border-radius:12px; touch-action:none }
    #arena-pinball button { min-height:44px }
    #arena-pinball [data-pinball-placar], #arena-pinball [data-pinball-status] { margin:5px 0 }
    #arena-pinball .toolbar { flex-wrap:wrap; gap:8px }
  </style>
  <div class="pinball-cabecalho"><h2 id="arena-pinball-titulo">Pinball da Arena</h2><button type="button" data-pinball-fechar>Fechar</button></div>
  <label>Dificuldade da próxima partida
    <select data-pinball-dificuldade><option value="iniciante">Iniciante · 5 vidas</option><option value="classico">Clássico · 3 vidas</option><option value="desafio">Desafio · 2 vidas</option></select>
  </label><p data-pinball-placar></p><p data-pinball-status role="status"></p>
  <canvas width="480" height="500" tabindex="0" aria-label="Tabuleiro do Pinball da Arena">Seu navegador não exibe o tabuleiro.</canvas>
  <p class="muted">Mova a raquete com ← e → ou arraste no tabuleiro. Acerte todos os alvos para avançar. Alvo dourado alarga a raquete. Alvo verde recupera uma vida. Acerte vários alvos sem rebater para somar bônus.</p>
  <div class="toolbar"><button type="button" class="primary" data-pinball-acao></button><button type="button" data-pinball-reinicio>Novo jogo</button></div>`;
 const canvas = dialog.querySelector("canvas"), ctx = canvas.getContext("2d");
 if (!ctx || typeof dialog.showModal !== "function") { toast("O jogo não está disponível neste navegador.",true); return; }
 const acao = dialog.querySelector("[data-pinball-acao]");
 const placar = dialog.querySelector("[data-pinball-placar]");
 const seletor = dialog.querySelector("[data-pinball-dificuldade]");
 seletor.value = jogo.dificuldade;
 const status = dialog.querySelector("[data-pinball-status]");
 const salvar = () => {
  recordes[jogo.dificuldade] = Math.max(recordes[jogo.dificuldade],jogo.pontos);
  try { localStorage.setItem(chave,JSON.stringify({recordes,partida:modo === "jogando" || modo === "pausa" ? jogo : null})); } catch {}
 };
 function desenhar() {
  ctx.fillStyle = "#0b1118"; ctx.fillRect(0,0,largura,altura);
  ctx.strokeStyle = "#304252"; ctx.strokeRect(16,16,largura-32,altura-32);
  ctx.beginPath(); ctx.moveTo(16,260); ctx.lineTo(largura-16,260); ctx.stroke();
  centrosDaFase(jogo.fase).forEach(([x,y],i)=>{
   ctx.beginPath(); ctx.arc(x,y,21,0,Math.PI*2);
   ctx.fillStyle = jogo.alvos[i] ? ({largo:"#ffd166",vida:"#6fd9ab",normal:"#15c3ed"})[tipoAlvo(i)] : "#203240";
   ctx.fill();
   if (jogo.alvos[i] && tipoAlvo(i) !== "normal") {
    ctx.fillStyle="#0b1118"; ctx.font="bold 16px sans-serif"; ctx.textAlign="center";
    ctx.fillText(tipoAlvo(i) === "vida" ? "+" : "↔",x,y+5);
   }
  });
  ctx.fillStyle = "#15c3ed"; ctx.fillRect(jogo.raquete-meiaRaquete(),raqueteY,2*meiaRaquete(),12);
  ctx.beginPath(); ctx.arc(jogo.bola.x,jogo.bola.y,raio,0,Math.PI*2);
  ctx.fillStyle = "#eef5fc"; ctx.fill();
  const texto = "Fase " + jogo.fase + "/" + totalFases + " · Pontos " + jogo.pontos + " · Vidas " + jogo.vidas + " · Recorde " + Math.max(recordes[jogo.dificuldade],jogo.pontos) + " · " + fases[jogo.fase-1][0] + (jogo.combo > 1 ? " · Combo ×" + jogo.combo : "");
  if (placar.textContent !== texto) placar.textContent = texto;
 }
 function estado(mensagem) {
  acao.textContent = {inicio:"Começar",jogando:"Pausar",pausa:"Continuar",fim:"Jogar novamente"}[modo];
  status.textContent = mensagem;
  desenhar();
 }
 function reporBola() {
  jogo.combo=0; jogo.largo=false;
  jogo.bola = {x:240,y:390,vx:(jogo.vidas % 2 ? 1 : -1)*(145+12*(jogo.fase-1)),vy:-velocidade()};
 }
 function terminar(mensagem) {
  modo = "fim"; salvar(); estado(mensagem + " Pontuação final: " + jogo.pontos + ".");
 }
 function mover(dt) {
  if (esquerda !== direita) jogo.raquete = limitar(jogo.raquete+(direita?1:-1)*460*dt,meiaRaquete(),largura-meiaRaquete());
  const bola = jogo.bola, yAnterior = bola.y;
  bola.x += bola.vx*dt; bola.y += bola.vy*dt;
  if (bola.x < raio || bola.x > largura-raio) { bola.x=limitar(bola.x,raio,largura-raio); bola.vx*=-1; }
  if (bola.y < raio) { bola.y=raio; bola.vy=Math.abs(bola.vy); }
  if (bola.vy > 0 && yAnterior+raio <= raqueteY && bola.y+raio >= raqueteY && Math.abs(bola.x-jogo.raquete) <= meiaRaquete()+raio) {
   bola.y = raqueteY-raio;
   bola.vx = limitar((bola.x-jogo.raquete)*7,-365,365);
   bola.vy = -Math.max(velocidade(),Math.abs(bola.vy));
   jogo.combo = 0;
   jogo.pontos += 5;
  }
  const centros = centrosDaFase(jogo.fase);
  for (let i=0;i<centros.length;i++) {
   if (!jogo.alvos[i]) continue;
   const [x,y]=centros[i], dx=bola.x-x, dy=bola.y-y, d=Math.hypot(dx,dy);
   if (d >= 21+raio) continue;
   const nx=d ? dx/d : 0, ny=d ? dy/d : 1;
   const projection=bola.vx*nx+bola.vy*ny;
   if (projection < 0) { bola.vx-=2*projection*nx; bola.vy-=2*projection*ny; }
   jogo.alvos[i]=false; jogo.combo=(jogo.combo || 0)+1;
   jogo.pontos+=25+10*(jogo.combo-1);
   const tipo=tipoAlvo(i);
   if (tipo === "largo") {
    jogo.largo=true;
    jogo.raquete=limitar(jogo.raquete,meiaRaquete(),largura-meiaRaquete());
    status.textContent="Raquete alargada até o fim desta fase ou vida.";
   } else if (tipo === "vida" && jogo.vidas < dificuldades[jogo.dificuldade].vidas) {
    jogo.vidas++; status.textContent="Uma vida recuperada.";
   }
   if (!jogo.alvos.some(Boolean)) {
    jogo.pontos += 50;
    if (jogo.fase === totalFases) terminar("Você venceu!");
    else { jogo.fase++; jogo.alvos=centrosDaFase(jogo.fase).map(()=>true); reporBola(); pausar("Fase concluída. Continue para a fase " + jogo.fase + "."); }
   } else salvar();
   return;
  }
  if (bola.y-raio > altura) {
   if (--jogo.vidas === 0) terminar("Fim de jogo.");
   else { reporBola(); pausar("Você perdeu uma vida. Continue quando estiver pronto."); }
  }
 }
 function animar(agora) {
  if (modo !== "jogando") return;
  const dt = anterior ? Math.min((agora-anterior)/1000,.035) : 0;
  anterior=agora;
  for (let i=0;i<4 && modo === "jogando";i++) mover(dt/4);
  desenhar();
  if (modo === "jogando") quadro=requestAnimationFrame(animar);
 }
 function pausar(mensagem="Partida pausada.") {
  if (modo !== "jogando") return;
  modo="pausa"; esquerda=direita=false; cancelAnimationFrame(quadro); salvar(); estado(mensagem);
 }
 function iniciar() {
  if (modo === "fim" || modo === "inicio") jogo=nova(seletor.value);
  modo="jogando"; anterior=0; estado("Partida em andamento."); canvas.focus({preventScroll:true});
  quadro=requestAnimationFrame(animar);
 }
 acao.onclick = ()=>modo === "jogando" ? pausar() : iniciar();
 dialog.querySelector("[data-pinball-reinicio]").onclick = ()=>{
  cancelAnimationFrame(quadro); jogo=nova(seletor.value); modo="inicio"; esquerda=direita=false; salvar(); estado("Nova partida pronta para começar."); acao.focus();
 };
 dialog.querySelector("[data-pinball-fechar]").onclick=()=>dialog.close();
 function tecla(evento,pressionada) {
  if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
  evento.preventDefault();
  if (evento.key === "ArrowLeft") esquerda=pressionada; else direita=pressionada;
 }
 canvas.onkeydown=e=>tecla(e,true); canvas.onkeyup=e=>tecla(e,false);
 canvas.onblur=()=>{ esquerda=direita=false; };
 function apontar(e) {
  if (modo !== "jogando") return;
  const bounds=canvas.getBoundingClientRect();
  jogo.raquete=limitar((e.clientX-bounds.left)*largura/bounds.width,meiaRaquete(),largura-meiaRaquete());
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId); apontar(e);};
 canvas.onpointermove=apontar;
 const aoOcultar=()=>{if(document.hidden)pausar();};
 const aoSair=()=>pausar();
 document.addEventListener("visibilitychange",aoOcultar);
 window.addEventListener("pagehide",aoSair);
 dialog.addEventListener("close",()=>{
  pausar(); cancelAnimationFrame(quadro); salvar();
  document.removeEventListener("visibilitychange",aoOcultar);
  window.removeEventListener("pagehide",aoSair);
  dialog.remove();
  const retorno = origem.isConnected ? origem : document.querySelector("[data-arena-pinball]");
  retorno?.focus({preventScroll:true});
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
 estado(valido ? "Partida salva. Continue quando quiser." : "Escolha uma dificuldade e complete oito fases.");
 acao.focus();
}
document.addEventListener("click",event=>{
 const atalho=event.target.closest("[data-arena-pinball]");
 if(atalho)abrirPinballArena(atalho);
});
function muralPublicCard(){
 return C.demo?"":`<section class="card" data-mural-public aria-labelledby="arenaMuralTitle">
   <div class="arena-mural-header"><h2 id="arenaMuralTitle">Mural da Arena</h2>
   <button type="button" class="arena-mural-field" data-arena-pinball aria-label="Abrir Pinball da Arena" style="padding:0;cursor:pointer;min-height:initial"><i aria-hidden="true"></i></button></div>
   <div class="arena-mural-scroll" role="region" aria-label="Conteúdo do mural" tabindex="0">
   <h3 class="arena-mural-school-heading">Arena escolar · Jogos e recados</h3>
   <div data-mural-slide aria-live="off"></div>
   <div class="toolbar" data-mural-controls hidden>
    <button type="button" data-mural-step="-1" aria-label="Recado anterior">←</button>
    <span data-mural-position></span>
    <button type="button" data-mural-step="1" aria-label="Próximo recado">→</button>
    <button type="button" data-mural-pause>Pausar</button>
   </div>
   ${externalSportsPanel(false)}
   <details class="arena-mural-locations"><summary>Esporte em diferentes locais</summary><p>O local aparece nos detalhes de cada partida. Consulte a agenda para acompanhar os próximos jogos.</p><button type="button" data-public-area="schedule">Ver agenda escolar</button></details>
   </div>
   <div class="toolbar"><a class="muted" href="https://ge.globo.com/agenda/" target="_blank" rel="noopener noreferrer" aria-label="Acompanhar jogos externos (abre em nova aba)">Acompanhar jogos externos <span aria-hidden="true">↗</span></a></div>
 </section>`;
}
function setMuralBallPath(ball){
 for(let point=1;point<=3;point++){
  ball.style.setProperty("--arena-ball-x"+point,(Math.round(Math.random()*70)-35)+"px");
  ball.style.setProperty("--arena-ball-y"+point,(Math.round(Math.random()*28)-14)+"px");
 }
}
document.addEventListener("animationiteration",event=>{
 if(event.animationName==="arena-mural-random-ball")setMuralBallPath(event.target);
});
function muralSlides(){
 const now=new Date();
 const messages=muralRows.filter(row=>!muralDate(row)||muralDate(row)>now)
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||(b.updatedAt?.seconds||0)-(a.updatedAt?.seconds||0));
 const matches=state.matches.filter(match=>!match.publicHidden&&!match.testData);
 const maxItems=muralSettings.maxItems;
 const notices=messages.slice(0,maxItems).map(row=>({...row,label:row.pinned?"Recado em destaque":"Recado"}));
 const slides=[{label:"Boas-vindas",title:muralSettings.title,body:muralSettings.subtitle}];
 let shownGames=0;
 const news=muralSettings.news&&externalSports.news?muralNews.slice(0,maxItems).map(article=>({label:"Notícia · Agência Brasil",title:article.title,body:"",media:{link:article.url}})):[];
 const interleave=muralSettings.sequence==="interleave";
 if(muralSettings.sequence!=="games")slides.push(...(interleave?notices.slice(0,1):notices),...news);
 for(const [label,statuses,enabled] of [
  ["Ao vivo",["Ao vivo"],true],
  ["Agenda",["Agendada","Adiada"],muralSettings.agenda],
  ["Resultado",["Encerrada","Homologada"],muralSettings.results]
 ]){
  if(!enabled)continue;
  const scheduled=label==="Agenda";
  const games=matches.filter(match=>statuses.includes(match.status)).sort((a,b)=>
   scheduled?String(a.date).localeCompare(String(b.date)):String(b.date).localeCompare(String(a.date)));
  for(const match of (label==="Ao vivo"?games:games.slice(0,maxItems))){
   slides.push({label:scheduled?match.status:label,
    teams:[name(match.home),name(match.away)],score:scheduled?"×":gameResult(match).join(" × "),
    body:[matchSportLabel(match),match.competition,match.date?format(match.date):"",match.place].filter(Boolean).join(" · ")});
   shownGames++;
   if(interleave && notices.length)slides.push(notices[shownGames%notices.length]);
  }
 }
 if(interleave)slides.push(...notices.slice(shownGames+1));
 if(muralSettings.sequence==="games")slides.push(...notices,...news);
 const partners=muralSettings.partners&&state.partners?.surfaces?.includes("publicPanel")?partnerGroups("preview"):[];
 if(partners.length)slides.push({label:"Organização e apoio",title:"Parceiros da Arena",body:"",partners});
 return slides;
}
function showMuralSlide(step=0,announce=false){
 const box=app.querySelector("[data-mural-public]");if(!box)return;
 const slides=muralSlides();
 muralSlide=(muralSlide+step+slides.length)%slides.length;
 const row=slides[muralSlide], content=box.querySelector("[data-mural-slide]");
 const scoreboard=row.teams?`<div class="arena-mural-score"><strong>${esc(row.teams[0])}</strong><b>${esc(row.score)}</b><strong>${esc(row.teams[1])}</strong></div><p class="muted">${esc(row.body)}</p>`:"";
 const markup=`<div class="arena-mural-frame"><p class="tag">${esc(row.label)}</p>${scoreboard||muralMediaMarkup(row)}${row.partners?`<div class="arena-partners">${row.partners.flatMap(group=>group.logos.map(url=>`<img src="${esc(url)}" alt="${esc(group.label)}" loading="lazy" referrerpolicy="no-referrer">`)).join("")}</div>`:""}</div>`;
 box.style.setProperty("--arena-mural-height", muralSettings.viewportHeight+"px");
 box.style.setProperty("--arena-mural-accent",/^#[0-9a-f]{6}$/i.test(muralSettings.accent)?muralSettings.accent:muralDefaults.accent);
 if(announce)content.setAttribute("aria-live","polite");
 else if(step)content.setAttribute("aria-live","off");
 if(content.dataset.muralKey!==markup){
  const effects=["fade","rise","slide"];
  const choices=effects.filter(effect=>effect!==box.dataset.muralEffect);
  box.dataset.muralEffect=muralSettings.transition==="random"?choices[Math.floor(Math.random()*choices.length)]:muralSettings.transition;
  content.innerHTML=markup;content.dataset.muralKey=markup;
  muralNext=Date.now()+Math.min(60,muralSettings.seconds+(row.teams?2:0))*1000;
 }
 const reduced=muralMotion.matches||document.documentElement.classList.contains("reduce-motion");
 const motion=["random","horizontal","off"].includes(muralSettings.ballMotion)?muralSettings.ballMotion:"random";
 const field=box.querySelector(".arena-mural-field");
 field.dataset.ballMotion=motion;
 field.style.setProperty("--arena-ball-cycle",(Number(muralSettings.ballSeconds)||3)+"s");
 if(!field.firstElementChild.style.getPropertyValue("--arena-ball-x1"))setMuralBallPath(field.firstElementChild);
 box.toggleAttribute("data-mural-paused",muralPaused||reduced||!muralSettings.auto);
 box.querySelector("[data-mural-controls]").hidden=slides.length<2&&(reduced||!muralSettings.auto);
 for(const control of box.querySelectorAll("[data-mural-step],[data-mural-position]"))control.hidden=slides.length<2;
 box.querySelector("[data-mural-position]").textContent=`${muralSlide+1} / ${slides.length}`;
 const pause=box.querySelector("[data-mural-pause]");
 pause.hidden=reduced||!muralSettings.auto;
 pause.textContent=muralPaused?"Retomar":"Pausar";
}
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-mural-step],[data-mural-pause]");
 if(!button)return;
 if(button.hasAttribute("data-mural-pause"))muralPaused=!muralPaused;
 else muralPaused=true;
 muralNext=Date.now()+muralSettings.seconds*1000;
 showMuralSlide(Number(button.dataset.muralStep)||0,true);
});
muralMotion.addEventListener("change",()=>showMuralSlide());
function advanceMuralIfDue(){
 const box=app.querySelector("[data-mural-public]");
 if(!box||document.hidden||box.matches(":hover")||box.querySelector(":focus-visible")||Date.now()<muralNext)return;
 muralNext=Date.now()+muralSettings.seconds*1000;
 showMuralSlide(!muralSettings.auto||muralPaused||muralMotion.matches||document.documentElement.classList.contains("reduce-motion")?0:1);
}
document.addEventListener("visibilitychange",advanceMuralIfDue);
window.addEventListener("pageshow",advanceMuralIfDue);
setInterval(advanceMuralIfDue,1000);
const muralFileTypes={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",pdf:"application/pdf",zip:"application/zip"};
const muralFileLimit=200*1024;
function muralLink(value){
 try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?url.href:"";}catch{return "";}
}
function muralFileType(name){
 return muralFileTypes[String(name||"").split(".").pop().toLowerCase()]||"";
}
function muralMediaMarkup(row){
 const media=row.media||{},link=muralLink(media.link);
 const color=/^#[0-9a-f]{6}$/i.test(media.color||"")?media.color:"";
 const file=media.file, mime=muralFileType(file?.name);
 const valid=mime&&typeof file.data==="string"&&/^[A-Za-z0-9+/]+={0,2}$/.test(file.data);
 return `<div class="arena-mural-content" ${color?`style="--mural-color:${color}"`:""}><h3>${esc(row.title)}</h3><p class="arena-mural-message">${esc(row.body)}</p>${valid&&mime.startsWith("image/")?`<img class="arena-mural-image" loading="lazy" alt="${esc(file.name)}" src="data:${mime};base64,${esc(file.data)}">`:""}<div class="toolbar">${valid?`<button type="button" data-mural-download="${esc(row.id)}">Baixar ${esc(file.name)}</button>`:""}${link?`<a class="button" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Abrir link ↗</a>`:""}</div></div>`;
}
async function muralFileData(file){
 if(file.size>muralFileLimit)throw Error("O anexo excede 200 KB. Use o link HTTPS para arquivos maiores.");
 if(!muralFileType(file.name)||!file.size||file.name.length>150)throw Error("Escolha um arquivo PNG, JPG, WebP, PDF ou ZIP com nome de até 150 caracteres.");
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve({name:file.name,data:String(reader.result).split(",")[1]});
  reader.onerror=()=>reject(Error("Não foi possível ler o arquivo."));
  reader.readAsDataURL(file);
 });
}
function downloadMuralFile(id){
 const file=muralRows.find(row=>row.id===id)?.media?.file;
 if(!muralFileType(file?.name))return;
 try{
  const bytes=Uint8Array.from(atob(file.data),char=>char.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
  const link=document.createElement("a");
  link.href=url;link.download=file.name.replace(/[\\/]/g,"-");
  link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch{toast("Não foi possível baixar o anexo.",true);}
}
function muralQuickBar(){
 if(!canManageMural()&&!canManageExternal())return "";
 return `<section class="card noprint" data-custom-area="mural-quick" aria-label="Edição rápida">
 <div class="arena-list-heading"><h2>Edição rápida</h2>${gameBarSettingsButton("mural-quick")}</div>
 <div class="toolbar">${canManageMural()?'<button type="button" data-section="mural">Abrir Comunicação</button>':""}
 ${canManageMural()&&canAdjustBars()?'<button type="button" data-mural-open-config>Configurar rodízio</button>':""}
 ${canManageExternal()?'<button type="button" data-section="externalSports">Publicação esportiva</button>':""}</div>
 </section>`;
}
document.addEventListener("click",event=>{
 if(!event.target.closest("[data-mural-open-config]")||!canManageMural()||!canAdjustBars())return;
 section="mural";selected="";render();
 const details=$("#arenaMuralSettings")?.closest("details");
 if(details){details.open=true;details.scrollIntoView({block:"nearest"});details.querySelector("summary").focus({preventScroll:true});}
});
function muralSettingsForm(){
 if(!canAdjustBars())return "";
 const fields=[["auto","Rodízio automático"],["results","Mostrar resultados escolares"],["agenda","Mostrar agenda"],["partners","Mostrar parceiros"],["news","Mostrar notícias da Agência Brasil"]];
 return `<section class="card arena-mural-config" data-custom-area="mural-display"><div class="arena-list-heading"><h2>Rodízio do mural</h2>${gameBarSettingsButton("mural-display")}</div><details><summary>Configurar visor público</summary><form id="arenaMuralSettings">
 <label>Mensagem de boas-vindas<input name="title" maxlength="100" required value="${esc(muralSettings.title)}"></label>
 <label>Descrição<input name="subtitle" maxlength="220" required value="${esc(muralSettings.subtitle)}"></label>
 <label>Segundos por tela<input name="seconds" type="number" min="3" max="60" required value="${esc(muralSettings.seconds)}"></label>
 <label>Sequência<select name="sequence">${([["interleave","Intercalar recados e jogos"],["notices","Recados e notícias primeiro"],["games","Jogos primeiro"]]).map(([value,label])=>`<option value="${value}" ${muralSettings.sequence===value?"selected":""}>${label}</option>`).join("")}</select></label>
 <label>Transição<select name="transition">${([["random","Variar efeitos"],["fade","Desvanecer"],["rise","Subir"],["slide","Deslizar"],["none","Sem efeito"]]).map(([value,label])=>`<option value="${value}" ${muralSettings.transition===value?"selected":""}>${label}</option>`).join("")}</select></label>
 <label>Movimento da bola<select name="ballMotion">${[["random","Aleatório"],["horizontal","Horizontal"],["off","Parada"]].map(([value,label])=>`<option value="${value}" ${muralSettings.ballMotion===value?"selected":""}>${label}</option>`).join("")}</select></label>
 <label>Segundos por percurso da bola<input name="ballSeconds" type="number" min="1" max="15" required value="${esc(muralSettings.ballSeconds)}"></label>
 <label>Altura da área rolável (px)<input name="viewportHeight" type="number" min="220" max="640" required value="${esc(muralSettings.viewportHeight)}"></label>
 <label>Máximo de itens por categoria no rodízio<input name="maxItems" type="number" min="1" max="50" required value="${esc(muralSettings.maxItems)}"></label>
 <p class="muted">O limite vale para recados, notícias, agenda e resultados no rodízio. As partidas ao vivo e a área Acompanhe os jogos continuam completas.</p>
 <label>Cor do visor<input name="accent" type="color" value="${esc(muralSettings.accent)}"></label>
 ${fields.map(([id,label])=>`<label class="confirmation-check"><input type="checkbox" name="${id}" ${muralSettings[id]?"checked":""}> ${label}</label>`).join("")}
 <div class="toolbar"><button type="submit" class="primary">Salvar visor</button><button type="button" data-mural-settings-default>Restaurar valores padrão</button></div>
 </form></details></section>`;
}
function fillMuralSettings(form,values){
 for(const [key,value] of Object.entries(values)){
  const input=form.elements.namedItem(key);if(!input)continue;
  if(input.type==="checkbox")input.checked=value;
  else input.value=value;
 }
}
document.addEventListener("submit",async event=>{
 const form=event.target;if(form.id!=="arenaMuralSettings")return;
 event.preventDefault();
 if(!canManageMural()||!canAdjustBars()||!cloud)return;
 const values={};
 for(const key of Object.keys(muralDefaults)){
  const input=form.elements.namedItem(key);
  values[key]=input.type==="checkbox"?input.checked:input.type==="number"?input.valueAsNumber:input.value.trim();
 }
 if(!values.title||!values.subtitle)return;
 const button=event.submitter;
 if(button?.disabled)return;
 if(button)button.disabled=true;
 try{await cloud.saveMuralSettings(values);toast("Visor público atualizado.");}
 catch(error){toast(error.message||"Falha ao salvar o visor.",true);}
 finally{if(button)button.disabled=false;}
},true);
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-mural-settings-default]");
 if(button)fillMuralSettings(button.form,muralDefaults);
});
function muralManage(){
 return muralSettingsForm()+'<section class="card" data-mural-manage><form id="arenaMuralForm"><h2>Escrever recado</h2><label>Título<input name="title" required maxlength="100"></label><label>Mensagem<textarea name="body" required maxlength="1200" rows="4"></textarea></label><label>Visível até (opcional)<input name="expires" type="date"></label><fieldset class="arena-mural-options"><legend>Aparência e anexos</legend><label class="confirmation-check"><input name="customColor" type="checkbox"> Usar cor de destaque</label><label>Cor de destaque<input name="accent" type="color" value="#15c3ed"></label><label>Imagem, PDF ou ZIP<input name="attachment" type="file" accept=".png,.jpg,.jpeg,.webp,.pdf,.zip"></label><small>Um arquivo de até 200 KB por recado. Para arquivos maiores, use um link HTTPS compartilhável.</small><label class="confirmation-check" data-mural-existing hidden><input name="removeAttachment" type="checkbox"> <span>Remover anexo atual</span></label><label>Link externo (opcional)<input name="mediaLink" type="url" maxlength="1500" placeholder="https://"></label></fieldset>'+(role==="admin"?'<label class="confirmation-check"><input name="pinned" type="checkbox"> Destacar no mural público</label>':'')+'<div class="toolbar"><button type="submit" value="published" class="primary">Publicar</button><button type="submit" value="draft">Salvar rascunho</button><button type="button" data-mural-new>Novo recado</button></div></form><h2>Recados cadastrados</h2><div data-mural-list></div></section>';
}
function muralDate(row){
 return row.expiresAt?.toDate?.() || null;
}
// arena-galeria-participantes-v1
const galleryDefaults = { enabled:false, limit:8, width:100, height:320, fit:"contain",
 transition:"fade", seconds:5, auto:true, accent:"#15c3ed", background:"#14202b", photos:[] };
let galleryMount, galleryStop, galleryCloud, galleryDraft, galleryBusy = false;
let galleryTimer, galleryRetry, galleryIsEditing;
const galleryMedia = matchMedia("(prefers-reduced-motion: reduce)");
const galleryValidPhoto = photo => typeof photo === "string" && photo.length <= 102500 &&
 /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo);

function refreshArenaGallery() {
 // arena-comunicacao-publica-v1
 const editing = admin && role === "admin" && section === "participantGallery";
 const anchor = editing ? app.querySelector("[data-gallery-admin-page]") : !admin && app.querySelector("[data-gallery-public-page]");
 if (anchor && galleryMount && galleryCloud === cloud && galleryIsEditing === editing) {
  if (galleryMount.parentElement !== anchor) anchor.append(galleryMount);
  const message = anchor.querySelector("[data-gallery-message]");
  if (message) message.hidden = !galleryMount.hidden;
  return;
 }
 galleryStop?.();
 clearTimeout(galleryRetry);
 clearInterval(galleryTimer);
 galleryMount?.remove();
 galleryMount = null;
 galleryCloud = cloud;
 if (!anchor || !cloud || C.demo) return;
 const current = document.createElement("section");
 current.className = "card";
 current.hidden = true;
 current.setAttribute("aria-labelledby", "arenaGalleryTitle");
 anchor.append(current);
 galleryMount = current;
 galleryIsEditing = editing;
 const {F,database} = cloud;
 const ref = F.doc(database,"publicParticipantGallery","main");
 if (editing) {
  current.hidden = false;
  current.innerHTML = `<h2 id="arenaGalleryTitle">Galeria de participantes</h2>
   <form data-gallery-form><fieldset class="arena-mural-options"><legend>Exibi&ccedil;&atilde;o p&uacute;blica</legend>
   <label class="confirmation-check"><input type="checkbox" name="enabled"> Exibir galeria no painel p&uacute;blico</label>
   <label>Quantidade exibida <input required type="number" name="limit" min="1" max="8"></label>
   <label>Largura (%) <input required type="number" name="width" min="40" max="100"></label>
   <label>Altura (px) <input required type="number" name="height" min="140" max="640"></label>
   <label>Enquadramento <select name="fit"><option value="contain">Foto inteira</option><option value="cover">Preencher</option></select></label>
   <label>Transi&ccedil;&atilde;o <select name="transition"><option value="fade">Suave</option><option value="slide">Deslizar</option><option value="none">Sem efeito</option></select></label>
   <label>Segundos por foto <input required type="number" name="seconds" min="2" max="30"></label>
   <label class="confirmation-check"><input type="checkbox" name="auto"> Troca autom&aacute;tica</label>
   <label>Cor da borda <input type="color" name="accent"></label>
   <label>Cor do fundo <input type="color" name="background"></label></fieldset>
   <label>Adicionar foto <input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
   <small>At&eacute; 8 fotos. Adicione somente imagens autorizadas para exibi&ccedil;&atilde;o p&uacute;blica.</small>
   <div data-gallery-previews class="toolbar"></div>
   <div class="toolbar"><button type="submit" class="primary" disabled>Salvar galeria</button></div>
   <p role="status" data-gallery-status>Carregando galeria&hellip;</p></form>`;
  const form = current.querySelector("form");
  const message = current.querySelector("[data-gallery-status]");
  const save = form.querySelector("[type=submit]");
  const previews = current.querySelector("[data-gallery-previews]");
  const renderPreviews = () => {
   previews.replaceChildren();
   galleryDraft.photos.forEach((src, index) => {
    const figure = document.createElement("figure");
    const image = new Image(94,68);
    image.src = src;
    image.alt = "Foto " + (index+1);
    image.style.objectFit = "contain";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remover";
    remove.setAttribute("aria-label","Remover foto " + (index+1));
    remove.onclick = () => { galleryDraft.photos.splice(index,1);renderPreviews(); };
    figure.append(image,remove);
    previews.append(figure);
   });
  };
  let loaded = false;
  galleryDraft = null;
  F.getDocFromServer(ref).then(snap => {
   if (!current.isConnected || galleryMount !== current) return;
   galleryDraft = {...galleryDefaults,...snap.data()};
   galleryDraft.photos = Array.isArray(galleryDraft.photos) ? galleryDraft.photos.filter(galleryValidPhoto).slice(0,8) : [];
   for (const [name,value] of Object.entries(galleryDefaults)) {
    if (name==="photos") continue;
    if (typeof value==="boolean") form.elements[name].checked = galleryDraft[name];
    else form.elements[name].value = galleryDraft[name];
   }
   loaded = true;
   save.disabled = false;
   message.textContent = "";
   renderPreviews();
  }).catch(() => { message.textContent = "Não foi possível acessar a galeria. Confira as regras publicadas."; });
  form.elements.photo.onchange = async () => {
   const file = form.elements.photo.files[0];
   form.elements.photo.value = "";
   if (!file || !loaded || galleryBusy) return;
   if (galleryDraft.photos.length >= 8) { message.textContent = "Remova uma das 8 fotos antes de adicionar outra."; return; }
   if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>12*1024*1024) {
    message.textContent = "Use JPG, PNG ou WebP de até 12 MB."; return;
   }
   galleryBusy = true;
   save.disabled = true;
   try {
    const photo = await encodeArenaGalleryPhoto(file);
    if (galleryMount !== current) return;
    galleryDraft.photos.push(photo);
    renderPreviews();
    message.textContent = "Foto adicionada. Salve para aplicar.";
   } catch (error) { message.textContent = error.message; }
   finally { galleryBusy = false; save.disabled = false; }
  };
  form.onsubmit = async event => {
   event.preventDefault();
   if (!loaded || galleryBusy || role!=="admin") return;
   const next = {photos:[...galleryDraft.photos]};
   for (const [name,value] of Object.entries(galleryDefaults)) {
    if (name==="photos") continue;
    const input = form.elements[name];
    next[name] = typeof value==="boolean" ? input.checked : typeof value==="number" ? input.valueAsNumber : input.value;
   }
   galleryBusy = true;
   save.disabled = true;
   try { await F.setDoc(ref,next);message.textContent = "Galeria salva."; }
   catch (_) { message.textContent = "Não foi possível salvar a galeria. Confira a conexão e as regras."; }
   finally { galleryBusy = false;save.disabled = false; }
  };
  return;
 }
 let index = 0, paused = false;
 current.innerHTML = '<h2 id="arenaGalleryTitle">Galeria de participantes</h2><img alt="" loading="lazy"><div class="toolbar"><button type="button" data-prev aria-label="Foto anterior">&larr;</button><span data-position></span><button type="button" data-next aria-label="Pr&oacute;xima foto">&rarr;</button><button type="button" data-pause>Pausar</button></div>';
 const image = current.querySelector("img");
 const position = current.querySelector("[data-position]");
 const pause = current.querySelector("[data-pause]");
 let photos = [], settings;
 const show = (step=0) => {
  if (!photos.length) return;
  index = (index+step+photos.length)%photos.length;
  image.src = photos[index];
  image.alt = "Foto dos participantes " + (index+1) + " de " + photos.length;
  position.textContent = (index+1)+" / "+photos.length;
  if (!galleryMedia.matches && step && settings.transition!=="none") {
   image.animate?.(settings.transition==="slide"?[{opacity:.35,transform:"translateX(12px)"},{opacity:1,transform:"none"}]:[{opacity:.25},{opacity:1}],{duration:280});
  }
 };
 current.querySelector("[data-prev]").onclick = () => show(-1);
 current.querySelector("[data-next]").onclick = () => show(1);
 pause.onclick = () => { paused=!paused;pause.textContent=paused?"Retomar":"Pausar"; };
 const watch = () => {
  if (galleryMount !== current) return;
  galleryStop = F.onSnapshot(ref,snap => {
  const data = snap.data();
  clearInterval(galleryTimer);
  photos = data?.enabled && Array.isArray(data.photos) ? data.photos.filter(galleryValidPhoto).slice(0,Math.min(8,data.limit)) : [];
  current.hidden = !photos.length;
  const message = current.parentElement?.querySelector("[data-gallery-message]");
  if (message) message.hidden = Boolean(photos.length);
  if (!photos.length) return;
  settings = data;
  index = 0;
  current.style.borderColor = data.accent;
  current.style.backgroundColor = data.background;
  current.style.width = data.width+"%";
  current.style.marginInline = "auto";
  image.style.cssText = "display:block;width:100%;max-height:64dvh;border-radius:10px;";
  image.style.height = data.height+"px";
  image.style.objectFit = data.fit;
  current.querySelector(".toolbar").hidden = photos.length<2;
  pause.hidden = !data.auto;
  show();
  if (data.auto && photos.length>1) galleryTimer = setInterval(() => {
   if (!document.hidden && !galleryMedia.matches && !paused && !current.matches(":hover,:focus-within")) show(1);
  },data.seconds*1000);
 }, () => {
  current.hidden = true;
  const message = current.parentElement?.querySelector("[data-gallery-message]");
  if (message) message.hidden = false;
  clearInterval(galleryTimer);
  galleryRetry = setTimeout(watch,30000);
  });
 };
 watch();
}

async function encodeArenaGalleryPhoto(file) {
 const bitmap = await createImageBitmap(file);
 try {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Não foi possível preparar esta imagem.");
  for (const side of [1280,960,720,540,400]) {
   const scale = Math.min(1,side/Math.max(bitmap.width,bitmap.height));
   canvas.width = Math.max(1,Math.round(bitmap.width*scale));
   canvas.height = Math.max(1,Math.round(bitmap.height*scale));
   ctx.fillStyle = "#fff";
   ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for (const quality of [.8,.62,.46]) {
    const src = canvas.toDataURL("image/jpeg",quality);
    if (galleryValidPhoto(src)) return src;
   }
  }
  throw Error("A foto não coube no limite. Use uma imagem menor.");
 } finally { bitmap.close(); }
}
function updateMural(){
 refreshArenaGallery();
 if(!admin)showMuralSlide();
 const list=app.querySelector("[data-mural-list]");
 if(list){
  const labels={draft:"Rascunho",published:"Publicado",archived:"Arquivado"};
  const rows=[...muralRows].sort((a,b)=>(b.updatedAt?.seconds||0)-(a.updatedAt?.seconds||0));
  list.innerHTML=muralError?empty(esc(muralError)):!muralLoaded?empty("Carregando recados…"):!rows.length?empty("Nenhum recado cadastrado."):rows.map(row=>`<article class="card"><p>${labels[row.status]||""}${row.pinned?" · Destaque":""}${muralDate(row)&&muralDate(row)<=new Date()?" · Expirado":""}</p>${muralMediaMarkup(row)}<div class="toolbar">${row.status!=="archived"||role==="admin"?`<button type="button" data-mural-edit="${esc(row.id)}">Editar</button>`:""}${row.status==="published"&&(role==="admin"||row.author===user?.uid)?`<button type="button" data-mural-withdraw="${esc(row.id)}">Retirar do mural</button>`:""}${role==="admin"&&row.status!=="archived"?`<button type="button" data-mural-archive="${esc(row.id)}">Arquivar</button>`:""}</div></article>`).join("");
 }
}
function syncMural(){
 const scope=!cloud||C.demo?"":!admin?"public":canManageMural()&&section==="mural"?role+":"+user?.uid:"";
 if(scope!==muralScope){
  muralStop?.();muralSettingsStop?.();muralStop=null;muralSettingsStop=null;muralScope=scope;muralRows=[];muralError="";muralEditing="";muralLoaded=false;
  if(scope){
   muralNext=Date.now()+muralSettings.seconds*1000;
   muralSettingsStop=cloud.watchMuralSettings(values=>{
    if(scope!==muralScope)return;
    muralSettings={...muralDefaults,...values};
    if(!admin&&muralSettings.news&&!muralNewsRequested&&window.loadArenaSportsNews){
     muralNewsRequested=true;
     void window.loadArenaSportsNews().then(rows=>{muralNews=rows;showMuralSlide();});
    }
    muralNext=Date.now()+muralSettings.seconds*1000;
    const form=$("#arenaMuralSettings");
    if(form&&!form.closest("details").open)fillMuralSettings(form,muralSettings);
    if(!admin)showMuralSlide();
   });
   const fail=()=>{if(scope===muralScope){muralError="Não foi possível carregar os recados. Verifique a conexão e as regras do Firestore.";updateMural();}};
   try{muralStop=cloud.watchMural(admin,rows=>{
    if(scope!==muralScope)return;
    const previous=muralLoaded&&!admin?new Map(muralRows.map(row=>[row.id,row.updatedAt?.toMillis?.()])):null;
    muralRows=rows;
    muralLoaded=true;
    if(previous){
     const slides=muralSlides();
     const changed=slides.findIndex(row=>row.id&&(!previous.has(row.id)||row.updatedAt?.toMillis?.()>previous.get(row.id)));
     if(changed>=0){
      muralSlide=changed;
      muralNext=Date.now()+muralSettings.seconds*1000;
     }
    }
    updateMural();
   },fail);}catch{fail();}
  }
 }
 updateMural();
}
function fillMuralForm(row){
 const form=$("#arenaMuralForm");if(!form)return;
 muralEditing=row?.id||"";form.reset();
 form.elements.title.value=row?.title||"";form.elements.body.value=row?.body||"";
 const expiry=muralDate(row||{});
 if(expiry)form.elements.expires.value=[expiry.getFullYear(),String(expiry.getMonth()+1).padStart(2,"0"),String(expiry.getDate()).padStart(2,"0")].join("-");
 if(form.elements.pinned)form.elements.pinned.checked=Boolean(row?.pinned);
 const media=row?.media||{};
 form.elements.customColor.checked=/^#[0-9a-f]{6}$/i.test(media.color||"");
 if(form.elements.customColor.checked)form.elements.accent.value=media.color;
 form.elements.mediaLink.value=media.link||"";
 const existing=form.querySelector("[data-mural-existing]");
 existing.hidden=!media.file;
 existing.querySelector("span").textContent=media.file?"Remover anexo atual · "+media.file.name:"Remover anexo atual";
 form.elements.title.focus();
}
async function submitMural(id,values,successMessage="Recado salvo."){
 if(muralBusy||!canManageMural()||!cloud)return;
 muralBusy=true;
 try{await cloud.saveMural(id,values);if(muralEditing===id)fillMuralForm();toast(successMessage);}
 catch(error){toast(error.message||"Não foi possível salvar o recado.",true);}
 finally{muralBusy=false;}
}
document.addEventListener("submit",async e=>{
 const form=e.target;if(form.id!=="arenaMuralForm")return;
 e.preventDefault();
 if(muralBusy||!canManageMural())return;
 const title=form.elements.title.value.trim(),body=form.elements.body.value.trim();
 if(!title||!body){toast("Preencha o título e a mensagem.",true);return;}
 const rawLink=form.elements.mediaLink.value.trim(),link=muralLink(rawLink);
 if(rawLink&&!link){toast("Informe um link HTTPS válido.",true);return;}
 const id=muralEditing,scope=muralScope;
 const row=muralRows.find(item=>item.id===id);
 const date=form.elements.expires.value;
 const selectedFile=form.elements.attachment.files[0];
 const values={title,body,expiresAt:date?new Date(date+"T23:59:59.999"):null,
  pinned:Boolean(form.elements.pinned?.checked),status:e.submitter?.value==="draft"?"draft":"published",
  media:{color:form.elements.customColor.checked?form.elements.accent.value:"",link,
   file:form.elements.removeAttachment.checked?null:row?.media?.file||null}};
 if(selectedFile){
  muralBusy=true;
  try{values.media.file=await muralFileData(selectedFile);}
  catch(error){toast(error.message,true);return;}
  finally{muralBusy=false;}
 }
 if(scope===muralScope&&id===muralEditing)void submitMural(id,values);
},true);
document.addEventListener("click",e=>{
 const download=e.target.closest("[data-mural-download]");
 if(download){downloadMuralFile(download.dataset.muralDownload);return;}
 const button=e.target.closest("[data-mural-new],[data-mural-edit],[data-mural-withdraw],[data-mural-archive]");
 if(!button||!canManageMural())return;
 if(button.hasAttribute("data-mural-new")){fillMuralForm();return;}
 const row=muralRows.find(item=>item.id===(button.dataset.muralEdit||button.dataset.muralWithdraw||button.dataset.muralArchive));
 if(!row)return;
 if(button.dataset.muralEdit)fillMuralForm(row);
 else if(button.hasAttribute("data-mural-withdraw")){
  if(row.status==="published"&&(role==="admin"||row.author===user?.uid))
   void submitMural(row.id,{...row,expiresAt:muralDate(row),status:"draft"},"Recado retirado do mural e salvo como rascunho.");
 }
 else if(role==="admin"&&confirm("Arquivar este recado e retirá-lo do painel público?"))
  void submitMural(row.id,{...row,expiresAt:muralDate(row),status:"archived"});
});
setInterval(()=>{if(!admin&&muralRows.some(row=>muralDate(row)&&muralDate(row)<=new Date()))updateMural();},60000);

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
 const tabs=[["active","Jogos atuais"],["live","Ao vivo"],["schedule","Agenda"],["results","Resultados"],["teams","Equipes"],["standings","Classificação"],["fun","Diversão"],["news","Notícias"],...(!C.demo?[["gallery","Fotos"]]:[]),["edition","Campeonatos"],["following","Meu acompanhamento"]];
 const principal = new Set(["active","live","schedule","results"]);
 const tab = ([id,label]) => `<button type="button" data-public-area="${id}" class="${id===publicArea?"active":""}" ${id===publicArea?'aria-current="page"':""}>${label}</button>`;
 const sectionLabel = tabs.find(([id]) => id === publicArea)?.[1] || ({match:"Ficha da partida",search:"Resultados da busca"})[publicArea] || "Jogos";
 return `<nav aria-label="Conteúdo do painel público">
  <div class="public-navigation" aria-label="Jogos e resultados">${tabs.filter(([id]) => principal.has(id)).map(tab).join("")}</div>
  <div class="public-navigation" aria-label="Equipes e outros conteúdos">${tabs.filter(([id]) => !principal.has(id)).map(tab).join("")}</div>
 </nav><div id="publicHubContent"><h3 class="arena-public-current-section">${esc(sectionLabel)}</h3>${publicHubContent()}</div>${publicStatistics()}${publicSportSummary()}`;
}
const fanFavoriteKey = "arena-torcida-favorita-v1";
let favoriteTeam = "", favoriteBusy = false, favoriteCounts = null, favoriteCountsBusy = false;
try { favoriteTeam = localStorage.getItem(fanFavoriteKey) || ""; } catch {}
function fanFavoriteButton(id) {
 const chosen = favoriteTeam === id;
 return `<button type="button" data-fan-favorite="${esc(id)}" aria-pressed="${chosen}" ${favoriteBusy?"disabled":""}>${chosen?"★ Equipe favorita":"☆ Favoritar equipe"}</button>`;
}
function fanFavoriteResults() {
 if (favoriteCountsBusy) return "<p>Consultando favoritos…</p>";
 if (favoriteCounts === null) return "";
 return favoriteCounts.length ? table(["Equipe","Favoritos"],favoriteCounts.map(row=>tr([row.name,row.count])),false)
   : "<p>Nenhuma equipe recebeu favoritos ainda.</p>";
}
function fanFavoritePanel() {
 return C.demo ? "" : `<section class="card"><h2>Favoritas da torcida</h2><p>Consulte quantos visitantes escolheram cada equipe.</p><button type="button" data-fan-counts ${favoriteCountsBusy?"disabled":""}>${favoriteCounts===null?"Consultar favoritos":"Atualizar consulta"}</button><div id="fanFavoriteResults" aria-live="polite">${fanFavoriteResults()}</div></section>`;
}
document.addEventListener("click",async event=>{
 const button = event.target.closest("[data-fan-favorite],[data-fan-counts]");
 if(!button || !cloud || C.demo) return;
 if (button.hasAttribute("data-fan-favorite")) {
  if (admin || favoriteBusy) return;
  const id = button.dataset.fanFavorite;
  const next = favoriteTeam === id ? "" : id;
  favoriteBusy = true;
  button.disabled = true;
  try {
   await cloud.saveFanFavorite(next);
   favoriteTeam = next;
   try { localStorage.setItem(fanFavoriteKey,next); } catch {}
   toast(next ? "Equipe marcada como favorita." : "Favorito retirado.");
  } catch(error) { toast("Não foi possível salvar o favorito. Tente novamente.",true); }
  finally {
   favoriteBusy = false;
   for (const control of app.querySelectorAll("[data-fan-favorite]")) {
    const chosen = favoriteTeam === control.dataset.fanFavorite;
    control.setAttribute("aria-pressed",String(chosen));
    control.textContent = chosen ? "★ Equipe favorita" : "☆ Favoritar equipe";
    control.disabled = false;
   }
  }
 } else if (admin && ["admin","operator"].includes(role) && !favoriteCountsBusy) {
  const refresh = () => {
   const output = $("#fanFavoriteResults");
   if (output) output.innerHTML = fanFavoriteResults();
   const control = $("[data-fan-counts]");
   if (control) control.disabled = favoriteCountsBusy;
  };
  favoriteCountsBusy = true;
  refresh();
  try { favoriteCounts = await cloud.fanFavoriteCounts(); }
  catch(error) { toast("Não foi possível consultar os favoritos.",true); }
  finally { favoriteCountsBusy = false; refresh(); }
 }
});
const openPublicTeams = new Set();
const publicTeamProfiles = new Map();
const publicTeamProfileWatches = new Map();
const unavailablePublicRosters = new Set();
document.addEventListener("toggle", event => {
 const card = event.target;
 if (card.matches?.("details[data-compare-teams]") && card.isConnected) publicComparisonOpen = card.open;
 if (!card.matches?.("details[data-public-team]") || !card.isConnected) return;
 const id = card.dataset.publicTeam;
 if (card.open) {
  openPublicTeams.add(id);
  if (!cloud || C.demo || publicTeamProfileWatches.has(id)) return;
  const update = profile => {
   publicTeamProfiles.set(id,profile);
   if (!admin && publicArea === "teams" && openPublicTeams.has(id)) {
    const panel = [...app.querySelectorAll("[data-public-team]")].find(item=>item.dataset.publicTeam===id);
    const roster = panel?.querySelector("[data-public-team-roster]");
    if(roster) roster.innerHTML = publicTeamRoster(id);
   }
  };
  unavailablePublicRosters.delete(id);
  publicTeamProfileWatches.set(id,cloud.watchPublicTeamProfile(id,update,()=>{
   unavailablePublicRosters.add(id);
   update(null);
  }));
 } else {
  openPublicTeams.delete(id);
  publicTeamProfileWatches.get(id)?.();
  publicTeamProfileWatches.delete(id);
  publicTeamProfiles.delete(id);
 }
}, true);

function publicTeamRoster(id) {
 const profile = publicTeamProfiles.get(id);
 if (unavailablePublicRosters.has(id)) return '<p class="muted">Elenco indisponível no momento.</p>';
 if (!publicTeamProfiles.has(id) && !C.demo) return '<p class="muted">Consultando elenco publicado…</p>';
 if (!profile) return '<p class="muted">Elenco e técnico ainda não publicados pela organização.</p>';
 const athletes = Array.isArray(profile.athletes) ? profile.athletes : [];
 return `<h4>Técnico(a)</h4><p>${esc(profile.coach || "Não informado")}</p>
 <h4>Elenco publicado</h4>${athletes.length ? `<ul>${athletes.map(athlete=>`<li>${esc(athlete)}</li>`).join("")}</ul>` : '<p>Nenhum atleta publicado.</p>'}`;
}
const publicTeamTabs = new Map();
const publicComparison = ["", ""];
let publicComparisonOpen = false, publicComparisonGames = new Map();

function completedPublicTeamGame(game) {
 return ["Encerrada","Homologada"].includes(game.status);
}

function comparePublicTeams(byTeam) {
 const rows = publicComparison.map(id => {
  const games = (byTeam.get(id) || []).filter(completedPublicTeamGame);
  const results = games.map(game => {
   const scores = gameResult(game);
   return Math.sign((scores[0] - scores[1]) * (game.home === id ? 1 : -1));
  });
  return [name(id),games.length,...[1,0,-1].map(result=>results.filter(value=>value===result).length)];
 });
 if (!publicComparison.every(Boolean) || publicComparison[0] === publicComparison[1])
  return '<p class="muted">Escolha duas equipes diferentes.</p>';
 return table(["Equipe","Jogos concluídos","Vitórias","Empates","Derrotas"],rows.map(row=>tr(row)),false);
}

document.addEventListener("click", event => {
 const tab = event.target.closest("[data-public-team-tab]");
 const card = tab?.closest("[data-public-team]");
 if (!card || admin) return;
 publicTeamTabs.set(card.dataset.publicTeam,tab.dataset.publicTeamTab);
 for (const button of card.querySelectorAll("[data-public-team-tab]"))
  button.setAttribute("aria-pressed",String(button === tab));
 for (const panel of card.querySelectorAll("[data-public-team-panel]"))
  panel.hidden = panel.dataset.publicTeamPanel !== tab.dataset.publicTeamTab;
});
document.addEventListener("change", event => {
 const select = event.target.closest("[data-public-team-compare]");
 if (!select || admin) return;
 publicComparison[Number(select.dataset.publicTeamCompare)] = select.value;
 $("#public-team-comparison-output").innerHTML = comparePublicTeams(publicComparisonGames);
});

function publicTeamsPanel() {
 const byTeam = new Map();
 for (const game of state.matches) {
  if (game.testData || game.publicHidden || (publicFilter && game.sport !== publicFilter)) continue;
  for (const id of new Set([game.home,game.away].filter(Boolean))) {
   if (!byTeam.has(id)) byTeam.set(id,[]);
   byTeam.get(id).push(game);
  }
 }
 const teams = new Map(state.teams.filter(team => team.archived !== true && team.testData !== true).map(team => [team.id,team]));
 const ids = new Set(byTeam.keys());
 if (!publicEdition) for (const [id,team] of teams) {
  if (!publicFilter || team.sports?.includes(publicFilter)) ids.add(id);
 }
 const entries = [...ids].sort((a,b) => name(a).localeCompare(name(b),"pt-BR",{numeric:true}));
 for (const index of [0,1]) if (!ids.has(publicComparison[index])) publicComparison[index] = "";
 publicComparisonGames = byTeam;
 const comparison = entries.length > 1 ? `<details class="card" data-compare-teams ${publicComparisonOpen?"open":""}><summary>Comparar equipes</summary><p>Resultados concluídos na modalidade selecionada.</p><div class="formgrid">${publicComparison.map((selected,index)=>`<label>Equipe ${index + 1}<select data-public-team-compare="${index}"><option value="">Selecione</option>${entries.map(id=>`<option value="${esc(id)}" ${id===selected?"selected":""}>${esc(name(id))}</option>`).join("")}</select></label>`).join("")}</div><div id="public-team-comparison-output" aria-live="polite">${comparePublicTeams(byTeam)}</div></details>` : "";
 return `<section aria-label="Equipes"><h2>Equipes</h2>${comparison}<div class="grid public-team-grid">${entries.map(id => {
  const team = teams.get(id);
  const games = (byTeam.get(id) || []).slice().sort((a,b)=>String(b.date || "").localeCompare(String(a.date || "")));
  const sports = [...new Set([...(team?.sports || []),...games.map(game => game.sport).filter(Boolean)])].sort();
  const count = games.length ? `${games.length} ${games.length === 1 ? "partida" : "partidas"} nesta seleção` : "Aguardando primeira partida";
  const completed = games.filter(completedPublicTeamGame);
  const groups = [...new Set(games.map(game=>[game.competition,phaseLabel(game)].filter(Boolean).join(" · ")).filter(Boolean))];
  const venues = [...new Set(completed.map(game=>String(game.place || "").trim()).filter(Boolean))];
  const activeTab = publicTeamTabs.get(id) || "club";
  const panel = (key,html) => `<div data-public-team-panel="${key}" ${activeTab===key?"":"hidden"}>${html}</div>`;
  const list = (items,message) => items.length ? `<ul>${items.map(item=>`<li>${esc(item)}</li>`).join("")}</ul>` : `<p class="muted">${message}</p>`;
  return `<details class="card public-team-card" data-public-team="${esc(id)}" ${openPublicTeams.has(id)?"open":""}>
   <summary>${team?.badge ? badge(team) : ""}<span><strong>${esc(name(id))}</strong><small>${esc(count)}</small></span><span class="public-team-chevron" aria-hidden="true">⌄</span></summary>
   <div class="public-team-body">
   ${team ? `<div class="toolbar">${!C.demo?fanFavoriteButton(id):""}${publicFollowButton("team",id)}</div>` : ""}
   <div class="toolbar" role="group" aria-label="Detalhes da equipe">${[["club","Clube"],["roster","Elenco"],["groups","Competições e grupos"],["history","Jogos disputados"],["venues","Locais"]].map(([key,label])=>`<button type="button" data-public-team-tab="${key}" aria-pressed="${key===activeTab}">${label}</button>`).join("")}</div>
   ${panel("club",`<dl><div><dt>Sigla</dt><dd>${esc(team?.short || "Não informada")}</dd></div><div><dt>Modalidades</dt><dd>${esc(sports.join(" · ") || "A definir")}</dd></div><div><dt>Categoria</dt><dd>${esc(team?.category || "Não informada")}</dd></div></dl>`)}
   ${panel("roster",`<div data-public-team-roster>${publicTeamRoster(id)}</div>`)}
   ${panel("groups",list(groups,"Nenhuma competição ou grupo publicado."))}
   ${panel("venues",list(venues,"Nenhum local informado nos jogos disputados."))}
   ${panel("history",completed.length ? `<ul class="public-team-games">${completed.map(game => {
    const opponent = game.home === id ? game.away : game.home;
    return `<li><button type="button" data-public-dispute="${esc(game.id)}"><strong>${esc(name(game.home))} ${gameResult(game).join(" × ")} ${esc(name(game.away))}</strong><small>${esc(["Adversário: " + name(opponent),game.sport,game.date ? format(game.date) : "",game.place].filter(Boolean).join(" · "))}</small></button></li>`;
   }).join("")}</ul>` : '<p class="muted">Ainda não há jogos disputados nesta seleção.</p>')}
   </div></details>`;
 }).join("") || empty("Nenhuma equipe nesta seleção.")}</div></section>`;
}
function publicHubContent(){
 if(publicArea==="match")return publicMatchSheet();
 if(publicArea==="following")return publicFollowingView();
 if(publicArea==="edition")return publicEditionView();
 if(publicArea==="gallery")return '<div data-gallery-public-page><section class="card" data-gallery-message><h2>Galeria de participantes</h2><p class="muted">Nenhuma foto dispon&iacute;vel no momento.</p></section></div>';
 if(publicArea==="news")return publicNews();
 if(publicArea==="teams")return publicTeamsPanel();
 if(publicArea==="fun")return fanZone();
 if(publicArea==="standings")return standingsPanel()||empty("As disputas estarão disponíveis quando houver partidas publicadas.");
 return `${publicArea==="active"?'<p class="muted">Partidas encerradas, homologadas e canceladas ficam em <strong>Resultados</strong>.</p>':""}${publicArea==="search"?'<h3>Resultados da busca</h3>':""}<div id="publicMatches" class="grid">${publicMatches(publicFilter)}</div>`;
}
function publicNews(){
 return `<div class="arena-news-grid"><section class="card"><h2>Manchetes esportivas</h2><p>Agência Brasil · Esportes</p><arena-news>Carregando manchetes…</arena-news><a class="button" href="https://agenciabrasil.ebc.com.br/esportes" target="_blank" rel="noopener noreferrer">Ler na Agência Brasil</a></section><section class="card"><h2>Comunicados oficiais</h2><p>Programas e iniciativas do Ministério do Esporte.</p><a class="button" href="https://www.gov.br/esporte/pt-br/assuntos/noticias" target="_blank" rel="noopener noreferrer">Ler no Ministério do Esporte</a></section></div>`;
}
function googleSymbol(){return '<svg class="google-symbol" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.32 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.97-3.38.97-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.41 13.93a6 6 0 0 1 0-3.86V7.48H3.07a10 10 0 0 0 0 9.04l3.34-2.59Z"/><path fill="#EA4335" d="M12 5.95c1.47 0 2.78.5 3.82 1.5l2.86-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.48l3.34 2.59C7.2 7.7 9.4 5.95 12 5.95Z"/></svg>';}
document.addEventListener("click",e=>{
 if(admin)return;
 const dispute=e.target.closest("[data-public-dispute]");
 if(dispute){
  const match=state.matches.find(item=>item.id===dispute.dataset.publicDispute && !item.testData && !item.publicHidden);
  if(!match)return;
  publicArea=finalStatuses.includes(match.status)?"results":"active";
  publicFilter="";
  publicMatchQuery="";
  render();
  requestAnimationFrame(()=>scrollBelowPinnedCards(document.getElementById(`match-card-${match.id}`)));
  return;
 }
 const liveJump=e.target.closest("[data-public-live-jump]");
 if(liveJump){
  const match=state.matches.find(item=>item.id===liveJump.dataset.publicLiveJump);
  if(!match||!["Ao vivo","Pausada","Suspensa"].includes(match.status))return;
  publicArea=match.status==="Ao vivo"?"live":"active";
  render();
  requestAnimationFrame(()=>scrollBelowPinnedCards(document.getElementById(`match-card-${match.id}`)));
  return;
 }
 const area=e.target.closest("[data-public-area]");
 if(area){
  publicArea=area.dataset.publicArea;
  render();
  requestAnimationFrame(() => {
   const hub=document.getElementById("publicHubContent");
   const target=publicArea==="live"?hub?.querySelector(".match-card.is-live")||hub:hub;
   scrollBelowPinnedCards(target);
  });
  return;
 }
 const answer=e.target.closest("[data-sport-answer]");
 if(answer&&sportChallengeAnswer===""&&Number.isInteger(Number(answer.dataset.sportAnswer))&&Number(answer.dataset.sportAnswer)>=0&&Number(answer.dataset.sportAnswer)<currentSportChallenge().answers.length){sportChallengeAnswer=answer.dataset.sportAnswer;quizAttempts++;if(Number(sportChallengeAnswer)===currentSportChallenge().correct)quizHits++;const out=$("#publicHubContent");if(out)out.innerHTML=fanZone();return;}
 if(e.target.closest("[data-sport-next]")){sportChallengeIndex++;sportChallengeAnswer="";const out=$("#publicHubContent");if(out)out.innerHTML=fanZone();}
});

document.addEventListener("change",event=>{if(admin||!event.target.matches("[data-quiz-topic]"))return;quizTopic=event.target.value;sportChallengeIndex=0;sportChallengeAnswer="";quizHits=0;quizAttempts=0;const out=$("#publicHubContent");if(out)out.innerHTML=fanZone();});
document.addEventListener("click",event=>{if(admin||!event.target.closest("[data-quiz-restart]"))return;sportChallengeIndex=0;sportChallengeAnswer="";quizHits=0;quizAttempts=0;const out=$("#publicHubContent");if(out)out.innerHTML=fanZone();});

// 24 — Ficha da equipe. Dados atuais, partidas e lances têm escopos separados.
let teamProfileContext="";
let teamPlayerDraft=null;
function resetTeamProfileContext(){const current=(C.demo?"demo":user?.uid||"anônimo")+":"+role+":"+canManageRosters();if(current===teamProfileContext)return;teamProfileContext=current;teamPlayerDraft=null;teamFormVisible=false;teamEditorId="";selectedTeamId="";teamHistoryRows=[];teamHistoryLoaded=false;teamEventsKey="";teamProfileRequest++;teamProfileBusy=false;}
let teamGameScope="active";
let selectedTeamId="",teamProfileTab="data",teamProfileSport="",teamProfileChamp="",teamHistoryRows=[],teamHistoryLoaded=false,teamProfileBusy=false,teamEventsKey="",teamProfileRequest=0;
function teamSports(t){return [...new Set([...(t.sports||[]),...state.matches.filter(m=>[m.home,m.away].includes(t.id)).map(m=>m.sport)])].sort();}
function teamMatches(){return state.matches.filter(m=>[m.home,m.away].includes(selectedTeamId)&&(!teamProfileSport||m.sport===teamProfileSport)&&(!teamProfileChamp||(m.championshipId||"__unlinked__")===teamProfileChamp));}
function teamMatchKey(){return teamMatches().map(m=>m.id+":"+(m._revision||m.events?.length||0)).sort().join("|");}
function teamStatistics(matches,teamId){
 const groups=new Map();
 for(const m of matches){if(!["Encerrada","Homologada"].includes(m.status))continue;
  const score=gameResult(m),side=m.home===teamId?0:1;
  if(!Array.isArray(score)||score.length!==2||!score.every(n=>Number.isInteger(n)&&n>=0))continue;
  if(!groups.has(m.sport))groups.set(m.sport,{sport:m.sport,games:0,wins:0,draws:0,losses:0,for:0,against:0});
  const r=groups.get(m.sport),a=score[side],b=score[1-side];r.games++;r.for+=a;r.against+=b;if(a>b)r.wins++;else if(a===b)r.draws++;else r.losses++;
 }
 return [...groups.values()].sort((a,b)=>a.sport.localeCompare(b.sport,"pt-BR"));
}
function teamAthleteEvents(matches,teamId){
 const rows=new Map();
 for(const m of matches){if(m.status==="Cancelada")continue;const side=m.home===teamId?0:1;
  for(const e of m.events||[]){if(e.side!==side||!["ponto","cartão amarelo","cartão vermelho","falta"].includes(e.type))continue;
   const player=e.player||"",key=m.sport+":"+player;
   if(!rows.has(key))rows.set(key,{sport:m.sport,player:player?(m.roster||[]).find(p=>p.id===player)?.name||state.players.find(p=>p.id===player)?.name||player:"Sem atleta informado",points:0,yellow:0,red:0,fouls:0});
   const r=rows.get(key);if(e.type==="ponto")r.points+=Number(e.value)||0;if(e.type==="cartão amarelo")r.yellow+=e.correctionOf?-1:1;if(e.type==="cartão vermelho")r.red+=e.correctionOf?-1:1;if(e.type==="falta")r.fouls+=e.correctionOf?-1:1;
  }
 }
 return [...rows.values()];
}
function teamHistoryOutput(){
 if(!teamHistoryLoaded)return empty("Clique em Carregar histórico para consultar as alterações registradas da equipe e de seus jogadores.");
 const labels={name:"Nome",short:"Sigla",coach:"Técnico(a)",category:"Categoria",badge:"Escudo",sports:"Modalidades",archived:"Arquivada",team:"Equipe",number:"Número",position:"Posição",reserve:"Reserva"};
 return teamHistoryRows.map(r=>{
  const changes=Object.entries(labels).filter(([key])=>JSON.stringify(r.before?.[key]??null)!==JSON.stringify(r.after?.[key]??null)).map(([key,label])=>{
   const show=v=>key==="badge"?(v?"Imagem cadastrada":"Sem imagem"):Array.isArray(v)?v.join(", "):typeof v==="boolean"?(v?"Sim":"Não"):v??"—";
   return tr([label,show(r.before?.[key]),show(r.after?.[key])]);
  });
  return `<details class="event"><summary>${esc(r.entity==="teams"?"Equipe":"Jogador")} • ${esc(r.after?.name||r.before?.name||r.target)} • ${esc(r.detail?.type||"Alteração")} • ${esc(removedDate(r.at))}</summary><p>Responsável: ${esc(r.actor||"Não informado")}<br>Motivo/registro: ${esc(r.detail?.reason||r.detail?.text||"Não informado")}<br>ID: ${esc(r.ID||r.id||r.target)}</p>${table(["Campo","Antes","Depois"],changes)}</details>`;
 }).join("")||empty("Não há alterações registradas para esta equipe ou seu elenco nesta versão.");
}
document.addEventListener("click", async event => {
 const button = event.target.closest("[data-publish-team-profile]");
 if (!button || role !== "admin" || !cloud || C.demo) return;
 const id = button.dataset.publishTeamProfile;
 const team = state.teams.find(item=>item.id===id);
 const remove = button.hasAttribute("data-unpublish-team-profile");
 if (!team || (!remove && (team.archived || team.testData))) return;
 if (!confirm(remove ? "Retirar elenco e técnico da ficha pública?" : "Publicar os nomes de exibição dos jogadores e do técnico desta equipe para qualquer visitante? Confirme que a divulgação está autorizada.")) return;
 button.disabled = true;
 try {
  await cloud.publishPublicTeamProfile(id,remove ? null : {
   coach:String(team.coach || "").slice(0,120),
   athletes:[...new Set(state.players.filter(player=>player.team===id && !player.archived && !player.testData)
    .map(player=>String(player.name || "").trim().slice(0,120)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"))
  });
  toast(remove ? "Elenco e técnico retirados da ficha pública." : "Ficha pública atualizada.");
 } catch(error) { toast(error.message,true); }
 finally { button.disabled = false; }
});
function teamProfileView(){
 const t=state.teams.find(t=>t.id===selectedTeamId);if(!t||!canManageRosters()){selectedTeamId="";return empty("Equipe indisponível para esta conta.");}
 const roster=state.players.filter(p=>p.team===t.id).slice().sort(alphabetical),games=teamMatches();
 const tabs=[["data","Dados e técnico"],["roster","Jogadores"],["games","Jogos da equipe"],...(role==="admin"?[["stats","Estatísticas, cartões e faltas"],["history","Histórico de alterações"]]:[])];
 if(!tabs.some(([id])=>id===teamProfileTab))teamProfileTab="data";
 const modalities = teamSports(t);
 const championships=[...new Map(state.matches.filter(m=>[m.home,m.away].includes(t.id)).map(m=>[m.championshipId||"__unlinked__",m.championshipId?(m.competition||"Campeonato"):"Sem vínculo com campeonato"])).entries()];
 let content="";
 if(teamProfileTab==="data")content=`<section class="card"><h3>Cadastro atual</h3><dl class="account-details"><div><dt>Nome</dt><dd>${esc(t.name)}</dd></div><div><dt>Sigla</dt><dd>${esc(t.short||"Não informada")}</dd></div><div><dt>Técnico(a)</dt><dd>${esc(t.coach||"Não informado")}</dd></div><div><dt>Categoria</dt><dd>${esc(t.category||"Não informada")}</dd></div><div><dt>Responsável pela equipe</dt><dd>${esc(t.manager||"Não informado")}</dd></div><div><dt>Escola</dt><dd>${esc(t.school||"Não informada")}</dd></div><div><dt>Turma padrão da equipe</dt><dd>${esc(t.className||"Não informada")}</dd></div><div><dt>Modalidades cadastradas</dt><dd>${esc((t.sports||[]).join(", ")||"Ainda não informadas")}</dd></div><div><dt>Situação</dt><dd>${t.archived?"Arquivada":"Ativa"}</dd></div></dl><p class="muted">O cadastro atual não reescreve os elencos e técnicos congelados nas súmulas das partidas já criadas.</p><button type="button" data-profile-edit>Editar dados e modalidades</button>${role==="admin"?` <button type="button" data-profile-archive ${teamProfileBusy?"disabled":""}>${t.archived?"Reativar equipe":"Arquivar equipe"}</button><p class="muted">Arquivar preserva nome, jogadores, resultados e histórico. A equipe sai das opções de novos jogos e novos jogadores, e pode ser reativada.</p>`:""}</section>`;
 if(teamProfileTab==="roster")content=`<section class="card"><h3>Elenco atual • ${roster.length} jogador(es)</h3>${!t.archived?'<button type="button" data-profile-new-player>Adicionar jogador nesta equipe</button>':'<p>Reative a equipe antes de alterar o elenco.</p>'}${teamPlayerEditor(t)}${roster.length?table(["Nome","Número","Posição","Escalação","Ação"],roster.map(p=>tr([p.name,p.number,p.position,lineupLabel(p.reserve)]).replace("</tr>",`<td>${!t.archived?`<button type="button" data-profile-player="${esc(p.id)}">Editar jogador</button>${role==="admin"?` <button type="button" data-profile-remove-player="${esc(p.id)}">Remover do elenco</button>`:""}`:"—"}</td></tr>`))):empty("Nenhum jogador cadastrado nesta equipe.")}<p class="muted">Cartões, faltas e pontos são registrados na partida. Consulte Estatísticas para os lances dos jogos selecionados.</p></section>`;
 if(teamProfileTab==="games")content=`<section class="card"><h3>Jogos da equipe</h3>${matchScopeButtons("team",teamGameScope)}<p class="muted">Finalizadas inclui encerradas, homologadas e canceladas. Os dados e as súmulas permanecem salvos.</p></section><div class="grid">${scopeMatches(games,teamGameScope).map(m=>matchCard(m,true)).join("")||empty("Nenhuma partida corresponde a esta equipe e aos filtros.")}</div>${role!=="admin"?'<p>Esta conta vê somente suas partidas atribuídas.</p>':""}`;
 if(teamProfileTab==="stats"){
  const stats=teamStatistics(games,t.id),ready=C.demo||teamEventsKey===teamMatchKey(),events=ready?teamAthleteEvents(games,t.id):[];
  content=`<section class="card"><h3>Resultados por modalidade</h3><p>Somente partidas encerradas ou homologadas. No vôlei, o resultado conta sets; nas demais modalidades, o placar. As modalidades não são somadas entre si.</p>${stats.length?table(["Modalidade","Jogos","Vitórias","Empates","Derrotas","A favor","Contra"],stats.map(r=>tr([r.sport,r.games,r.wins,r.draws,r.losses,r.for,r.against]))):empty("Ainda não há partidas concluídas nesta seleção.")}</section><section class="card"><h3>Jogadores, cartões e faltas</h3><p>Lances dos jogos selecionados, incluindo jogos em andamento e excluindo cancelados. Pontos/gols dos lances consideram os estornos registrados. Lances sem atleta ficam em uma linha própria.</p>${!C.demo?`<button type="button" data-profile-events ${teamProfileBusy?"disabled":""}>${teamProfileBusy?"Carregando…":"Carregar / atualizar lances"}</button>`:""}${ready?(events.length?table(["Modalidade","Jogador","Pontos/gols dos lances","Amarelos","Vermelhos","Faltas"],events.map(r=>tr([r.sport,r.player,r.points,r.yellow,r.red,r.fouls]))):empty("Nenhum lance correspondente carregado.")):empty("Carregue os lances para consultar cartões, faltas e pontuação individual.")}</section>`;
 }
 if(teamProfileTab==="history")content=`<section class="card"><h3>Alterações da equipe e elenco</h3><button type="button" data-profile-history ${teamProfileBusy?"disabled":""}>${teamProfileBusy?"Consultando…":"Carregar / atualizar histórico"}</button><p class="muted">Consulta sob demanda, exclusiva do administrador principal. Datas em horário de Brasília.</p>${teamHistoryOutput()}</section>`;
 return `<section class="card team-profile-heading"><button type="button" data-profile-back>← Voltar às equipes</button><div class="team-profile-title">${badge(t)}<div><span class="tag">FICHA DA EQUIPE • ${t.archived?"ARQUIVADA":"ATIVA"}</span><h2>${esc(t.name)}</h2><p><strong>Modalidades:</strong> ${esc(modalities.join(" · ") || "Não informadas")}</p><p><strong>Turma:</strong> ${esc(t.className?.trim() || "Não informada")}</p><p><strong>Técnico(a):</strong> ${esc(t.coach||"Não informado")}</p></div></div><nav aria-label="Ficha da equipe">${tabs.map(([id,label])=>`<button type="button" data-profile-tab="${id}" class="${id===teamProfileTab?"active":""}" aria-pressed="${id===teamProfileTab}">${label}</button>`).join("")}</nav>${["games","stats"].includes(teamProfileTab)?`<div class="formgrid"><label>Modalidade na ficha<select data-profile-sport><option value="">Todas as modalidades</option>${D.SPORTS.map(s=>`<option ${s===teamProfileSport?"selected":""}>${esc(s)}</option>`).join("")}</select></label><label>Campeonato / temporada<select data-profile-champ><option value="">Todos os campeonatos</option>${championships.map(([id,label])=>`<option value="${esc(id)}" ${id===teamProfileChamp?"selected":""}>${esc(label)}</option>`).join("")}</select></label></div>`:""}<div class="team-profile-content">${content}</div>${role==="admin"&&!C.demo&&teamProfileTab==="roster"?`<section class="card"><h3>Ficha pública da equipe</h3><p>Publique os nomes de exibição autorizados. Atualize a ficha se o elenco ou o técnico mudar.</p><div class="toolbar"><button type="button" data-publish-team-profile="${esc(t.id)}" ${t.archived?"disabled":""}>Publicar ou atualizar elenco e técnico</button><button type="button" data-publish-team-profile="${esc(t.id)}" data-unpublish-team-profile>Retirar elenco e técnico</button></div></section>`:""}</section>`;
}
function openTeamEditor(id){
 if(!canManageRosters())return;const t=state.teams.find(t=>t.id===id);if(!t)return;
 selectedTeamId="";teamFormVisible=true;teamEditorId=id;teamProfileBusy=false;teamProfileRequest++;section="teams";render();const f=$("#team");if(!f)return;
 for(const key of ["name","short","coach","category","school","className","manager"]){f.elements[key].value=t[key]||"";}f.elements.recordId.value=t.id;
 for(const o of f.elements.sports.options)o.selected=(t.sports||[]).includes(o.value);
 setBadgeDraft(t.badge||"");f.scrollIntoView({block:"start"});f.elements.name.focus({preventScroll:true});toast("Altere os dados e clique em Salvar equipe.");
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-team-profile],[data-profile-back],[data-profile-tab],[data-profile-edit],[data-profile-archive],[data-profile-new-player],[data-profile-player],[data-profile-remove-player],[data-profile-events],[data-profile-history]");if(!b)return;
 try{
  if(!canManageRosters())throw Error("Conta sem acesso aos cadastros.");
  if(b.dataset.teamProfile){teamProfileBusy=false;selectedTeamId=b.dataset.teamProfile;teamGameScope=b.hasAttribute("data-team-count-link")&&b.dataset.initialTeamTab==="games"?"all":"active";teamProfileTab=["roster","games"].includes(b.dataset.initialTeamTab)?b.dataset.initialTeamTab:"data";teamProfileSport="";teamProfileChamp="";teamHistoryRows=[];teamHistoryLoaded=false;teamEventsKey="";teamProfileRequest++;section="teams";teamPlayerDraft=state.players.find(player=>player.id===b.dataset.participantPlayer&&player.team===selectedTeamId)||null;render();if(teamPlayerDraft)$("#team-player")?.scrollIntoView({block:"center"});return;}
  if(b.hasAttribute("data-profile-back")){teamPlayerDraft=null;teamFormVisible=false;teamEditorId="";selectedTeamId="";teamProfileBusy=false;teamProfileRequest++;render();return;}
  if(b.dataset.profileTab){if(["stats","history"].includes(b.dataset.profileTab)&&role!=="admin")return;teamProfileTab=b.dataset.profileTab;teamPlayerDraft=null;render();return;}
  if(b.hasAttribute("data-profile-edit")){openTeamEditor(selectedTeamId);return;}
  const teamId=b.dataset.profileArchive || selectedTeamId,t=state.teams.find(t=>t.id===teamId);if(!t)return;
  if(b.hasAttribute("data-profile-archive")){
   if(role!=="admin")throw Error("Exclusivo do administrador principal.");
   const reason=prompt((t.archived?"Motivo para reativar ":"Motivo para arquivar ")+t.name+" (5 a 500 caracteres):");if(reason===null)return;
   await dispatch({type:"teamArchive",teamId,archived:!t.archived,reason});teamHistoryLoaded=false;return;
  }
  if(b.dataset.profileRemovePlayer){
   if(role!=="admin"||t.archived)throw Error("Somente o administrador pode remover jogadores de equipes ativas.");
   const player=state.players.find(p=>p.id===b.dataset.profileRemovePlayer&&p.team===teamId);
   if(!player)throw Error("Jogador não encontrado nesta equipe.");
   const reason=prompt("Motivo para remover "+player.name+" do elenco (5 a 500 caracteres). Os jogos já cadastrados mantêm seus elencos.");
   if(reason===null)return;
   await dispatch({type:"playerArchive",playerId:player.id,teamId,reason});
   teamPlayerDraft=null;teamHistoryLoaded=false;render();
   return;
  }
  if(b.hasAttribute("data-profile-new-player")||b.dataset.profilePlayer){
   if(t.archived)throw Error("Reative a equipe antes de alterar seu elenco.");
   const player=b.dataset.profilePlayer?state.players.find(p=>p.id===b.dataset.profilePlayer&&p.team===teamId):null;
   if(b.dataset.profilePlayer&&!player)throw Error("Jogador não encontrado nesta equipe.");
   teamPlayerDraft=player?{...player}:{name:"",number:"",position:"",reserve:null};
   teamProfileTab="roster";render();$("#team-player")?.scrollIntoView({block:"center"});$("#team-player")?.elements.name.focus({preventScroll:true});return;
  }
  if(role!=="admin"||teamProfileBusy)return;
  const request=++teamProfileRequest;teamProfileBusy=true;refresh();
  try{
   if(b.hasAttribute("data-profile-history")){
    const rows=C.demo?(state.teamLocalAudit||[]).filter(r=>(r.entity==="teams"&&r.target===teamId)||(r.entity==="players"&&(r.before?.team===teamId||r.after?.team===teamId))).slice().reverse():await cloud.teamHistory(teamId);
    if(request!==teamProfileRequest||role!=="admin"||selectedTeamId!==teamId)return;teamHistoryRows=rows;teamHistoryLoaded=true;
   }else{const fingerprint=teamMatchKey();if(!C.demo)await cloud.loadHistory(teamMatches().map(m=>m.id));if(request===teamProfileRequest&&role==="admin"&&selectedTeamId===teamId)teamEventsKey=fingerprint;}
  }finally{if(request===teamProfileRequest){teamProfileBusy=false;render();}}
 }catch(error){teamProfileBusy=false;toast(error.message,true);render();}
});
document.addEventListener("change",e=>{if(!canManageRosters())return;if(e.target.hasAttribute("data-profile-sport")){teamProfileSport=e.target.value;render();}if(e.target.hasAttribute("data-profile-champ")){teamProfileChamp=e.target.value;render();}});

function teamRegistrationView(){return `<div class="card"><h3>Dados do cadastro</h3><form id="team"><input name="recordId" type="hidden"><div class="formgrid">${field("Nome da equipe", "name", "text", 'required maxlength="150"')}${field("Sigla", "short", "text", 'maxlength="12"')}${field("Técnico(a)", "coach")}${field("Categoria", "category")}${field("Escola", "school", "text", 'maxlength="150"')}${field("Turma padrão da equipe", "className", "text", 'maxlength="150"')}${field("Responsável pela equipe", "manager", "text", 'maxlength="150"')}<label>Modalidades da equipe (Ctrl+clique para várias)<select name="sports" multiple size="6">${D.SPORTS.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select><small>Cadastro da equipe. Não altera a modalidade das partidas existentes.</small></label><input name="badge" type="hidden"><label>Imagem do escudo / bandeira<input id="badgeFile" type="file" accept="image/png,image/jpeg,image/webp"><small>Escolha uma imagem do computador. O painel reduz seu tamanho automaticamente.</small></label><label>Ou endereço HTTPS da imagem<input name="badgeURL" type="url" placeholder="https://..."></label><div class="logo-preview" id="badgePreview">${badge({ name: "Time", short: "TIME", badge: "" })}<button type="button" data-remove-badge>Remover imagem</button></div></div><button class="primary">Salvar equipe</button> <button type="button" data-section="imports">Importar equipes</button></form></div>`;}
// 25 — Navegação clara. Lista primeiro; formulários somente ao cadastrar/editar.
let teamFormVisible=false,teamEditorId="";
function teamDirectoryCard(t){
 const roster=state.players.filter(p=>p.team===t.id);
 const title=t.name?.trim() || "Equipe sem nome cadastrado";
 const rosterClasses=[...new Set(roster.map(p=>p.className?.trim()).filter(Boolean))]
  .sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true}));
 const teamClass=t.className?.trim();
 const fields=[
  [teamClass ? "Turma da equipe" : "Turma no elenco",teamClass || rosterClasses.join(" • ") || "Não informada"],
  ["Escola",t.school || "Não informada"],
  ["Responsável",t.manager || "Não informado"],
  ["Técnico(a)",t.coach || "Não informado"],
  ["Categoria",t.category || "Não informada"],
  ["Modalidades",teamSports(t).join(" • ") || "Não informadas"]
 ];
 const summary=fields.map(([label,value])=>`<div><strong>${label}:</strong> ${esc(value)}</div>`).join("");
 const games=state.matches.filter(m=>[m.home,m.away].includes(t.id)).length;
 return `<article class="card team-directory-card"><div class="team-directory-title">${badge({...t,name:title})}<span class="status">${t.archived?"Arquivada":"Ativa"}</span></div><h3>${esc(title)}${t.short?.trim()?` <small class="muted">(${esc(t.short.trim())})</small>`:""}</h3><div class="muted">${summary}</div><div class="toolbar team-card-counts" aria-label="Totais de ${esc(title)}">
 <button type="button" data-team-profile="${esc(t.id)}" data-initial-team-tab="roster" data-team-count-link aria-label="Ver ${roster.length} jogadores de ${esc(title)}">${roster.length} ${roster.length===1?"jogador":"jogadores"}</button>
 <button type="button" data-team-profile="${esc(t.id)}" data-initial-team-tab="games" data-team-count-link aria-label="Ver ${games} partidas de ${esc(title)}">${games} ${games===1?"partida":"partidas"}</button>
 </div><div class="toolbar"><button type="button" class="primary" data-team-profile="${esc(t.id)}">Ver dados da equipe</button>${recordTrashButton("teams", t.id)}<details style="width:100%"><summary>Mais ações</summary><div class="toolbar" style="margin-top:8px"><button type="button" data-team-profile="${esc(t.id)}" data-initial-team-tab="roster">Jogadores</button><button type="button" data-team-profile="${esc(t.id)}" data-initial-team-tab="games">Jogos</button><button type="button" data-edit-team="${esc(t.id)}">Editar cadastro</button> ${role==="admin" ? `<button type="button" data-profile-archive="${esc(t.id)}">${t.archived?"Reativar equipe":"Arquivar equipe"}</button>` : ""}</div></details></div></article>`;
}
const participantColumns = [
  ["team", "Equipe"], ["player", "Participante"], ["number", "Nº"], ["position", "Posição"],
  ["lineup", "Escalação"], ["school", "Escola"], ["className", "Turma"],
  ["manager", "Responsável"], ["coach", "Técnico(a)"], ["championship", "Campeonato"],
  ["sport", "Modalidade"], ["phase", "Fase"], ["group", "Grupo / chave"], ["round", "Rodada"]
];

function participantRows() {
  const active = record => record.testData !== true;
  const championships = new Map(state.championships.filter(active).map(c => [c.id, c]));
  const phases = new Map((state.matchPhases || []).map(p => [p.id, p]));
  const entries = new Map();
  for (const match of state.matches.filter(active)) {
    if (match.status === "Cancelada") continue;
    const championship = championships.get(match.championshipId);
    const info = phases.get(match.id);
    const phase = info?.championshipId === match.championshipId ? info : null;
    const entry = {
      championship: championship ? championshipTitle(championship) : match.competition || "Partida avulsa",
      championshipKey: match.championshipId || match.competition || "",
      sport: match.sport || "", phase: phase?.phase || "", group: phase?.group || "", round: phase?.round || ""
    };
    for (const id of [match.home, match.away]) {
      if (!entries.has(id)) entries.set(id, new Map());
      entries.get(id).set(JSON.stringify(Object.values(entry)), entry);
    }
  }
  const rosters = new Map();
  for (const player of state.players.filter(active)) {
    if (!rosters.has(player.team)) rosters.set(player.team, []);
    rosters.get(player.team).push(player);
  }
  return state.teams.filter(active).flatMap(team => {
    const players = rosters.get(team.id) || [null];
    const contexts = entries.has(team.id) ? [...entries.get(team.id).values()] : [{}];
    return contexts.flatMap(entry => players.map(player => ({
      ...entry, teamId: team.id, team: team.name, player: player?.name || "", playerId: player?.id || "", archived: team.archived,
      number: player?.number || "", position: player?.position || "",
      lineup: player ? lineupLabel(player.reserve) : "",
      school: team.school || "", className: player?.className || team.className || "",
      manager: team.manager || "", coach: team.coach || ""
    })));
  });
}

const participantFilters = [
  ["championshipKey", "Campeonato"], ["sport", "Modalidade"], ["group", "Grupo / chave"],
  ["teamId", "Equipe"], ["school", "Escola"], ["className", "Turma"]
];
function participantOptionLabel(row, key) {
  return row[{championshipKey: "championship", teamId: "team"}[key] || key] || "Sem informação";
}
function participantFilterRows(rows, form) {
  const filters = new FormData(form);
  const query = searchText(String(filters.get("query") || "").trim());
  const sort = String(filters.get("groupBy") || "teamId");
  const direction = filters.get("order") === "za" ? -1 : 1;
  const groupLabel = row => participantOptionLabel(row, sort);
  const compare = (a,b) => String(a || "").localeCompare(String(b || ""), "pt-BR", { numeric: true });
  return rows.filter(row => participantFilters.every(([key]) => {
    const selected = filters.get(key);
    return !selected || (row[key] || "—") === selected;
  }) && matchesSearch(query,[participantColumns.map(([key])=>row[key]),teamSearchFields(team(row.teamId))]))
    .sort((a,b) => compare(groupLabel(a), groupLabel(b)) || compare(a[sort],b[sort])
      || direction * compare(a.player,b.player) || compare(a.team,b.team) || compare(a.championship,b.championship));
}
function participantTable(rows, groupBy, editable) {
  if (!rows.length) return empty("Nenhum cadastro para os filtros escolhidos.");
  const groups = new Map();
  for (const row of rows) {
    const key = row[groupBy] || "—";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const headers = participantColumns.map(([,label]) => label);
  if (editable) headers.push("Ações");
  return [...groups.values()].map(group => {
    const body = group.map(row => {
      const cells = participantColumns.map(([key]) => row[key] || (key === "player" ? "Sem jogador cadastrado" : "—"));
      if (!editable) return tr(cells);
      const actions = `<button type="button" data-team-profile="${esc(row.teamId)}" data-initial-team-tab="roster">Ver elenco</button> ${row.playerId && !row.archived ? `<button type="button" data-team-profile="${esc(row.teamId)}" data-initial-team-tab="roster" data-participant-player="${esc(row.playerId)}">Editar jogador</button>` : ""} <button type="button" data-edit-team="${esc(row.teamId)}">Editar equipe</button>`;
      return tr(cells).replace(/<\/tr>$/, `<td>${actions}</td></tr>`);
    });
    return `<section><h3>${esc(participantOptionLabel(group[0], groupBy))}</h3>${table(headers,body,false)}</section>`;
  }).join("");
}
function participantDirectory() {
  if (!canManageRosters()) return "";
  return `<details class="card" id="participant-directory"><summary>Conferência de equipes e participantes</summary>
    <p>Os campeonatos, grupos e chaves vêm das partidas disponíveis para a sua conta. O relatório usa o elenco atual de cada equipe. Para conferir quem estava inscrito em uma partida específica, consulte a súmula.</p>
    <form data-participant-filters>
      <div class="formgrid">
        <label>Buscar<input name="query" type="search" placeholder="Nome, técnico ou responsável"></label>
        ${participantFilters.map(([key,label]) => `<label>${label}<select name="${key}"><option value="">Todos</option></select></label>`).join("")}
        <label>Ordem dos jogadores<select name="order"><option value="az">A–Z</option><option value="za">Z–A</option></select></label>
        <label>Agrupar por<select name="groupBy">${[participantFilters[3], ...participantFilters.filter(([key]) => key !== "teamId")].map(([key,label]) => `<option value="${key}">${label}</option>`).join("")}</select></label>
      </div>
      <div class="toolbar"><button type="submit">Filtrar</button><button type="button" data-participant-export="print">Visualizar / imprimir PDF</button><button type="button" data-participant-export="csv">Baixar planilha (CSV)</button></div>
    </form>
    <div data-participant-results></div></details>`;
}
function refreshParticipantDirectory(directory) {
  const all = participantRows();
  const form = directory.querySelector("form");
  for (const [key] of participantFilters) {
    const select = form.elements[key], selected = select.value;
    const options = new Map(all.map(row => [row[key] || "—", participantOptionLabel(row,key)]));
    select.replaceChildren(new Option("Todos",""), ...[...options].sort((a,b) => a[1].localeCompare(b[1],"pt-BR")).map(([value,label]) => new Option(label,value)));
    if (options.has(selected)) select.value = selected;
  }
  const rows = participantFilterRows(all,form);
  directory.querySelector("[data-participant-results]").innerHTML = participantTable(rows,form.elements.groupBy.value,true);
  return rows;
}
document.addEventListener("toggle", event => {
  if (event.target.id === "participant-directory" && event.target.open && canManageRosters())
    refreshParticipantDirectory(event.target);
}, true);
document.addEventListener("submit", event => {
  if (!event.target.matches("[data-participant-filters]")) return;
  event.preventDefault();
  if (canManageRosters()) refreshParticipantDirectory(event.target.closest("details"));
});
document.addEventListener("click", event => {
  const button = event.target.closest("[data-participant-export]");
  if (!button || !canManageRosters()) return;
  const form = button.closest("form");
  const rows = refreshParticipantDirectory(form.closest("details"));
  if (!rows.length) return toast("Nenhum cadastro para exportar.", true);
  if (button.dataset.participantExport === "csv") {
    const cell = value => {
      const text = String(value || "");
      const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"','""') + '"';
    };
    const lines = [participantColumns.map(([,label]) => cell(label)), ...rows.map(row => participantColumns.map(([key]) => cell(row[key])))];
    download("arena-equipes-e-participantes.csv", "\ufeff" + lines.map(line => line.join(";")).join("\r\n"), "text/csv;charset=utf-8");
    return;
  }
  const sheet = window.open("", "_blank");
  if (!sheet) return toast("Permita a abertura da prévia de impressão.", true);
  sheet.opener = null;
  sheet.document.write(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Equipes e participantes</title>
    <style>@page{size:A4 landscape;margin:10mm}body{font:12px Arial;color:#172b36}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #bbb;padding:4px;overflow-wrap:anywhere}tr{break-inside:avoid}thead{display:table-header-group}h3{break-after:avoid}@media print{button{display:none}}</style>
    <button type="button" id="print">Imprimir / salvar em PDF</button><h1>Equipes e participantes</h1><p>Elencos atuais e partidas disponíveis para a conta.</p>${participantTable(rows,form.elements.groupBy.value,false)}</html>`);
  sheet.document.close();
  sheet.document.getElementById("print").onclick = () => sheet.print();
});

function coachingStaffView() {
 const teams = [...state.teams].filter(team=>!team.archived && !team.testData).sort(alphabetical);
 const rows = teams.map(team=>`<tr><td>${esc(team.name)}</td><td>${esc(team.coach || "A definir")}</td><td>${esc(team.category || "—")}</td><td>${esc(teamSports(team).join(" · ") || "—")}</td><td><button type="button" data-edit-team="${esc(team.id)}" data-coaching-edit>${team.coach ? "Editar técnico(a)" : "Vincular técnico(a)"}</button></td></tr>`);
 return `<section class="card"><h2>Técnicos por equipe</h2><p>Selecione a equipe para cadastrar ou atualizar seu técnico.</p>${rows.length ? table(["Equipe","Técnico(a)","Categoria","Modalidades","Ação"],rows) : empty("Cadastre uma equipe para vincular o técnico.")}</section>`;
}
let syncingPublicTeamSports = false;
document.addEventListener("click",async event=>{
 const button = event.target.closest("[data-sync-public-team-sports]");
 if (!button || role !== "admin" || !cloud || C.demo || syncingPublicTeamSports) return;
 syncingPublicTeamSports = true;
 button.disabled = true;
 try {
  const count = await cloud.syncPublishedTeamSports();
  toast(count ? `${count} equipe(s) atualizada(s) no painel público.` : "As modalidades públicas já estão atualizadas.");
 } catch (error) { toast(error.message,true); }
 finally { syncingPublicTeamSports = false; button.disabled = false; }
});
function teamsDirectoryView(){
 if(teamFormVisible)return `<div class="sectionhead"><h2>${teamEditorId?"Editar equipe":"Nova equipe"}</h2><button type="button" data-team-form-back>← Voltar à lista de equipes</button></div>${teamRegistrationView()}`;
 return listPanel("teams");
}
let arenaPreviousPage = "overview";
let arenaCurrentPage = "overview";
let arenaPageAccount = "";
function arenaPageControls() {
 const account = (C.demo ? "treino" : user?.uid || "") + ":" + role;
 if (account !== arenaPageAccount) {
  arenaPageAccount = account;
  arenaCurrentPage = "overview";
  arenaPreviousPage = "overview";
 }
 if (section !== arenaCurrentPage) {
  arenaPreviousPage = arenaCurrentPage;
  arenaCurrentPage = section;
 }
 const detailBack = section === "players" && playerFormOpen ? 'data-player-form="back"' : section === "championships" && (championshipFormOpen || editedChampionshipId) ? "data-back-championships" : isOperationSection() && selected ? "data-back"
  : section === "teams" && (teamFormVisible || selectedTeamId) ? "data-profile-back" : "";
 return `<nav class="toolbar arena-page-actions noprint" aria-label="Atalhos da tela">
  ${section !== "overview" ? `<button type="button" class="arena-icon-action" ${detailBack || `data-section="${arenaPreviousPage}"`}>${arenaIcon("collapse")} Voltar</button><button type="button" class="primary arena-icon-action" data-section="overview">${arenaIcon("overview")} Início</button>` : ""}
 </nav>`;
}
function relatedArenaScreens() {
 const group = workspaceDefinitions.find(item => item.sections.includes(section));
 if (!group || section === "overview" || (isOperationSection() && selected)) return "";
 const crossLinks = {
  games:["teams","championships","reportCenter"],
  records:["championships","createMatch"],
  championships:["teams","createMatch","reportCenter"],
  reports:["matches","teams","certificates"],
  documents:["registrationSheets","credentials","reportCenter"],
  credentials:["registrationSheets","certificates"],
 };
 const allowed = new Set(workspaceDefinitions.flatMap(allowedWorkspaceSections));
 const links = [...new Set([...group.sections,...(crossLinks[group.id] || [])])]
  .filter(id => id !== section && id !== "overview" && allowed.has(id) && navigationDescriptions[id]);
 return links.length ? `<nav class="toolbar arena-related-screens noprint" aria-label="Telas relacionadas"><strong>Telas relacionadas</strong>${links.map(id=>`<button type="button" class="arena-icon-action" data-section="${id}">${arenaSectionIcon(id)}${esc(navigationDescriptions[id].label)}</button>`).join("")}</nav>` : "";
}
function locationTrail(){
 const labels={overview:"Visão geral",matches:"Acompanhar jogos",championships:"Campeonatos",standings:"Classificação",teams:"Equipes",players:"Jogadores",imports:"Importar",documentation:"Guias",matchSheets:"Súmulas",reports:"Relatórios esportivos",auditReports:"Relatório geral",certificates:"Certificados",monitor:"Operadores e partidas",users:"Usuários e permissões",settings:"Configurações",cleanup:"Limpeza de testes",testData:"Lixeira de registros",credentials:"Credenciais de eventos",account:"Minha conta"};
 if(["account","profiles","preferences","settings"].includes(section))return '<nav class="location-trail" aria-label="Localização atual"><span>Você está em:</span><strong>'+esc(labels[section]||navigationDescriptions[section]?.label||"Minha conta")+'</strong></nav>';
 const group=workspaceDefinitions.find(g=>g.sections.includes(section));
 const profile=section==="teams"&&selectedTeamId?state.teams.find(t=>t.id===selectedTeamId):null;
 const tabs={data:"Dados e técnico",roster:"Jogadores",games:"Jogos da equipe",stats:"Estatísticas, cartões e faltas",history:"Histórico de alterações"};
 return `<nav class="location-trail noprint" data-custom-area="location" aria-label="Localização atual">${gameBarSettingsButton("location")}<button type="button" data-section="overview" aria-label="Início">${arenaIcon("overview")}</button><span>Você está em:</span>${group?`<button type="button" data-workspace="${group.id}">${group.title}</button><span aria-hidden="true">›</span>`:""}${profile||section==="teams"&&teamFormVisible?'<button type="button" data-team-form-back>Equipes</button>':`<strong>${esc(labels[section]||navigationDescriptions[section]?.label||section)}</strong>`}${profile?`<span aria-hidden="true">›</span><span>${esc(profile.name)}</span><span aria-hidden="true">›</span><strong>${esc(tabs[teamProfileTab]||"Dados e técnico")}</strong>`:section==="teams"&&teamFormVisible?`<span aria-hidden="true">›</span><strong>${teamEditorId?"Editar equipe":"Nova equipe"}</strong>`:""}</nav>`;
}
document.addEventListener("click",e=>{
 if(!e.target.closest("[data-new-team-form],[data-team-form-back]"))return;
 if(!canManageRosters())return;
 selectedTeamId="";teamProfileBusy=false;teamProfileRequest++;teamEditorId="";
 teamFormVisible=!!e.target.closest("[data-new-team-form]");section="teams";render();
 if(teamFormVisible){$("#team")?.scrollIntoView({block:"start"});$("#team")?.elements.name.focus({preventScroll:true});}
});

// 26 — Editor do elenco dentro da equipe. Usa a mesma gravação e auditoria dos cadastros.
function teamPlayerEditor(t){
 if(!teamPlayerDraft||t.archived)return "";
 const p=teamPlayerDraft,v=k=>esc(p[k]||"");
 return `<section class="team-player-editor" aria-labelledby="teamPlayerTitle"><h4 id="teamPlayerTitle">${p.id?"Editar jogador":"Novo jogador"} • ${esc(t.name)}</h4><form id="team-player"><div class="formgrid"><label>Nome do jogador<input name="name" required maxlength="150" value="${v("name")}" autocomplete="off"></label><label>Número da camisa<input name="number" maxlength="8" value="${v("number")}"></label><label>Posição (opcional)<input name="position" maxlength="50" value="${v("position")}" placeholder="Ex.: goleiro, zagueiro, atacante"></label><label>Turma do jogador (opcional)<input name="className" maxlength="150" value="${v("className")}"></label>${lineupField("Escalação no cadastro", p.reserve)}</div><p class="muted">Salva no elenco atual de ${esc(t.name)}. Não altera jogadores ou escalações das súmulas já criadas. O administrador principal pode consultar a alteração em Histórico de alterações.</p><div class="toolbar"><button class="primary">${p.id?"Salvar alterações do jogador":"Salvar jogador nesta equipe"}</button><button type="button" data-player-editor-cancel>Cancelar edição</button>${role==="admin"&&p.id&&!C.demo?`<button type="button" data-image-record="${esc(p.id)}">Uso de imagem</button>`:""}</div></form></section>`;
}
document.addEventListener("click",e=>{if(e.target.closest("[data-player-editor-cancel]")){teamPlayerDraft=null;render();}});

// 27 — Operação guiada. A transição para Ao vivo já inicia o relógio no modelo auditado.
// Se o jogo já estiver Ao vivo, o atalho envia apenas a ação de iniciar o relógio.
let guidedStartBusy=false;
function matchStartGuide(m){
 const ended=["Encerrada","Homologada","Cancelada"].includes(m.status),running=!!m.clock?.running,live=m.status==="Ao vivo";
 const label=live?(running?"Jogo ao vivo e relógio em andamento":"Jogo ao vivo • relógio parado"):ended?"Partida "+m.status.toLowerCase():["Pausada","Suspensa"].includes(m.status)?"Partida interrompida":"Prepare o início da partida";
 return `<section class="card match-guide"><span class="tag">MESA DE OPERAÇÃO</span><h3 data-clock-guide-label>${label}</h3><p>${ended?(role==="admin" && m.status!=="Cancelada" ? "Confira a súmula e o histórico. Para registrar novos lances, reabra a partida com um motivo." : "Confira o resultado e o histórico da partida."):running?"Use os botões de pontuação para registrar os lances. Pausar o jogo também para o cronômetro.":"Confira as equipes e a etapa. Você pode configurar o tempo antes de começar ou usar o relógio atual."}</p>${!ended?`<div class="toolbar">${!running?`<button type="button" class="primary" data-guided-start ${guidedStartBusy?"disabled":""}>${live?"Iniciar cronômetro":["Pausada","Suspensa"].includes(m.status)?"Retomar jogo e cronômetro":"Iniciar jogo e cronômetro"}</button><button type="button" data-open-clock>Configurar tempo</button>`:""}</div><small>Iniciar/retomar preserva o tempo acumulado. Ajustes e mudanças de etapa continuam disponíveis abaixo.</small>`:""}</section>`;
}
function updateArenaFavicon(){
 const logo=(trainingMode ? trainingBrand().logo : state.settings.logo) || "";
 const safe=/^https:\/\//i.test(logo)||/^data:image\/(png|jpeg|webp);base64,/i.test(logo);
 const url=safe?logo:"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#111c24"/><text x="32" y="46" text-anchor="middle" font-size="44" fill="#15c3ed" font-family="Arial">A</text></svg>');
 let icon=document.getElementById("arenaFavicon");
 if(!icon){icon=document.createElement("link");icon.id="arenaFavicon";icon.rel="icon";document.head.appendChild(icon);}
 if(icon.getAttribute("href")!==url){icon.removeAttribute("type");icon.href=url;}
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-guided-start],[data-open-clock],[data-clock-preset]");if(!b||!admin||!selected)return;
 const m=state.matches.find(m=>m.id===selected);if(!m)return;
 try{
  if(b.hasAttribute("data-open-clock")){const d=$("#clockSettings");if(d){d.open=true;d.scrollIntoView({block:"center"});}return;}
  if(b.dataset.clockPreset){if(m.clock?.running)throw Error("Pare o relógio antes de configurar.");const f=$("#clock-config");f.elements.durationMin.value=b.dataset.clockPreset;f.elements.clockReason.value="Configuração de duração da etapa: "+b.dataset.clockPreset+" minutos";toast("Duração preenchida. Confira o modo e clique em Salvar ajuste do cronômetro.");return;}
  if(guidedStartBusy||busy)return;
  if(!["Agendada","Adiada","Pausada","Suspensa","Ao vivo"].includes(m.status))throw Error("Esta partida não pode iniciar por este atalho.");
  const matchId=m.id;guidedStartBusy=true;b.disabled=true;
  if(m.status!=="Ao vivo")await dispatch({type:"status",matchId,status:"Ao vivo",reason:["Pausada","Suspensa"].includes(m.status)?"Retomada pela mesa de operação":"Início pela mesa de operação"});
  else await dispatch({type:"clock",matchId,command:"iniciar"});
  toast("Partida ao vivo com cronômetro iniciado.");
 }catch(error){toast(error.message,true);}finally{if(guidedStartBusy){guidedStartBusy=false;render();}}
});
function publicSportSummary(){
 const matches=state.matches.filter(m=>(!publicFilter||m.sport===publicFilter)&&["Encerrada","Homologada"].includes(m.status));
 if(!matches.length)return "";
 const groups=new Map();
 for(const m of matches){const score=gameResult(m);if(!Array.isArray(score)||!score.every(n=>Number.isInteger(n)&&n>=0))continue;const r=groups.get(m.sport)||{games:0,total:0};r.games++;r.total+=score[0]+score[1];groups.set(m.sport,r);}
 if(!groups.size)return "";
 return `<details class="card public-sport-summary"><summary>Estatísticas por modalidade • jogos concluídos</summary><p>Somente partidas encerradas ou homologadas nesta seleção. No vôlei, contamos sets vencidos; as modalidades ficam separadas.</p>${table(["Modalidade","Jogos","Total","Média por jogo"],[...groups].sort(([a],[b])=>a.localeCompare(b,"pt-BR")).map(([sport,r])=>tr([sport,r.games,r.total+" "+(sport.startsWith("Vôlei")?"sets":sport==="Futebol"||sport==="Futsal"||sport==="Handebol"?"gols":"pontos"),(r.total/r.games).toLocaleString("pt-BR",{maximumFractionDigits:1})])))}</details>`;
}
// Jogos do público são locais: nenhuma resposta escreve resultados no Firebase.
let ticState=null;
let fanActivity="quiz",memoryDeck=[],memoryOpen=[],memoryMatched=[],memoryMoves=0;
const memorySymbols=["⚽","🏀","🏐","🏆","🥇","🎯"];
function resetMemory(){memoryDeck=memorySymbols.flatMap((symbol,pair)=>[{symbol,pair},{symbol,pair}]);for(let i=memoryDeck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[memoryDeck[i],memoryDeck[j]]=[memoryDeck[j],memoryDeck[i]];}memoryOpen=[];memoryMatched=[];memoryMoves=0;}
function ticTacToePanel(){
 const game=window.ArenaFun;if(!game)return '<section class="card"><p>Recarregue a página para carregar o jogo da velha.</p></section>';
 if(!ticState)ticState=game.fresh();
 const text=ticState.result==="X"?"Você venceu!":ticState.result==="O"?"O computador venceu.":ticState.result==="draw"?"Empate!":"Sua vez: escolha uma casa vazia.";
 return `<section class="card"><span class="tag">RACIOCÍNIO E ESTRATÉGIA</span><h2>Jogo da velha</h2><p>Você joga com X; o computador joga com O. Complete três símbolos em uma linha, coluna ou diagonal.</p><p role="status">${text}</p><div class="arena-game-grid" role="group" aria-label="Tabuleiro do jogo da velha">${ticState.board.map((cell,i)=>`<button type="button" data-tic-cell="${i}" aria-label="Linha ${Math.floor(i/3)+1}, coluna ${i%3+1}: ${cell||"vazia"}" ${cell||ticState.result?"disabled":""}>${cell||"·"}</button>`).join("")}</div><button type="button" data-tic-reset>Nova partida de jogo da velha</button></section>`;
}
function fanZone(){
 if(!memoryDeck.length)resetMemory();
 const memory=`<section class="card"><span class="tag">JOGO DA MEMÓRIA</span><h2>Encontre os pares esportivos</h2><p>Abra duas cartas. Quando forem diferentes, clique em Virar novamente para continuar.</p><p role="status">${memoryMatched.length/2} de 6 pares • ${memoryMoves} tentativa(s)${memoryMatched.length===12?" • Parabéns, você completou!":""}</p><div class="memory-grid">${memoryDeck.map((card,i)=>{const show=memoryOpen.includes(i)||memoryMatched.includes(i);return `<button type="button" data-memory-card="${i}" aria-label="${show?card.symbol:"Carta "+(i+1)+", fechada"}" ${show||memoryOpen.length===2?"disabled":""}>${show?card.symbol:"?"}</button>`;}).join("")}</div><div class="toolbar">${memoryOpen.length===2?'<button type="button" data-memory-turn>Virar novamente</button>':""}<button type="button" data-memory-reset>Reiniciar memória</button></div></section>`;
 return `<section class="card fan-welcome"><span class="tag">ARQUIBANCADA INTERATIVA</span><h2>Torça, acompanhe e divirta-se</h2><p>Os jogos continuam nas abas Ao vivo e Agenda. As brincadeiras são individuais e não alteram placares nem criam rankings públicos.</p><nav class="toolbar" aria-label="Brincadeiras"><button type="button" data-fan-activity="quiz" aria-pressed="${fanActivity==="quiz"}">Quiz esportivo</button><button type="button" data-fan-activity="memory" aria-pressed="${fanActivity==="memory"}">Memória esportiva</button><button type="button" data-fan-activity="tic" aria-pressed="${fanActivity==="tic"}">Jogo da velha</button></nav></section>${fanActivity==="memory"?memory:fanActivity==="tic"?ticTacToePanel():publicChallenge()}`;
}
document.addEventListener("click",e=>{
 if(admin)return;const b=e.target.closest("[data-fan-activity],[data-memory-card],[data-memory-turn],[data-memory-reset]");if(!b)return;
 if(b.dataset.fanActivity)fanActivity=b.dataset.fanActivity;
 if(b.hasAttribute("data-memory-reset"))resetMemory();
 if(b.hasAttribute("data-memory-turn"))memoryOpen=[];
 if(b.hasAttribute("data-memory-card")){const i=Number(b.dataset.memoryCard);if(!Number.isInteger(i)||!memoryDeck[i]||memoryOpen.length===2||memoryOpen.includes(i)||memoryMatched.includes(i))return;memoryOpen.push(i);if(memoryOpen.length===2){memoryMoves++;if(memoryDeck[memoryOpen[0]].pair===memoryDeck[memoryOpen[1]].pair){memoryMatched.push(...memoryOpen);memoryOpen=[];}}}
 const out=$("#publicHubContent");if(out)out.innerHTML=fanZone();
});

document.addEventListener("click",event=>{if(admin)return;const button=event.target.closest("[data-tic-cell],[data-tic-reset]");if(!button||!window.ArenaFun)return;if(button.hasAttribute("data-tic-reset"))ticState=window.ArenaFun.fresh();else ticState=window.ArenaFun.play(ticState||window.ArenaFun.fresh(),Number(button.dataset.ticCell));const out=$("#publicHubContent");if(out)out.innerHTML=fanZone();});

// 28 — Visualizações iniciais mostram os jogos atuais. Nunca remove registros do estado.
let overviewGameScope="active";
function scopeMatches(matches,scope){return matches.filter(m=>scope==="all"||(scope==="finished"?finalStatuses.includes(m.status):!finalStatuses.includes(m.status)));}
function matchScopeButtons(area,value){return `<div class="list-groups" aria-label="Visualização dos jogos">${[["active","Atuais e próximas"],["finished","Finalizadas"],["all","Todas"]].map(([scope,label])=>`<button type="button" data-match-scope="${scope}" data-scope-area="${area}" class="${value===scope?"primary":""}" aria-pressed="${value===scope}">${label}</button>`).join("")}</div>`;}
const shortcutStorageKey = "arena-shortcuts-v1";
function getStoredShortcuts(){
  try {
    const raw = localStorage.getItem(shortcutStorageKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function saveStoredShortcuts(value){
  try {
    localStorage.setItem(shortcutStorageKey, JSON.stringify(value));
  } catch {
    // Sem armazenamento persistente, segue com a ordem padrão.
  }
}
function getShortcutCatalog(){
  const actions = [];
  if (role === "admin") {
    actions.push({ id: "overview", label: "Home", detail: "Resumo geral" });
    actions.push({ id: "createMatch", label: "Nova partida", detail: "Programar jogo" });
    actions.push({ id: "championships", label: "Novo campeonato", detail: "Criar edição" });
    actions.push({ id: "teams", label: "Equipes", detail: "Cadastrar times" });
    actions.push({ id: "players", label: "Jogadores", detail: "Cadastrar elenco" });
    actions.push({ id: "users", label: "Operadores", detail: "Aprovar acessos" });
    actions.push({ id: "settings", label: "Configurações", detail: "Logo e identidade" });
  } else {
    if (canManageRosters()) {
      actions.push({ id: "teams", label: "Equipes", detail: "Cadastrar e editar" });
      actions.push({ id: "players", label: "Jogadores", detail: "Atualizar elenco" });
    }
    if (canManageChampionships()) {
      actions.push({ id: "championships", label: "Campeonatos", detail: "Gerenciar temporadas" });
    }
    if (canCreateMatches()) {
      actions.push({ id: "createMatch", label: "Nova partida", detail: "Programar jogo" });
    }
    if (canViewAllGames() || role === "operator") {
      actions.push({ id: "matches", label: "Acompanhar jogos", detail: "Consultar partidas" });
    }
    if (canManageRosters()) {
      actions.push({ id: "imports", label: "Importar", detail: "Planilha de cadastros" });
    }
    actions.push({ id: "overview", label: "Home", detail: "Resumo geral" });
  }
  if(role==="admin")for(const [id,label] of [["matches","Acompanhar jogos"],["standings","Classificação"],["imports","Importar"],["matchSheets","Súmulas"],["reports","Relatórios esportivos"],["auditReports","Auditoria geral"],["certificates","Certificados"],["testData","Visibilidade dos registros"],["credentials","Credenciais de eventos"],["monitor","Operadores e partidas"],["cleanup","Limpeza de testes"],["documentation","Guias e suporte"],["account","Minha conta"]])if(!actions.some(a=>a.id===id))actions.push({id,label,detail:"Abrir "+label.toLowerCase()});
  for(const [id,label] of [["qrCodes","QR codes e links"],["profiles","Trocar perfil / conta"],["preferences","Configurações pessoais"],["account","Minha conta"]])if(!actions.some(a=>a.id===id))actions.push({id,label,detail:"Abrir "+label.toLowerCase()});
  if(canPrepareRegistrationSheets())actions.push({id:"registrationSheets",label:"Fichas de inscrição",detail:"Imprimir fichas por campeonato"});
  if(role==="admin")actions.push({id:"systemCheck",label:"Verificar sistema",detail:"Monitor de diagnóstico e simulações seguras"});
  if(role==="admin")actions.push({id:"accessHistory",label:"Histórico de permissões",detail:"Consultar auditoria de acessos"});
  return actions.filter((action) => action.id && (action.id === "overview" || role === "admin" || ["teams","players","championships","createMatch","matches","imports","qrCodes","profiles","preferences","account","registrationSheets"].includes(action.id)));
}
function getVisibleShortcuts(){
  const catalog = getShortcutCatalog();
  const stored = getStoredShortcuts() || { order: [], hidden: {} };
  const ordered = stored.order && stored.order.length ? stored.order : catalog.map((a) => a.id);
  const hidden = stored.hidden || {};
  const visible = [];
  for (const id of ordered) {
    const match = catalog.find((action) => action.id === id);
    if (!match) continue;
    if (hidden[id]) continue;
    visible.push(match);
  }
  for (const item of catalog) {
    if (!visible.some((action) => action.id === item.id) && !hidden[item.id]) visible.push(item);
  }
  return visible;
}
function persistShortcutOrder(ids){
  const stored = getStoredShortcuts() || { order: [], hidden: {} };
  const hidden = stored.hidden || {};
  saveStoredShortcuts({ order: ids, hidden });
}
function toggleShortcut(id, hide = false){
  const stored = getStoredShortcuts() || { order: [], hidden: {} };
  const hidden = stored.hidden || {};
  if (hide) hidden[id] = true; else delete hidden[id];
  const order = (stored.order && stored.order.length ? stored.order : getShortcutCatalog().map((action) => action.id));
  if (!order.includes(id)) order.push(id);
  saveStoredShortcuts({ order, hidden });
}
function moveShortcut(id, dir){
  const visible = getVisibleShortcuts();
  const index = visible.findIndex((item) => item.id === id);
  if (index < 0) return;
  const targetIndex = Math.max(0, Math.min(visible.length - 1, index + dir));
  const reordered = [...visible];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(targetIndex, 0, moved);
  const order = reordered.map((item) => item.id);
  persistShortcutOrder(order);
}
function quickActionCards(){
  const actions = getVisibleShortcuts();
  return `<section class="card"><h2>Atalhos rápidos</h2><div class="shortcut-toolbar"><button type="button" data-shortcut-customize class="secondary-button">Personalizar atalhos</button></div><p class="muted">Ações mais usadas por ${role === "admin" ? "o administrador" : "o operador"}. Todos os acessos seguem as permissões atribuídas.</p><div class="grid">${actions.map(({id,label,detail})=>`<div class="shortcut-panel"><div class="shortcut-header"><button type="button" data-section="${id}" class="shortcut-primary"><strong>${esc(label)}</strong><small>${esc(detail)}</small></button><div class="shortcut-tools"><button type="button" data-shortcut-move="up" data-shortcut-target="${id}" title="Mover para cima" aria-label="Mover ${esc(label)} para cima">↑</button><button type="button" data-shortcut-move="down" data-shortcut-target="${id}" title="Mover para baixo" aria-label="Mover ${esc(label)} para baixo">↓</button><button type="button" data-shortcut-hide="${id}" title="Ocultar atalho" aria-label="Ocultar ${esc(label)}">✕</button></div></div></div>`).join("")}</div></section>`;
}

function operatorStartPanel(showTasks = false) {
  const assigned = state.matches.filter(match =>
    !finalStatuses.includes(match.status) &&
    ((trainingMode && !operatorPermissions.includes("gamesView")) || cloud?.canOperate(match.id))
  ).sort((a, b) => Number(b.status === "Ao vivo") - Number(a.status === "Ao vivo") ||
    String(a.date || "").localeCompare(String(b.date || "")));
  const games = assigned.slice(0, 3).map(match =>
    `<button type="button" class="shortcut-primary" data-open="${esc(match.id)}"><strong>${esc(name(match.home))} × ${esc(name(match.away))}</strong><small>${esc(match.status)} · ${esc(match.sport)} · ${esc(format(match.date))}</small><span>Operar partida →</span></button>`
  ).join("");
  const tasks = [
    ["matches", "Acompanhar jogos", "Consulte as partidas disponíveis para sua conta."],
    ["documentation", "Como operar", "Abra o guia antes de iniciar sua primeira partida."]
  ];
  if (canCreateMatches()) tasks.push(["createMatch", "Cadastrar partida", "Escolha as equipes, a modalidade e o horário."]);
  if (canManageRosters()) {
    tasks.push(["teams", "Equipes", "Confira ou atualize os times."]);
    tasks.push(["players", "Jogadores", "Cadastre ou edite o elenco."]);
  }
  return `<section class="card"><h2>Minhas partidas para operar</h2>
    ${games ? `<div class="grid">${games}</div>` : '<p class="muted">Nenhuma partida atual atribuída para operação. Em Administração → Usuários e permissões, o administrador pode autorizar o campeonato inteiro ou atribuir partidas específicas a esta conta. Para consultar os jogos publicados, use Painel público.</p>'}
    ${operatorEditions.length ? '<p><button type="button" data-section="matches">Meus campeonatos</button></p>' : ""}
    ${assigned.length > 3 ? '<p><button type="button" data-section="matches">Ver todas as partidas disponíveis</button></p>' : ""}
  </section>${showTasks ? `<section class="card"><h2>O que você quer fazer?</h2><div class="grid">
    ${tasks.map(([id, title, detail]) => `<button type="button" class="shortcut-primary" data-section="${id}"><strong>${title}</strong><small>${detail}</small></button>`).join("")}
  </div></section>` : ""}`;
}

function overviewFirstKey(){
 return "arena-overview-first-v1:"+JSON.stringify([user?.uid || "local",role,!!C.demo]);
}
document.addEventListener("change",e=>{
 const select=e.target.closest("[data-overview-first]");
 if(!select || !admin || !["numbers","games"].includes(select.value))return;
 try { localStorage.setItem(overviewFirstKey(),select.value); }
 catch { toast("O navegador não permitiu salvar a ordem das caixas.",true); return; }
 refresh();
});
function overviewFirst(){
 try {
  if(localStorage.getItem(overviewFirstKey())==="numbers") return "numbers";
 } catch {}
 return "games";
}
function overviewPersonalization(){
 const first = overviewFirst();
 return `<details class="arena-overview-preferences">
   <summary>Organizar o Início</summary>
   <label>Primeira caixa da Visão geral
     <select data-overview-first>
       <option value="games" ${first==="games"?"selected":""}>Quadra e campo</option>
       <option value="numbers" ${first==="numbers"?"selected":""}>Resumo de equipes, jogadores e partidas ao vivo</option>
     </select>
   </label>
   <div data-overview-shortcuts>${quickActionCards()}</div>
 </details>`;
}
function overviewMatchView(){
 const rows=scopeMatches(state.matches,overviewGameScope).slice().sort((a,b)=>{if(overviewGameScope!=="finished"){const priority=m=>m.status==="Ao vivo"?0:m.status==="Pausada"?1:2;const d=priority(a)-priority(b);if(d)return d;}return overviewGameScope==="finished"?new Date(b.date)-new Date(a.date):new Date(a.date)-new Date(b.date);});
 const blocks={
  numbers:`<div class="grid">${[["Equipes",state.teams.length,"teams"],["Jogadores",state.players.length,"players"],["Partidas ao vivo",state.matches.filter(m=>m.status==="Ao vivo").length,"live"]].filter(([, , target]) => target === "live" || canManageRosters()).map(([label,n,target]) =>
  `<button type="button" class="card overview-shortcut" ${target === "live" ? 'data-games-shortcut="live"' : `data-section="${target}"`}><span>${label}</span><strong class="kpi">${n}</strong></button>`).join("")}</div>`,
  games:`<section class="card"><h2>Quadra e campo</h2>${matchScopeButtons("overview",overviewGameScope)}<p class="muted">Jogos encerrados ficam em Finalizadas. Esta seleção muda apenas a visualização.</p></section><div class="grid">${rows.slice(0,6).map(m=>matchCard(m,true)).join("")||empty(overviewGameScope==="active"?"Nenhuma partida atual. Consulte Finalizadas ou programe um novo jogo.":"Nenhuma partida nesta seleção.")}</div>${rows.length>6?'<p>Exibindo seis partidas. Abra Jogos → Acompanhar jogos para consultar a lista completa.</p>':""}`
 };
 const order = overviewFirst()==="numbers" ? ["numbers","games"] : ["games","numbers"];
 const notices = scopeMatches(state.matches,"active").filter(match=>String(match.publicNotice || "").trim());
 const updates = notices.length ? `<section class="card"><h2>Avisos dos jogos</h2><ul>${notices.map(match=>
  `<li><strong>${esc(name(match.home))} × ${esc(name(match.away))}</strong> · ${esc(match.publicNotice)}</li>`
 ).join("")}</ul></section>` : "";
 return order.map(id=>blocks[id]).join("")+updates;
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-match-scope]");if(!b||!admin||!['active','finished','all'].includes(b.dataset.matchScope))return;
 if(b.dataset.scopeArea==="overview")overviewGameScope=b.dataset.matchScope;
 if(b.dataset.scopeArea==="team")teamGameScope=b.dataset.matchScope;
 render();
});
function showShortcutEditor(){
    const current = getVisibleShortcuts();
    const all = getShortcutCatalog();
    const stored = getStoredShortcuts() || { order: [], hidden: {} };
    const hidden = stored.hidden || {};
    const ordered = [...current,...all.filter(item=>!current.some(x=>x.id===item.id))];
    const choices = ordered.map((item) => ({ ...item, hidden: !!hidden[item.id] || !current.some((x) => x.id === item.id) }));
    const html = `<section class="card" data-shortcut-editor><h2>Personalizar atalhos</h2><p class="muted">Ocultar ou reorganizar ações rápidas, sem alterar as permissões da conta.</p><div class="shortcut-config">${choices.map((item) => `<div class="shortcut-config-row ${item.hidden ? "is-hidden" : ""}"><span><strong>${esc(item.label)}</strong><small>${esc(item.detail)}</small></span><div class="shortcut-config-actions">${item.hidden ? "" : `<button type="button" data-shortcut-move="up" data-shortcut-target="${item.id}" ${current[0]?.id===item.id?"disabled":""}>Subir</button><button type="button" data-shortcut-move="down" data-shortcut-target="${item.id}" ${current.at(-1)?.id===item.id?"disabled":""}>Descer</button>`}<button type="button" data-shortcut-hide="${item.id}" ${item.hidden ? "" : "class=\"primary\""}>${item.hidden ? "Mostrar" : "Ocultar"}</button></div></div>`).join("")}</div><div class="toolbar"><button type="button" data-shortcut-reset class="primary">Restaurar padrão</button><button type="button" data-close-overview-shortcut-editor>Voltar aos atalhos</button></div></section>`;
    const panel = app.querySelector("[data-overview-shortcuts]");
    if (panel) panel.innerHTML = html;
}
document.addEventListener("click",e=>{
  const closeEditor = e.target.closest("[data-close-overview-shortcut-editor]");
  if(closeEditor){ closeEditor.closest("[data-overview-shortcuts]").innerHTML = quickActionCards(); return; }
  if(e.target.closest("[data-shortcut-customize]")){ showShortcutEditor(); return; }
  const refreshShortcuts=()=>e.target.closest("[data-shortcut-editor]")?showShortcutEditor():render();
  const move = e.target.closest("[data-shortcut-move]");
  if (move) {
    const dir = move.dataset.shortcutMove === "up" ? -1 : 1;
    moveShortcut(move.dataset.shortcutTarget, dir);
    refreshShortcuts();
    return;
  }
  const hide = e.target.closest("[data-shortcut-hide]");
  if (hide && hide.dataset.shortcutHide) {
    toggleShortcut(hide.dataset.shortcutHide, !getStoredShortcuts()?.hidden?.[hide.dataset.shortcutHide]);
    refreshShortcuts();
    return;
  }
  const reset = e.target.closest("[data-shortcut-reset]");
  if (reset) {
    saveStoredShortcuts({ order: [], hidden: {} });
    refreshShortcuts();
  }
});

// 29 — Navegação expansível e busca local. Resultados respeitam o perfil atual.
let navigationQuery="";
const expandedNavigation=new Set();
const navigationDescriptions={
 publicWeather:{label:"Previsão do tempo",description:"Configure a barra de previsão.",keywords:"clima tempo"},
 publicLive:{label:"Jogos ao vivo",description:"Confira a situação pública dos jogos.",keywords:"partidas ao vivo placar"},
 publicTeamsArea:{label:"Equipes",description:"Consulte a exibição pública das equipes.",keywords:"equipes times público"},
 participantGallery:{label:"Galeria de participantes",description:"Adicione fotos e configure a galeria p\u00fablica.",keywords:"comunicacao galeria fotos imagens participantes"},
 mural:{label:"Mural de recados",description:"Publique recados da comunidade escolar.",keywords:"comunicação mural recados avisos rodízio"},
 externalSports:{label:"Acompanhe jogos e notícias",description:"Gerencie placares e notícias de competições externas.",keywords:"comunicação notícias placares externos"},
 reportCenter:{label:"Central de Relatórios",description:"Veja jogos, equipes e cartões recentes.",keywords:"placar resumo jogos equipes cartões relatório pdf"},
 operation:{label:"Cabine de Operação",description:"Escolha um jogo autorizado e use os atalhos de placar e tempo.",keywords:"operacao cabine ao vivo pontos goles cronometro"},
 qrCodes:{label:"QR codes e links",description:"Copiar links e baixar QR codes públicos do Arena e dos campeonatos.",keywords:"qr qrcode qr code compartilhar link publico logo svg"},
 profiles:{label:"Trocar perfil / conta",description:"Conferir o perfil autorizado, trocar de conta ou praticar no treinamento.",keywords:"perfil conta trocar administrador operador treinamento login sair"},
 preferences:{label:"Configurações pessoais",description:"Aparência, leitura e atalhos deste navegador.",keywords:"preferencias configuracoes tema leitura atalhos favoritos"},
 registrationSheets:{label:"Fichas de inscrição",description:"Baixar ou imprimir fichas dos campeonatos autorizados.",keywords:"ficha inscricao campeonato participantes documentos imprimir"},
 accessHistory:{label:"Histórico de permissões",description:"Consultar registros de autorização e alterações de acesso dos operadores.",keywords:"relatorio auditoria permissoes acesso registro operadores historico"},
 audienceAppearance:{label:"Aparência do contador",description:"Personalize o indicador de audiência.",keywords:"olho piscar animação contador"},
 audienceFavorites:{label:"Favoritas da torcida",description:"Veja as equipes escolhidas pelo público.",keywords:"favoritas torcida votos"},
 audience:{label:"Acompanhamento",description:"Acompanhar visitas ao painel público.",keywords:"visitantes público estatísticas assistindo agora"},
 overview:{label:"Início",description:"Veja os jogos de hoje e os resultados.",keywords:"inicio home encerradas finalizadas atuais próximas"},
 matches:{label:"Acompanhar jogos",description:"Consultar jogos próximos, ao vivo e encerrados; operar somente os atribuídos.",keywords:"gol gols ponto pontos iniciar tempo relogio pausa intervalo etapa cartao cartões faltas substituicoes var estorno anular arbitragem juiz local futebol basquete volei"},
 createMatch:{label:"Cadastrar partida",description:"Programar uma nova partida (se autorizado).",keywords:"criar cadastrar programar nova jogo partida"},
 championships:{label:"Campeonatos",description:"Cadastrar competições e temporadas (se autorizado).",keywords:"competicao torneio campeonato temporada edicao categoria"},
 standings:{label:"Classificação",description:"Consultar classificação de futebol e futsal por edição.",keywords:"tabela ranking saldo vitorias pontos"},
 coachingStaff:{label:"Comissões técnicas",description:"Consultar e editar técnicos vinculados às equipes.",keywords:"técnico treinador comissão equipe"},
 teams:{label:"Equipes",description:"Consultar e editar times, escudos, técnicos e elencos.",keywords:"time equipe bandeira escudo tecnico treinador modalidades arquivar reativar ficha elenco historico"},
 players:{label:"Jogadores",description:"Cadastrar e editar atletas, camisa, posição e titular/reserva.",keywords:"jogador atleta numero camisa posicao titular reserva banco elenco"},
 documentation:{label:"Guias e documentação",description:"Orientações e links para usar em outro computador.",keywords:"ajuda manual guia documento link computador compartilhar"},
 matchSheets:{label:"Súmulas",description:"Visualizar súmulas de partidas e salvar em PDF ou JSON.",keywords:"sumula partida jogo imprimir pdf json evento histórico"},
 reports:{label:"Relatórios esportivos",description:"Consultar resultados e baixar relatório em PDF, Excel ou JSON.",keywords:"relatorio esportivo placar resultado equipe campeonato pdf excel json exportar"},
 auditReports:{label:"Relatório geral",description:"Consultar alterações administrativas e exportar em PDF, Excel ou JSON.",keywords:"auditoria alterações historico administrativo acesso permissao pdf excel json"},
 certificates:{label:"Certificados",description:"Emitir certificados e salvar a visualização em PDF ou os dados em JSON.",keywords:"certificado certificação participação institucional atleta equipe campeonato evento pdf json"},
 monitor:{label:"Operadores e partidas",description:"Consultar operadores e distribuição dos jogos.",keywords:"monitoramento operador atribuicao distribuicao responsavel"},
 users:{label:"Permissões",description:"Escolha quem pode entrar e quais ações cada operador pode fazer.",keywords:"usuario conta acesso permissao convite cadastro link aprovar bloquear autorizar"},
 systemCheck:{label:"Verificar sistema",description:"Diagnóstico, testes em memória e consultas ao servidor sem alterar dados.",keywords:"verificar sistema diagnostico teste automatico falha erro monitor validacao funcionamento"},
 settings:{label:"Configurações",description:"Alterar título, cor, capa, logo e identidade visual.",keywords:"logotipo logo favicon icone aba titulo nome cor imagem capa configuracao"},
 testData:{label:"Lixeira de registros",description:"Revise equipes, jogadores, partidas e campeonatos antes de retirar ou restaurar.",keywords:"visibilidade registros teste testes lixeira ocultar reservar restaurar"},
 credentials:{label:"Credenciais de eventos",description:"Emitir, imprimir e revogar crachás de identificação por evento.",keywords:"credencial credenciais cracha crachas identificação organização apoio operador validade"},
 cleanup:{label:"Limpeza de testes",description:"Conferir cópia e excluir partidas de teste com registro.",keywords:"limpeza teste excluir apagar exclusoes historico"},
 account:{label:"Minha conta",description:"Identificação, segurança, redefinição de senha e vínculo Google.",keywords:"email senha recuperar google vincular login conta sair"},
 imports:{label:"Importar",description:"Importar equipes e jogadores por planilha ou texto.",keywords:"importacao arquivo csv excel xlsx colar lista nomes"}
};
function navigationSearchResults(){
 if(!navigationQuery.trim())return "";
 const allowed=new Set([...workspaceDefinitions.flatMap(g=>allowedWorkspaceSections(g)),"account","profiles","preferences",...(role==="admin"?["settings"]:[])]);
 const words=searchText(navigationQuery).split(/\s+/).filter(Boolean);
 const found=Object.entries(navigationDescriptions).filter(([id,item])=>allowed.has(id)&&words.every(word=>searchText([item.label,item.description,item.keywords].join(" ")).includes(word)));
 return `<p class="muted">${found.length} função(ões) encontrada(s)</p><div class="navigation-search-results">${found.map(([id,item])=>`<button type="button" data-section="${id}" data-navigation-result><strong class="arena-icon-action">${arenaSectionIcon(id)}<span>${esc(item.label)}</span></strong><small>${esc(workspaceDefinitions.find(g=>g.sections.includes(id))?.title||"Conta")} › ${esc(item.description)}</small></button>`).join("")||'<p>Nenhuma função encontrada. Tente uma palavra como jogador, relógio ou relatório.</p>'}</div>`;
}
function refreshFunctionSearch() {
 const html=navigationSearchResults();
 for(const id of ["functionSearch","sideFunctionSearch"]){const input=document.getElementById(id);if(input&&input.value!==navigationQuery)input.value=navigationQuery;}
 for(const id of ["navigationSearchResults","arenaSideSearchResults"]){const out=document.getElementById(id);if(out)out.innerHTML=html;}
 $("#arenaSidebar")?.classList.toggle("arena-search-active",Boolean(navigationQuery.trim()));
}
document.addEventListener("input",event=>{
 if(!["functionSearch","sideFunctionSearch"].includes(event.target.id))return;
 navigationQuery=event.target.value;refreshFunctionSearch();
});
document.addEventListener("keydown",event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"&&$("#arenaSidebar")&&!document.querySelector("dialog[open]")){
  event.preventDefault();openSideFunctionSearch();return;
 }
 if(event.key==="Enter"&&["functionSearch","sideFunctionSearch"].includes(event.target.id)&&navigationQuery.trim()){
  event.preventDefault();const target=event.target.id==="sideFunctionSearch"?"#arenaSideSearchResults":"#navigationSearchResults";
  $(target)?.querySelector("[data-navigation-result]")?.click();
 }
});
// Accordion: explorar uma área fecha somente os outros menus, sem trocar a tela.
document.addEventListener("toggle",e=>{const group=e.target.dataset?.navigationGroup;if(!group)return;if(e.target.open){expandedNavigation.clear();expandedNavigation.add(group);for(const other of document.querySelectorAll("[data-navigation-group]"))if(other!==e.target)other.open=false;}else expandedNavigation.delete(group);},true);
document.addEventListener("click",e=>{
 if(e.target.closest("[data-clear-navigation-search]")){const side=Boolean(e.target.closest(".arena-side-search"));navigationQuery="";refreshFunctionSearch();$(side?"#sideFunctionSearch":"#functionSearch")?.focus();}
 if(e.target.closest("[data-navigation-result],.navigation-options [data-section]")){navigationQuery="";expandedNavigation.clear();for(const d of document.querySelectorAll("[data-navigation-group]"))d.open=false;refreshFunctionSearch();if(!e.target.closest('[data-section="overview"]'))$("#view")?.scrollIntoView({block:"start"});}
});

// 32 — Indicador de sincronização: sem faixa técnica no uso normal.
// A confirmação vem das notificações existentes do Firestore, sem consultas extras.
let connectionState={kind:"waiting",label:"Conectando…",message:"Aguardando confirmação da conexão.",confirmedAt:null};
function connectionAccountPanel(){return `<section class="connection-account" aria-label="Conexão do sistema"><strong>Conexão do sistema</strong><p data-connection-label></p><small data-connection-detail></small></section>`;}
function setConnectionStatus(raw){
 const text=String(raw||"").toLocaleLowerCase("pt-BR");
 if(C.demo)connectionState={kind:"demo",label:"Demonstração local",message:"Dados fictícios neste navegador; nenhum resultado real é alterado.",confirmedAt:null};
 else if(text.includes("offline")||navigator.onLine===false)connectionState={...connectionState,kind:"offline",label:"Sem internet",message:"Atualizações interrompidas. Os resultados exibidos podem estar desatualizados."};
 else if(/cota|indisponível|indisponivel|permissão|permissao/.test(text))connectionState={...connectionState,kind:"warning",label:"Atualização indisponível",message:"Não foi possível confirmar as atualizações. Os resultados exibidos podem estar desatualizados."};
 else if(/cache|aguardando|conectando/.test(text))connectionState={...connectionState,kind:"waiting",needsConfirmation:connectionState.needsConfirmation||["offline","warning"].includes(connectionState.kind),label:"Conectando…",message:"Aguardando confirmação das atualizações."};
 else if(text.includes("conectado"))connectionState={kind:"connected",label:"Conexão ativa",message:"Atualizações automáticas habilitadas.",confirmedAt:new Date()};
 else connectionState={...connectionState,kind:"ready",label:"Pronto para entrar",message:"Entre com sua conta para acessar a central."};
 renderConnectionStatus();
}
function renderConnectionStatus(){
 const c=connectionState,bar=$("#mode");
 if(bar){bar.hidden=!["offline","warning","demo"].includes(c.kind)&&!c.needsConfirmation;bar.classList.toggle("connection-alert",["offline","warning"].includes(c.kind)||!!c.needsConfirmation);bar.textContent=c.kind==="demo"?"DEMONSTRAÇÃO ISOLADA • dados fictícios • nenhum resultado real é alterado":c.message;bar.setAttribute("role","status");}
 const footer=document.querySelector("footer");
 if(footer&&!footer.querySelector("#connectionIndicator")){const el=document.createElement("details");el.id="connectionIndicator";el.className="connection-indicator noprint";el.innerHTML='<summary><span data-connection-dot class="connection-dot" aria-hidden="true"></span><span>Conexão</span></summary><div><strong data-connection-label></strong><p data-connection-detail></p></div>';footer.appendChild(el);}
 const detail=c.message+(c.confirmedAt?" Última confirmação: "+c.confirmedAt.toLocaleTimeString("pt-BR")+".":"");
 for(const el of document.querySelectorAll("[data-connection-dot]")){el.dataset.state=c.kind;el.title=c.label;}
 for(const el of document.querySelectorAll("[data-connection-label]"))el.textContent=c.label;
 for(const el of document.querySelectorAll("[data-connection-detail]"))el.textContent=detail;
 const button=$("#accountMenuToggle");if(button)button.title="Minha conta • "+c.label;
}

boot();

// 30 — Navegação intencional: posiciona somente após abrir uma função.
// Não acompanha snapshots, cronômetro, placar, filtros nem gravações de lances.
function navigationDestination(control){
 if(control.dataset.section === "matchSheets")return "#view";
 if(control.dataset.section === "createMatch")return null;
 if (control.dataset.section === "operation" || control.hasAttribute("data-cabin-match"))
   return "[data-op-score-anchor]";
 if (control.dataset.section === "overview" && !control.closest("#arenaSidebar")) return null;
 if(control.hasAttribute("data-team-count-link"))return ".team-profile-content";
 const routes=[
  ['data-my-account','#view'],['data-account-settings','#view'],
  ['data-section','.admin-heading h1'],['data-workspace','.admin-heading h1'],
  ['data-open','#view'],['data-back','#view'],
  ['data-access-mode','#app'],['data-access-edit','#access-user'],
  ['data-access-cancel','#view'],
  ['data-edit-championship','#championship'],['data-new-championship','#championship'],
  ['data-championship-games','#list-results-matches'],
  ['data-new-team-form','#team'],['data-team-form-back','#view'],
  ['data-edit-team','#team'],['data-edit-player','#player'],
  ['data-team-profile','.team-profile-heading'],['data-profile-back','#view'],
  ['data-profile-tab','.team-profile-content'],
  ['data-profile-edit','#team'],['data-profile-new-player','.team-player-editor'],
  ['data-profile-player','.team-player-editor'],['data-player-editor-cancel','.team-profile-heading'],
  ['data-open-clock','#clockSettings']
 ];
 return routes.find(([attribute])=>control.hasAttribute(attribute))?.[1]||null;
}
function scrollBelowPinnedCards(target, behavior=preferences.motion ||
  matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"){
 if(!target)return;
 let offset=0;
 for(const selector of [".arena-weather-card.is-pinned",".arena-audience-monitor.is-pinned",".arena-live-pinnable.is-pinned","#arenaTopMatchMonitor.is-pinned",".arena-op-strip.is-pinned"]){
  const card=document.querySelector(selector);
  if(!card || !(card.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
  const style=getComputedStyle(card);
  if (!["sticky","fixed"].includes(style.position)) continue;
  const top=parseFloat(style.top);
  offset=Math.max(offset,(Number.isFinite(top)?top:0)+card.getBoundingClientRect().height);
 }
 const menu=document.querySelector("#arenaMenuToggle:not([hidden])");
 if(menu?.getBoundingClientRect().height)offset=Math.max(offset,menu.getBoundingClientRect().bottom);
 window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-offset-12),behavior});
}
function revealNavigationDestination(selector){
 const container=document.querySelector(selector);if(!container)return;
 // Os diálogos abertos gerenciam seu próprio foco.
 if(document.querySelector('dialog[open]'))return;
 const score=selector==='#view'?container.querySelector('[data-op-score-anchor]'):null;
 const heading=container.matches('h1,h2,h3,h4')?container:container.querySelector('h1,h2,h3,h4');
 const target=score||heading||container;
 const monitor = target.matches("[data-op-score-anchor]") && target.parentElement.querySelector(".arena-op-strip");
 const focus = monitor || target;
 focus.setAttribute("tabindex","-1");
 focus.focus({preventScroll:true});
 scrollBelowPinnedCards(target, "instant");
}
let navigationRevealFrame=0;
document.addEventListener('click',event=>{
 const control=event.target.closest('button,a');
 if(!control||control.disabled||control.getAttribute('aria-disabled')==='true')return;
 const selector=navigationDestination(control);if(!selector)return;
 const before=document.querySelector(selector),beforeContent=before?.firstElementChild;
 if(navigationRevealFrame)cancelAnimationFrame(navigationRevealFrame);
 navigationRevealFrame=requestAnimationFrame(()=>{
  navigationRevealFrame=0;
  if(event.defaultPrevented)return;
  const after=document.querySelector(selector);
  // Ação recusada sem mudança de conteúdo não desloca a página.
  const editsInPlace=control.hasAttribute('data-edit-player');
  if (!after && selector === "[data-op-score-anchor]" && section === "operation") {
    revealNavigationDestination(".admin-heading h1");
    return;
  }
  if(!after||after===before&&after.firstElementChild===beforeContent&&!editsInPlace)return;
  revealNavigationDestination(selector);
 });
},true);

// 31 — Público: preferências e ajuda agrupadas; acessibilidade sempre à mão.
function setupPublicTools(){
 if(admin)return;
 const bar=document.querySelector('.accessibility-bar');if(!bar)return;
 const tools=document.createElement('details');tools.id='publicTools';tools.className='public-tools';
 const summary=document.createElement('summary');summary.textContent='Preferências e ajuda';
 const controls=document.createElement('div');controls.className='public-tools-options';
 tools.append(summary,controls);
 for(const item of bar.querySelectorAll(':scope > .preferences-entry,:scope > [data-open-tutorial],:scope > [data-training-entry]'))controls.append(item);
 const organizationLink=document.querySelector('header a[href*="painel.html"]');
 const actions=organizationLink?.parentElement;
 if(actions){actions.classList.add('public-header-actions');actions.insertBefore(tools,organizationLink);}
 else bar.prepend(tools);
 document.addEventListener('click',event=>{
  if(event.target.closest('#publicTools button,#publicTools a')||!event.target.closest('#publicTools'))tools.open=false;
 });
 tools.addEventListener('keydown',event=>{if(event.key==='Escape'){tools.open=false;summary.focus();}});
}
setupPublicTools();

// Navegação da página, fora do conteúdo substituído por render().
function setupBackToTop() {
  if (document.getElementById("arenaPageNavigation")) return;
  const navigation = document.createElement("nav");
  navigation.id = "arenaPageNavigation";
  navigation.className = "arena-page-navigation noprint";
  navigation.setAttribute("aria-label", "Navegação rápida da página");
  const makeButton = (direction, label, path) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "arena-page-arrow";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
    button.addEventListener("click", () => {
      const height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({top: direction === "up" ? 0 : height, behavior: reduceMotion ? "instant" : "smooth"});
    });
    navigation.append(button);
    return button;
  };
  const up = makeButton("up", "Ir ao topo da página", "M12 19V5 M5 12l7-7 7 7");
  const down = makeButton("down", "Ir ao fim da página", "M12 5v14 M5 12l7 7 7-7");
  navigation.hidden = true;
  document.body.append(navigation);
  let scheduled = false;
  const update = () => {
    scheduled = false;
    const top = window.scrollY || document.documentElement.scrollTop || 0;
    const bottom = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight;
    navigation.hidden = bottom <= 8;
    up.disabled = top <= 8;
    down.disabled = top >= bottom - 8;
  };
  const schedule = () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
  };
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule, {passive:true});
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(schedule).observe(document.body);
  update();
}
setupBackToTop();

// Dados de teste ficam no banco, separados da operação e sem excluir contas.
function activeSportsState(raw) {
  const next={...raw};
  for(const entity of ["teams","players","championships","matches"])next[entity]=(raw[entity]||[]).filter(r=>r.testData!==true && (entity!=="players" || r.archived!==true));
  return next;
}
const testEntities={championships:"Campeonato",matches:"Partida",teams:"Equipe",players:"Jogador"};
let testOnlyReserved=false,testType="teams",testSearch="",testSelection=new Set(),testPlan=null,testBackup=false,testClassBusy=false,testDetail="";
function testRecords(raw=testRawState||state) {
  return Object.entries(testEntities).flatMap(([entity,label])=>(raw[entity]||[]).map(data=>({entity,id:data.id,label,data})));
}
function testRecordName(row,raw=testRawState||state) {
  const d=row.data;
  const teamName=id=>(raw.teams||[]).find(t=>t.id===id)?.name||id;
  return row.entity==="matches"?`${teamName(d.home)} × ${teamName(d.away)} • ${d.competition||"Avulsa"} • ${format(d.date)}`:row.entity==="championships"?`${d.name} • ${d.season} • ${d.sport}`:row.entity==="players"?`${d.name} • ${teamName(d.team)} • camisa ${d.number||"—"}`:d.name;
}
function planTestClassification(rows,selected,hidden) {
  const map=new Map(rows.map(r=>[r.entity+"/"+r.id,r])),chosen=new Set(selected);
  let changed=true;
  const add=(entity,id)=>{const key=entity+"/"+id;if(map.has(key)&&!chosen.has(key)){chosen.add(key);changed=true;}};
  while(changed){changed=false;
    for(const key of [...chosen]){
      const r=map.get(key);if(!r)continue;const d=r.data;
      if(hidden){
        if(r.entity==="championships")for(const m of rows.filter(x=>x.entity==="matches"&&x.data.championshipId===r.id))add(m.entity,m.id);
        if(r.entity==="teams"){for(const child of rows.filter(x=>(x.entity==="players"&&x.data.team===r.id)||(x.entity==="matches"&&[x.data.home,x.data.away].includes(r.id))))add(child.entity,child.id);}
        if(r.entity==="players")for(const m of rows.filter(x=>x.entity==="matches"&&(x.data.roster||[]).some(p=>p.id===r.id)))add(m.entity,m.id);
      }else{
        if(r.entity==="matches"){add("championships",d.championshipId);add("teams",d.home);add("teams",d.away);for(const p of d.roster||[])add("players",p.id);}
        if(r.entity==="players")add("teams",d.team);
      }
    }
  }
  const order=hidden?["matches","players","teams","championships"]:["championships","teams","players","matches"];
  return [...chosen].map(k=>map.get(k)).filter(r=>r && (r.data.testData===true)!==hidden).sort((a,b)=>order.indexOf(a.entity)-order.indexOf(b.entity));
}
function testDetailPanel() {
  const row=testRecords().find(r=>r.entity+"/"+r.id===testDetail);if(!row)return "";
  const events=row.entity==="matches"?(row.data.events||[]):[];
  return `<section class="card" aria-labelledby="recordTrashDetailTitle"><h3 id="recordTrashDetailTitle" tabindex="-1">Detalhes privados • ${esc(testRecordName(row))}</h3><p>${row.data.testData?"Reservado ao administrador":"Disponível nas telas normais"} • ID ${esc(row.id)}</p>${row.entity==="matches"?`<p>Placar: ${esc((row.data.score||[]).join(" × "))} • Situação: ${esc(row.data.status)}</p><button type="button" data-test-history="${esc(row.id)}">Carregar histórico privado desta partida</button>${table(["Data","Acontecimento","Descrição privada","Responsável"],events.map(e=>tr([format(e.at),eventLabel(e,row.data),eventDescription(e),responsibleLabel(e)])))}`:""}<details><summary>Consultar todos os campos do registro</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(row.data,(_k,v)=>v?.toDate?v.toDate().toISOString():v,2))}</pre></details></section>`;
}
const visibilityTypes = [["teams","Equipes completas"],["players","Jogadores"],["matches","Partidas"],
  ["championships","Campeonatos"],["all","Todos os tipos"]];
function visibilityRows(rows = testRecords()) {
  const query = searchText(testSearch);
  const byTeam = new Map();
  for (const row of rows) {
    if (row.entity !== "players") continue;
    if (!byTeam.has(row.data.team)) byTeam.set(row.data.team,[]);
    byTeam.get(row.data.team).push(row);
  }
  return rows.filter(row => {
    if ((row.data.testData === true) !== testOnlyReserved || (testType !== "all" && row.entity !== testType)) return false;
    const team = row.entity === "teams" ? row.data : (testRawState||state).teams.find(team => team.id === row.data.team);
    const roster = row.entity === "teams" ? (byTeam.get(row.id) || []).map(player => player.data.name).join(" ") : "";
    const text = [row.label,testRecordName(row),team?.className,team?.school,team?.short,row.data.className,roster].join(" ");
    return searchText(text).includes(query);
  }).sort((a,b) => testRecordName(a).localeCompare(testRecordName(b),"pt-BR",{numeric:true}));
}
function recordTrashButton(entity, id, restore = false) {
  if (role !== "admin" || C.demo) return "";
  return `<button type="button" data-record-trash="${esc(entity + "/" + id)}" ${restore ? "data-record-restore" : ""}>${restore ? "Revisar restauração" : "Mover para a lixeira"}</button>`;
}
function testDataPanel() {
  const rows=testRecords(), legacy=rows.filter(r=>typeof r.data.testData!=="boolean");
  const visible=visibilityRows(rows);
  const blocked = testPlan?.items.some(r => r.entity === "matches" && (r.data.clock?.running || ["Ao vivo","Pausada","Suspensa"].includes(r.data.status)));
  const rosterByTeam=new Map();
  for (const row of rows) {
    if (row.entity !== "players") continue;
    if (!rosterByTeam.has(row.data.team)) rosterByTeam.set(row.data.team,[]);
    rosterByTeam.get(row.data.team).push(row.data);
  }
  const displayRow = r => {
    const key=r.entity+"/"+r.id;
    const roster=rosterByTeam.get(r.id) || [];
    const details=r.entity==="teams" ? `<small>${esc([r.data.className,r.data.school].filter(Boolean).join(" · "))}</small>
      <details><summary>Elenco (${roster.length})</summary>${roster.length?`<ul>${roster.slice().sort(alphabetical).map(p=>`<li>${esc(p.name)}${p.testData?" (oculto)":""}</li>`).join("")}</ul>`:"<p>Equipe sem jogadores cadastrados.</p>"}</details>` : "";
    return `<tr><td><input type="checkbox" data-test-select="${esc(key)}" aria-label="Selecionar ${esc(testRecordName(r))}" ${testSelection.has(key)?"checked":""} ${testClassBusy?"disabled":""}></td>
      <td>${r.label}</td><td>${esc(testRecordName(r))}<br>${details}<div class="toolbar"><button type="button" class="arena-icon-action" data-test-detail="${esc(key)}">${arenaIcon("search")} Ver detalhes</button>${testOnlyReserved ? recordTrashButton(r.entity, r.id, true) : ""}</div></td></tr>`;
  };
  return `<section class="card" data-custom-area="record-trash"><div class="arena-list-heading"><h2>Lixeira de registros</h2>${gameBarSettingsButton("record-trash")}</div>
    <p>Os registros na lixeira saem do painel público, das listas e das pesquisas normais. Você pode restaurá-los nesta área administrativa.</p>
    <p>Ao restaurar, as autorizações antigas voltam a valer. A operação pausa gravações esportivas temporariamente.</p>
    ${C.demo?"<p>O treinamento permite consultar a tela. Use a conta administrativa real para alterar a visibilidade.</p>":`<details><summary>Manutenção</summary><div class="toolbar"><button type="button" data-test-prepare ${testClassBusy||!legacy.length?"disabled":""}>Preparar registros antigos (${legacy.length})</button><button type="button" data-test-unlock ${testClassBusy?"disabled":""}>Liberar operação após interrupção</button></div></details>`}
    <div class="toolbar"><button type="button" data-test-scope="normal" class="${!testOnlyReserved?"primary":""}">Disponíveis (${rows.filter(r=>!r.data.testData).length})</button><button type="button" data-test-scope="reserved" class="${testOnlyReserved?"primary":""}">Na lixeira (${rows.filter(r=>r.data.testData).length})</button></div>
    <div class="formgrid">
     <label>Tipo de registro<select name="test-type">${visibilityTypes.map(([value,label])=>`<option value="${value}" ${testType===value?"selected":""}>${label}</option>`).join("")}</select></label>
     <label>Pesquisar por nome, equipe, turma ou escola<input name="test-search" type="search" value="${esc(testSearch)}"></label>
    </div>
    <p>Ao ocultar uma equipe completa, a prévia inclui o elenco e as partidas vinculadas. Para marcar atletas individualmente, escolha Jogadores.</p>
    <div class="toolbar"><button type="button" data-test-select-all ${testClassBusy||!visible.length?"disabled":""}>Selecionar todos os resultados (${visible.length})</button><button type="button" data-test-select-clear ${testClassBusy?"disabled":""}>Limpar seleção</button>
    <button type="button" class="primary arena-icon-action" data-test-preview ${testClassBusy||!testSelection.size||C.demo?"disabled":""}>${arenaIcon("search")} ${testOnlyReserved?"Revisar restauração":"Revisar envio à lixeira"}</button></div>
    <p role="status">${testSelection.size} selecionado(s) · ${visible.length} resultado(s)${visible.length>500?" · Exibindo os primeiros 500.":""}</p>
    ${visible.length?`<div class="tablewrap"><table><thead><tr><th>Selecionar</th><th>Tipo</th><th>Registro</th></tr></thead><tbody>${visible.slice(0,500).map(displayRow).join("")}</tbody></table></div>`:empty("Nenhum registro com estes filtros.")}
    ${testDetailPanel()}${testPlan?`<section class="public-notice" id="recordTrashPreview" tabindex="-1" aria-labelledby="recordTrashPreviewTitle"><h3 id="recordTrashPreviewTitle">Prévia • ${testPlan.items.length} registro(s)</h3><p>Nenhum dado será apagado. Confira todos os registros incluídos automaticamente pelos vínculos.</p>${blocked ? "<p>Encerre primeiro as partidas em andamento, pausadas ou suspensas.</p>" : ""}<ul>${testPlan.items.map(r=>`<li>${r.label}: ${esc(testRecordName(r))}</li>`).join("")}</ul><div class="toolbar"><button type="button" data-test-backup>Baixar cópia privada desta seleção</button></div><form id="test-classify"><label>Motivo<textarea name="reason" required minlength="5" maxlength="300"></textarea></label><label>Digite ${testPlan.hidden?"OCULTAR":"RESTAURAR"}<input name="word" autocomplete="off" required></label><div class="toolbar"><button type="submit" class="primary" ${testClassBusy||blocked||!testBackup?"disabled":""}>Confirmar ${testPlan.hidden?"ocultação":"restauração"}</button></div></form><p>A cópia contém dados privados e não possui importação automática. Guarde-a em local restrito.</p></section>`:""}</section>`;
}
async function runTestClassification(items,hidden,reason) {
  if(role!=="admin"||C.demo)throw Error("Use a conta administrativa real.");
  if(testClassBusy)throw Error("Aguarde a classificação atual.");
  const unsafe=items.find(r=>r.entity==="matches"&&(r.data.clock?.running||["Ao vivo","Pausada","Suspensa"].includes(r.data.status)));
  if(unsafe)throw Error("Finalize primeiro: "+testRecordName(unsafe));
  testClassBusy=true;render();
  try{await cloud.classifyTestRecords(items.map(({entity,id})=>({entity,id})),hidden,reason,(done,total)=>toast(`Classificando ${done} de ${total}…`));testSelection.clear();testPlan=null;testBackup=false;toast("Classificação concluída. Contas e senhas foram preservadas.");}
  catch(error){throw Error(error.message+" Os registros já processados foram preservados. Confira as duas listas antes de retomar.");}
  finally{testClassBusy=false;render();}
}
document.addEventListener("change",e=>{
 if(role!=="admin")return;
 if(e.target.name==="test-search"){testSearch=e.target.value;render();}
 if(e.target.name==="test-type"){testType=e.target.value;render();}
 if(e.target.matches("[data-test-select]")){const key=e.target.dataset.testSelect;e.target.checked?testSelection.add(key):testSelection.delete(key);testPlan=null;testBackup=false;render();}
});
document.addEventListener("click",async e=>{
 const shortcut = e.target.closest("[data-record-trash]");
 if (shortcut) {
  if (role !== "admin" || C.demo || testClassBusy) return;
  const key = shortcut.dataset.recordTrash;
  const restore = shortcut.hasAttribute("data-record-restore");
  const rows = testRecords();
  const target = rows.find(row => row.entity + "/" + row.id === key);
  if (!target || (target.data.testData === true) !== restore) {
   toast("O registro mudou. Atualize a lista e tente de novo.", true);
   return;
  }
  testOnlyReserved = restore;
  testType = target.entity;
  testSearch = "";
  testDetail = "";
  testSelection = new Set([key]);
  testPlan = {items:planTestClassification(rows,testSelection,!restore),hidden:!restore};
  testBackup = false;
  selected = "";
  section = "testData";
  render();
  requestAnimationFrame(() => {
   const preview = $("#recordTrashPreview");
   preview?.focus({preventScroll:true});
   scrollBelowPinnedCards(preview);
  });
  return;
 }
 const b=e.target.closest("[data-test-scope],[data-test-preview],[data-test-backup],[data-test-prepare],[data-test-unlock],[data-test-detail],[data-test-history],[data-test-select-all],[data-test-select-clear]");if(!b||role!=="admin")return;
 try{
  if(b.hasAttribute("data-test-select-all")){for(const row of visibilityRows())testSelection.add(row.entity+"/"+row.id);testPlan=null;testBackup=false;render();}
  if(b.hasAttribute("data-test-select-clear")){testSelection.clear();testPlan=null;testBackup=false;render();}
  if(b.dataset.testDetail){
   testDetail=b.dataset.testDetail;
   render();
   const heading = $("#recordTrashDetailTitle");
   heading?.focus({preventScroll:true});
   scrollBelowPinnedCards(heading);
  }
  if(b.dataset.testHistory){await cloud.loadHistory([b.dataset.testHistory]);render();}
  if(b.dataset.testScope){testOnlyReserved=b.dataset.testScope==="reserved";testSelection.clear();testPlan=null;testBackup=false;render();}
  if(b.hasAttribute("data-test-preview")){const items=planTestClassification(testRecords(),testSelection,!testOnlyReserved);if(!items.length)throw Error("Nenhum registro precisa mudar.");testPlan={items,hidden:!testOnlyReserved};testBackup=false;render();
   const preview = $("#recordTrashPreview");
   preview?.focus({preventScroll:true});
   scrollBelowPinnedCards(preview);
  }
  if(b.hasAttribute("data-test-backup")&&testPlan){download("arena-selecao-testes-privada.json",JSON.stringify({format:"arena-testes-v1",at:new Date().toISOString(),records:testPlan.items},(_k,v)=>v?.toDate?v.toDate().toISOString():v,2));testBackup=true;render();}
  if(b.hasAttribute("data-test-prepare")){const legacy=testRecords().filter(r=>typeof r.data.testData!=="boolean").slice(0,500);await runTestClassification(legacy,false,"Preparação da proteção de dados de teste");}
  if(b.hasAttribute("data-test-unlock")){if(!confirm("Use somente se nenhuma classificação estiver em execução em outra aba. Liberar as gravações esportivas?"))return;await cloud.testMaintenance(false);toast("Operação liberada.");}
 }catch(error){toast(error.message,true);}
});
document.addEventListener("submit",async e=>{
 if(e.target.id!=="test-classify")return;e.preventDefault();
 try{if(role!=="admin"||!testPlan||!testBackup)throw Error("Confira a seleção e baixe a cópia.");const data=new FormData(e.target);if(String(data.get("word")).trim()!==(testPlan.hidden?"OCULTAR":"RESTAURAR"))throw Error("Confira a palavra de confirmação.");await runTestClassification(testPlan.items,testPlan.hidden,String(data.get("reason")));}catch(error){toast(error.message,true);}
});

// Preferências pessoais: não alteram a aparência global nem concedem permissões.
function enableArenaDialogDrag(dialog){
  const heading=dialog.querySelector(".arena-dialog-heading");
  const listeners=new AbortController();
  const options={signal:listeners.signal};
  let drag;
  function place(left,top){
    const gap=8, rect=dialog.getBoundingClientRect();
    dialog.style.left=Math.max(gap,Math.min(left,document.documentElement.clientWidth-rect.width-gap))+"px";
    dialog.style.top=Math.max(gap,Math.min(top,document.documentElement.clientHeight-rect.height-gap))+"px";
    dialog.dataset.moved="";
  }
  heading.addEventListener("pointerdown",event=>{
    if(event.isPrimary===false||event.button!==0||event.target.closest("button"))return;
    const rect=dialog.getBoundingClientRect();
    drag={id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top};
    heading.setPointerCapture(event.pointerId);
  },options);
  heading.addEventListener("pointermove",event=>{
    if(drag?.id===event.pointerId)place(event.clientX-drag.x,event.clientY-drag.y);
  },options);
  heading.addEventListener("lostpointercapture",()=>{drag=null;},options);
  window.addEventListener("resize",()=>{
    if(!dialog.hasAttribute("data-moved"))return;
    const rect=dialog.getBoundingClientRect();
    place(rect.left,rect.top);
  },options);
  dialog.addEventListener("close",()=>{
    listeners.abort();
    dialog.removeAttribute("data-moved");
    dialog.style.removeProperty("left");
    dialog.style.removeProperty("top");
  },{once:true});
  return ()=>Boolean(drag);
}
function panelShortcutCatalog(){
  const ids=new Set(["overview","operation","account","preferences","profiles",...workspaceDefinitions.flatMap(allowedWorkspaceSections)]);
  const prefs=readPersonalTools();
  const catalog=[...ids].filter(id=>!prefs.disabled.includes(id)).map(id=>({
   id,label:navigationDescriptions[id]?.label||({overview:"Início",operation:"Cabine de Operação",profiles:"Trocar perfil",preferences:"Configurações pessoais"}[id]||id),
   attributes:`data-section="${esc(id)}"`
  }));
  if(ids.has("matches")&&!prefs.disabled.includes("matches")){
   for(const [key,label] of [["live","Jogos → Ao vivo"],["scheduled","Jogos → Agenda"],["finished","Jogos → Resultados"]])
    catalog.push({id:"games:"+key,label,attributes:`data-games-shortcut="${key}"`});
  }
  return catalog;
}
function applyPanelShortcuts(groups){
  const saved=readPersonalTools().barShortcuts[section]||{};
  const catalog=new Map(panelShortcutCatalog().map(item=>[item.id,item]));
  for(const bar of groups.flat()){
   const ids=Array.isArray(saved[bar.id])?saved[bar.id]:[];
   const markup=ids.map(id=>catalog.get(id)).filter(Boolean).map(item=>`<button type="button" ${item.attributes}>${esc(item.label)}</button>`).join("");
   let area=bar.node.querySelector(":scope > [data-panel-shortcuts]");
   if(!markup){area?.remove();continue;}
   if(!area){
    area=document.createElement("div");
    area.className="toolbar arena-panel-shortcuts noprint";
    area.dataset.panelShortcuts="";
    area.setAttribute("aria-label","Atalhos personalizados");
    bar.node.append(area);
   }
   if(area.dataset.markup!==markup){area.innerHTML=markup;area.dataset.markup=markup;}
  }
}

function panelBarGroups() {
  const view = app.querySelector(":scope > #view");
  const selectors = [
    [".arena-weather-card", "weather", "Previsão do tempo"],
    ["[data-panel-live]", "live", "Situação dos jogos"],
    ["#arenaTopMatchMonitor", "games", "Barra de jogos"],
    [".arena-page-actions", "actions", "Atalhos da tela"],
    ["[data-custom-area]", "", ""]
  ];
  function group(root, isView) {
    if (!root) return [];
    const counts = new Map();
    const bars = [...root.children].flatMap(node => {
      if (node.matches(".admin-heading,.arena-weather-card,#arenaSidebar,.arena-sidebar-resize,.arena-drawer-backdrop,[hidden]") || (node.matches(".arena-page-actions") && !node.children.length)) return [];
      const known = selectors.find(([selector]) => node.matches(selector));
      const label = known?.[2] || node.getAttribute("aria-label") ||
        (isView ? node.querySelector(":scope > h2,:scope > h3,:scope > summary,:scope > .arena-list-heading h2,:scope > form > h2")?.textContent.trim() : "");
      if (!label) return [];
      const key = known?.[1] || node.dataset.customArea || node.id || label;
      let hash = 0;
      for (const char of key) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
      const token = hash.toString(36);
      const occurrence = counts.get(token) || 0;
      counts.set(token, occurrence + 1);
      return [{node, label, id: occurrence ? token + "-" + occurrence : token}];
    });
    bars.forEach((bar, index) => {
      if (!panelBarDefaults.has(bar.node)) panelBarDefaults.set(bar.node, index);
    });
    return bars;
  }
  return [group(app, false), group(view, true)];
}

function applyPanelBarOrder(groups = panelBarGroups()) {
  applyPanelShortcuts(groups);
  const saved = readPersonalTools().barOrder[section];
  groups.forEach((bars, index) => {
    const order = Array.isArray(saved?.[index]) ? saved[index] : [];
    const rank = new Map(order.map((id, position) => [id, position]));
    const sorted = bars.slice().sort((a,b) =>
      (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) ||
      panelBarDefaults.get(a.node) - panelBarDefaults.get(b.node));
    if (sorted.every((bar, i) => bar.node === bars[i].node)) return;
    const placeholders = bars.map(({node}) => {
      const slot = document.createComment("posição da barra");
      node.before(slot);
      return slot;
    });
    placeholders.forEach((slot, i) => slot.replaceWith(sorted[i].node));
  });
}

function openPanelBarOrder() {
  const groups = panelBarGroups();
  const trigger = app.querySelector("[data-organize-panel-bars]");
  const destinations=groups.flat();
  const catalog=panelShortcutCatalog();
  const sectionShortcuts=readPersonalTools().barShortcuts[section]||{};
  const draft=Object.fromEntries(destinations.map(bar=>[bar.id,(Array.isArray(sectionShortcuts[bar.id])?sectionShortcuts[bar.id]:[]).filter(id=>catalog.some(item=>item.id===id))]));
  const dialog = document.createElement("dialog");
  dialog.className = "arena-panel-order-dialog";
  dialog.setAttribute("aria-labelledby", "arenaPanelOrderTitle");
  dialog.innerHTML = `<div class="arena-dialog-heading"><h2 id="arenaPanelOrderTitle">Organizar barras</h2><button type="button" class="arena-close-x" data-order-close aria-label="Fechar">×</button></div>
    <p>Arraste pela alça ou use ↑ e ↓. A ordem vale para sua conta nesta tela.</p>
    ${groups.map((bars, i) => bars.length ? `<h3>${i ? "Conteúdo da tela" : "Barras do painel"}</h3><ol>${bars.map(bar => `<li data-order-key="${bar.id}">
    <span class="arena-order-grip" aria-hidden="true">⠿</span><span>${esc(bar.label)}</span>
    <button type="button" data-order-step="-1" aria-label="Subir ${esc(bar.label)}">↑</button>
    <button type="button" data-order-step="1" aria-label="Descer ${esc(bar.label)}">↓</button>
    </li>`).join("")}</ol>` : `<ol hidden></ol>`).join("")}
    <fieldset class="arena-panel-shortcut-editor"><legend>Atalhos nas barras</legend>
      <label>Barra de destino<select data-shortcut-bar>${destinations.map(bar=>`<option value="${bar.id}">${esc(bar.label)}</option>`).join("")}</select></label>
      <label>Função ou subfunção<select data-shortcut-function>${catalog.map(item=>`<option value="${esc(item.id)}">${esc(item.label)}</option>`).join("")}</select></label>
      <button type="button" data-shortcut-add ${destinations.length?"":"disabled"}>Adicionar atalho</button>
      <ul data-shortcut-draft></ul>
    </fieldset>
    <div class="toolbar"><button type="button" class="primary" data-order-save>Salvar organização</button>
    <button type="button" data-order-reset>Restaurar padrão</button>
    <button type="button" data-order-close>Cancelar</button></div>`;
  const screen = section, account = personalStorageKey();
  const lists = [...dialog.querySelectorAll("ol")];
  const destination=dialog.querySelector("[data-shortcut-bar]");
  const list=dialog.querySelector("[data-shortcut-draft]");
  function drawShortcuts(){
   list.innerHTML=(draft[destination.value]||[]).map((id,index)=>{
    const label=catalog.find(item=>item.id===id)?.label||id;
    return `<li><span>${esc(label)}</span><button type="button" data-shortcut-position="-1" data-shortcut-index="${index}" aria-label="Subir ${esc(label)}">↑</button><button type="button" data-shortcut-position="1" data-shortcut-index="${index}" aria-label="Descer ${esc(label)}">↓</button><button type="button" data-shortcut-remove="${index}" aria-label="Remover ${esc(label)}">×</button></li>`;
   }).join("")||"<li>Nenhum atalho adicionado nesta barra.</li>";
  }
  destination.addEventListener("change",drawShortcuts);
  drawShortcuts();
  dialog.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const shortcuts=draft[destination.value];
    if(button.hasAttribute("data-shortcut-add")){
     const id=dialog.querySelector("[data-shortcut-function]").value;
     if(shortcuts&&id&&!shortcuts.includes(id))shortcuts.push(id);
     drawShortcuts();return;
    }
    if(button.hasAttribute("data-shortcut-remove")){
     shortcuts?.splice(Number(button.dataset.shortcutRemove),1);
     drawShortcuts();return;
    }
    if(button.dataset.shortcutPosition){
     const i=Number(button.dataset.shortcutIndex),j=i+Number(button.dataset.shortcutPosition);
     if(shortcuts&&j>=0&&j<shortcuts.length)[shortcuts[i],shortcuts[j]]=[shortcuts[j],shortcuts[i]];
     drawShortcuts();return;
    }
    if (button.dataset.orderStep) {
      const item = button.closest("li");
      const previous = button.dataset.orderStep === "-1";
      const neighbor = previous ? item.previousElementSibling : item.nextElementSibling;
      if (neighbor) {
        if (previous) neighbor.before(item);
        else neighbor.after(item);
        button.focus({preventScroll:true});
      }
      return;
    }
    if (button.hasAttribute("data-order-close")) { dialog.close(); return; }
    if (section !== screen || personalStorageKey() !== account) { dialog.close(); return; }
    const personal = readPersonalTools();
    if (button.hasAttribute("data-order-reset")) {delete personal.barOrder[screen];delete personal.barShortcuts[screen];}
    else if (button.hasAttribute("data-order-save")) {
      personal.barOrder[screen] = lists.map(list => [...list.children].map(item => item.dataset.orderKey));
      personal.barShortcuts[screen]={...sectionShortcuts,...Object.fromEntries(Object.entries(draft).filter(([,items])=>items.length))};
      for(const [id,items] of Object.entries(draft))if(!items.length)delete personal.barShortcuts[screen][id];
    } else return;
    savePersonalTools(personal);
    dialog.close();
    applyPanelBarOrder();
  });
  let drag;
  dialog.addEventListener("pointerdown", event => {
    const grip = event.target.closest(".arena-order-grip");
    if (!grip || !event.isPrimary || event.button !== 0) return;
    drag = {item:grip.closest("li"), pointer:event.pointerId};
    dialog.setPointerCapture(event.pointerId);
  });
  dialog.addEventListener("pointermove", event => {
    if (drag?.pointer !== event.pointerId) return;
    const target = document.elementFromPoint(event.clientX,event.clientY)?.closest("li");
    if (!target || target === drag.item || target.parentElement !== drag.item.parentElement) return;
    const rect = target.getBoundingClientRect();
    if (event.clientY < rect.top + rect.height / 2) target.before(drag.item);
    else target.after(drag.item);
  });
  dialog.addEventListener("lostpointercapture", () => { drag = null; });
  dialog.addEventListener("click",event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
  dialog.addEventListener("close", () => { dialog.remove(); trigger?.focus({preventScroll:true}); }, {once:true});
  document.body.append(dialog);
  dialog.showModal();
  enableArenaDialogDrag(dialog);
}

document.addEventListener("click", event => {
  if (event.target.closest("[data-organize-panel-bars]") && admin && ["admin","operator"].includes(role)) openPanelBarOrder();
});

function personalCatalog() {
  if(!admin)return [["active","Jogos atuais"],["live","Ao vivo"],["schedule","Agenda"],["results","Resultados"],["teams","Equipes"],["standings","Classificação"],["fun","Diversão"]].map(([id,label])=>({id,label,public:true}));
  const items=getShortcutCatalog();
  for(const id of workspaceDefinitions.flatMap(group=>allowedWorkspaceSections(group))){
    if(!items.some(item=>item.id===id) && navigationDescriptions[id])items.push({id,label:navigationDescriptions[id].label});
  }
  for(const [id,label] of [["account","Minha conta"],["documentation","Guias e suporte"]])if(!items.some(i=>i.id===id))items.push({id,label});
  return items;
}
function personalStorageKey() { return "arena-personal-tools-v1:"+(admin?"central:":"publico:")+(trainingMode?"treino-"+role:user?.uid||"publico"); }
function readPersonalTools() {
  try { const data=JSON.parse(localStorage.getItem(personalStorageKey())||"null")||{};
    return {barShortcuts:data.barShortcuts&&typeof data.barShortcuts==="object"?data.barShortcuts:{},barPins:data.barPins && typeof data.barPins==="object" && !Array.isArray(data.barPins)?data.barPins:{},barOrder:data.barOrder && typeof data.barOrder==="object" && !Array.isArray(data.barOrder) ? data.barOrder : {},hidden:Array.isArray(data.hidden)?data.hidden:[],disabled:Array.isArray(data.disabled)?data.disabled:[],pins:Array.isArray(data.pins)?data.pins.filter(x=>typeof x==="string"):[],favorites:Array.isArray(data.favorites)?data.favorites.filter(x=>typeof x==="string"):[],colors:data.colors&&typeof data.colors==="object"?data.colors:{}, sizes:data.sizes&&typeof data.sizes==="object"?data.sizes:{}, width:Number(data.width)||240, gameBar:data.gameBar&&typeof data.gameBar==="object"?data.gameBar:{},customAreas:data.customAreas&&typeof data.customAreas==="object"?data.customAreas:{}, reading:data.reading, railPinned:typeof data.railPinned==="boolean"?data.railPinned:undefined, panelColor:/^#[0-9a-f]{6}$/i.test(data.panelColor||"")?data.panelColor:"", panelAlign:data.panelAlign==="end"?"end":"start"};
  } catch {return {barShortcuts:{},barPins:{},barOrder:{},hidden:[],disabled:[],pins:[],favorites:[],colors:{},sizes:{},width:240,gameBar:{},customAreas:{},panelColor:"",panelAlign:"start"};}
}
function syncPersonalTools() {
  const account = admin && role && !C.demo && user?.uid;
  if (personalSync?.account === account || !account && !personalSync) return;
  personalSync?.stop?.();
  if (personalSync) { preferences=readPreferences(); applyPreferences(); }
  personalSync = null;
  const remote = account && cloud?.operationLayout(account);
  if (!remote) return;
  const key = personalStorageKey(), sync = {account, remote, key, writing:false};
  applySyncedInterface(readPersonalTools());
  personalSync = sync;
  sync.stop = remote.watch(payload => {
    if (personalSync !== sync || sync.writing) return;
    try { if (localStorage.getItem(key+":pending")) { flushPersonalTools(sync); return; } } catch { return; }
    if (!payload) return;
    let prefs;
    try { prefs = JSON.parse(payload).interface; } catch { return; }
    if (!prefs || !Array.isArray(prefs.pins) || !Array.isArray(prefs.favorites)) return;
    try {
      const value = JSON.stringify(prefs);
      if (localStorage.getItem(key) === value) return;
      localStorage.setItem(key,value);
    } catch { return; }
    const top = app.querySelector(".personal-shortcuts");
    if (top) top.outerHTML = personalTopShortcuts();
    const personal = readPersonalTools();
    for (const button of app.querySelectorAll("#arenaSidebar nav [data-section], #arenaSidebar .arena-sidebar-nav > [data-section]")) {
      button.toggleAttribute("data-personal-hidden",personal.hidden.includes(button.dataset.section));
      if (personal.disabled.includes(button.dataset.section)) button.setAttribute("aria-disabled","true");
      else button.removeAttribute("aria-disabled");
    }
    applySyncedInterface(personal);
    if (app.querySelector(".admin-heading")) applyPanelBarOrder();
  },()=>{});
}
function applySyncedInterface(personal) {
  if (personal.reading) {
    preferences=readPreferences(personal.reading);
    applyPreferences();
    for(const control of document.querySelectorAll("[data-pref]")) {
      if(control.type==="checkbox")control.checked=preferences[control.dataset.pref];
      else if(control.dataset.pref!=="theme")control.value=preferences[control.dataset.pref];
    }
  }
  applyPersonalColors();
}
async function flushPersonalTools(sync) {
  if (!sync || sync.writing || sync !== personalSync) return;
  const pendingKey = sync.key+":pending";
  let pending;
  try { pending=localStorage.getItem(pendingKey); } catch { return; }
  if (!pending) return;
  sync.writing=true;
  let saved=false;
  try {
    await sync.remote.writeInterface(JSON.parse(pending));
    if (localStorage.getItem(pendingKey)===pending) localStorage.removeItem(pendingKey);
    saved=true;
  } catch {
    if (sync===personalSync) toast("Preferências salvas neste aparelho. Sincronização indisponível.",true);
  } finally {
    sync.writing=false;
    if(saved && localStorage.getItem(pendingKey)) flushPersonalTools(sync);
  }
}
function savePersonalTools(value) {
  const key=personalStorageKey(), payload=JSON.stringify(value);
  localStorage.setItem(key,payload);
  if (admin && !C.demo && user?.uid) {
    localStorage.setItem(key+":pending",payload);
    flushPersonalTools(personalSync);
  }
}
window.addEventListener("online",()=>flushPersonalTools(personalSync));
function personalTopShortcuts() {
  const data=readPersonalTools(),catalog=personalCatalog(),button=(id,favorite=false)=>{
    const item=catalog.find(i=>i.id===id);return item?`<button type="button" class="arena-icon-action" ${item.public?"data-public-area":"data-section"}="${esc(id)}">${favorite?arenaIcon("star"):arenaIcon("pin")} <span>${esc(item.label)}</span></button>`:"";
  };
  return `<section class="personal-shortcuts noprint" aria-label="Meus atalhos"><div class="toolbar"><strong>Meus atalhos</strong>${data.pins.map(id=>button(id)).join("")}<button type="button" data-personal-settings class="arena-icon-action">${arenaIcon("star")}<span>Escolher atalhos e favoritos</span></button>${admin?'<a class="button" href="./index.html" target="_blank" rel="noopener">Painel público ↗</a>':""}</div>${data.favorites.length?`<div class="toolbar" aria-label="Favoritos">${data.favorites.map(id=>button(id,true)).join("")}</div>`:""}<small>Clique com o botão direito ou mantenha pressionado um atalho para ajustar. Use Escolher atalhos e favoritos para organizar a barra.</small></section>`;
}
function personalTarget(el) {
  if(!admin||!["admin","operator"].includes(role))return null;
  if(el?.closest?.("#arenaTopMatchMonitor"))return {id:"game-bar:games"};
  const area=el?.closest?.("[data-custom-area]");
  if(area && !el.closest("button[data-section],button[data-public-area],input,select,textarea"))
    return {id:"game-bar:"+area.dataset.customArea};
  if(!canAdjustBars())return null;
  const b=el?.closest?.("button[data-section],button[data-public-area]");
  if (!b && el?.closest?.(".personal-shortcuts")) return {id:null};
  if(!b)return null;const id=admin?b.dataset.section:b.dataset.publicArea;
  return personalCatalog().some(item=>item.id===id)?{button:b,id}:null;
}
function applyPanelPin(prefs) {
  if(!admin)return;
  const bars=[...app.querySelectorAll("[data-custom-area],#arenaTopMatchMonitor")];
  const keyOf=bar=>bar.id==="arenaTopMatchMonitor"?"games":bar.dataset.customArea;
  const weather=bars.find(bar=>bar.classList.contains("arena-weather-card"));
  const weatherPinned=prefs.barPins.weatherGlobal ??
    (Object.values(prefs.barPins).includes("weather")||weather?.classList.contains("is-pinned"));
  const screenPin=prefs.barPins[section];
  const key=weather&&weatherPinned?"weather":screenPin==="weather"?null:screenPin;
  for(const bar of bars){
    const areaKey=keyOf(bar);
    const adjustable=!areaKey?.startsWith("title:");
    bar.toggleAttribute("data-arena-pinned-bar",adjustable&&Boolean(key)&&areaKey===key);
    if(adjustable&&!bar.hasAttribute("tabindex"))bar.tabIndex=0;
  }
}

function applyPersonalColors() {
  const prefs=readPersonalTools(), colors=prefs.colors;
  applyGameBarPreferences(prefs.gameBar);
  const weather=document.querySelector(".arena-weather-card");
  if(weather)weather.dataset.customArea="weather";
  if(weather && !canAdjustBars())weather.querySelector("[data-game-bar-settings]")?.remove();
  if(weather && canAdjustBars() && !weather.querySelector("[data-game-bar-settings]")){
    weather.insertAdjacentHTML("beforeend",gameBarSettingsButton("weather"));
  }
  for(const area of document.querySelectorAll("[data-custom-area]"))
    applyGameBarPreferences(prefs.customAreas[area.dataset.customArea]||{},area);
  applyPanelPin(prefs);
  document.body.style.setProperty("--arena-user-rail",sidebarWidth(prefs.width)+"px");
  const panel=app.querySelector(".arena-ui-customization");
  if(panel){panel.style.setProperty("--arena-tools-tint",prefs.panelColor||"var(--line)");panel.dataset.align=prefs.panelAlign;}
  for(const button of app.querySelectorAll("[data-section],[data-public-area]")){
    const id=button.dataset.section||button.dataset.publicArea;
    button.dataset.shortcutSize = prefs.sizes[id] === "large" ? "large" : "normal";
  }
  for(const b of app.querySelectorAll("button[data-section],button[data-public-area]")){
    const id=admin?b.dataset.section:b.dataset.publicArea,color=colors[id];
    if(/^#[0-9a-f]{6}$/i.test(color||"")){
      const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
      b.style.backgroundColor=color;b.style.color=(rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000>150?"#101820":"#ffffff";
      b.dataset.personalColor="true";
    }else if(b.dataset.personalColor){b.style.removeProperty("background-color");b.style.removeProperty("color");delete b.dataset.personalColor;}
  }
}
function showPersonalTools(id=null) {
  if(id?.startsWith("game-bar:")){showGameBarSettings(id.slice(9));return;}
  let dialog=$("#arenaPersonalTools");
  if(!dialog){dialog=document.createElement("dialog");dialog.id="arenaPersonalTools";dialog.className="personal-tools-dialog noprint";dialog.setAttribute("aria-labelledby","personalToolsTitle");document.body.append(dialog);}
  const data=readPersonalTools(),catalog=personalCatalog(),item=catalog.find(i=>i.id===id);
  const colors=[["#145678","Azul"],["#216b43","Verde"],["#75419b","Roxo"],["#923b41","Vermelho"],["#f0bc42","Amarelo"],["#cf6b28","Laranja"]];
  const sidebarOptions=item && admin && id!=="overview" && workspaceDefinitions.some(group=>group.sections.includes(id))
    ? `<div class="toolbar"><button type="button" data-personal-toggle="hidden" data-personal-id="${esc(id)}">${data.hidden.includes(id)?"Mostrar no menu":"Ocultar do menu"}</button><button type="button" data-personal-toggle="disabled" data-personal-id="${esc(id)}">${data.disabled.includes(id)?"Ativar botão do menu":"Desativar botão do menu"}</button></div>` : "";
  dialog.innerHTML=`<div class="arena-dialog-heading"><h2 id="personalToolsTitle">${item?esc(item.label):"Atalhos e favoritos"}</h2><button type="button" class="arena-close-x" data-personal-close aria-label="Fechar atalhos" title="Fechar atalhos">×</button></div><p>Organize os atalhos da sua conta.</p><div class="personal-tools-content">${item?`${sidebarOptions}<div class="toolbar"><button type="button" data-personal-toggle="pins" data-personal-id="${esc(id)}" aria-pressed="${data.pins.includes(id)}" aria-label="${data.pins.includes(id)?"Desafixar do topo":"Fixar no topo"}" title="${data.pins.includes(id)?"Desafixar do topo":"Fixar no topo"}">${arenaIcon(data.pins.includes(id)?"pin":"unpin")}</button><button type="button" data-personal-toggle="favorites" data-personal-id="${esc(id)}">${data.favorites.includes(id)?"Retirar dos favoritos":"Adicionar aos favoritos"}</button></div><div class="toolbar"><button type="button" data-personal-size data-personal-id="${esc(id)}">Alternar tamanho do atalho</button></div><h3>Cor desta aba</h3><label>Escolher outra cor <input type="color" data-personal-free-color="${esc(id)}" value="${esc(/^#[0-9a-f]{6}$/i.test(data.colors[id]||"")?data.colors[id]:"#263745")}"></label><div class="toolbar">${colors.map(([color,label])=>`<button type="button" data-personal-color="${color}" data-personal-id="${esc(id)}" style="border-bottom:5px solid ${color}">${label}</button>`).join("")}<button type="button" data-personal-color="default" data-personal-id="${esc(id)}">Cor padrão</button></div>`:`<div class="toolbar"><label>Cor da caixa <input type="color" data-personal-panel-color value="${data.panelColor||"#263745"}"></label><button type="button" data-personal-panel="color">Cor padrão</button><button type="button" data-personal-panel="align">Alternar alinhamento</button></div><div class="tablewrap"><table><thead><tr><th>Função</th><th>Atalho no topo</th><th>Favorito</th><th>Ordem dos atalhos</th><th>Opções</th></tr></thead><tbody>${[...catalog].sort((a,b)=>{const rank=x=>data.pins.includes(x)?data.pins.indexOf(x):999;return rank(a.id)-rank(b.id);}).map(i=>`<tr><td>${esc(i.label)}</td><td><button type="button" data-personal-toggle="pins" data-personal-id="${esc(i.id)}" aria-pressed="${data.pins.includes(i.id)}" aria-label="${data.pins.includes(i.id)?"Desafixar":"Fixar"} ${esc(i.label)}" title="${data.pins.includes(i.id)?"Desafixar do topo":"Fixar no topo"}">${arenaIcon(data.pins.includes(i.id)?"pin":"unpin")}</button></td><td><button type="button" data-personal-toggle="favorites" data-personal-id="${esc(i.id)}" aria-pressed="${data.favorites.includes(i.id)}">${arenaIcon("star")} ${data.favorites.includes(i.id)?"Sim":"Não"}</button></td><td>${data.pins.includes(i.id)?`<button type="button" data-personal-move="-1" data-personal-id="${esc(i.id)}" aria-label="Mover ${esc(i.label)} para cima">↑</button><button type="button" data-personal-move="1" data-personal-id="${esc(i.id)}" aria-label="Mover ${esc(i.label)} para baixo">↓</button>`:""}</td><td><button type="button" data-personal-options="${esc(i.id)}">Cor e opções</button></td></tr>`).join("")}</tbody></table></div>`}</div><div class="toolbar personal-tools-footer">${item?'<button type="button" data-personal-settings>Todos os atalhos</button>':""}</div>`;
  dialog.dataset.item=id||"";if(!dialog.open)dialog.showModal();
}
document.addEventListener("contextmenu",e=>{const target=personalTarget(e.target);if(!target)return;e.preventDefault();showPersonalTools(target.id);});
document.addEventListener("keydown",e=>{
 if(e.key!=="ContextMenu" && !(e.shiftKey&&e.key==="F10"))return;
 const target=personalTarget(e.target);if(!target)return;
 e.preventDefault();showPersonalTools(target.id);
});
document.addEventListener("click",e=>{
 if(!e.target.closest('.arena-side-item[aria-disabled="true"]'))return;
 e.preventDefault();e.stopImmediatePropagation();
},true);
let personalPressTimer=null,personalPress=null,personalSuppressUntil=0;
document.addEventListener("pointerdown",e=>{
 if(!["touch","pen"].includes(e.pointerType)||e.isPrimary===false)return;const target=personalTarget(e.target);if(!target)return;
 clearTimeout(personalPressTimer);personalPress={x:e.clientX,y:e.clientY,id:target.id};
 personalPressTimer=setTimeout(()=>{personalSuppressUntil=Date.now()+1200;showPersonalTools(target.id);personalPress=null;},650);
},{passive:true});
const cancelPersonalPress=()=>{clearTimeout(personalPressTimer);personalPress=null;};
document.addEventListener("pointermove",e=>{if(personalPress&&Math.hypot(e.clientX-personalPress.x,e.clientY-personalPress.y)>10)cancelPersonalPress();},{passive:true});
for(const event of ["pointerup","pointercancel","scroll"])document.addEventListener(event,cancelPersonalPress,{passive:true,capture:true});
document.addEventListener("click",e=>{if(Date.now()<personalSuppressUntil && !e.target.closest("#arenaPersonalTools,#arenaGameBarSettings")){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-personal-settings],#arenaPersonalTools button");if(!b)return;
 try{
  if(b.hasAttribute("data-personal-close")){$("#arenaPersonalTools")?.close();return;}
  if(b.hasAttribute("data-personal-settings")){showPersonalTools();return;}
  if(b.dataset.personalOptions){showPersonalTools(b.dataset.personalOptions);return;}
  if(b.dataset.personalPanel){
    const prefs=readPersonalTools();
    if(b.dataset.personalPanel==="align")prefs.panelAlign=prefs.panelAlign==="end"?"start":"end";
    else prefs.panelColor="";
    savePersonalTools(prefs);applyPersonalColors();showPersonalTools();return;
  }
  const id=b.dataset.personalId;if(!personalCatalog().some(i=>i.id===id))throw Error("Função não disponível para sua conta.");
  const data=readPersonalTools(),dialog=$("#arenaPersonalTools"),current=dialog?.dataset.item||null;
  if(b.hasAttribute("data-personal-size"))data.sizes[id]=data.sizes[id]==="large"?"normal":"large";
  if(b.dataset.personalToggle){const key=b.dataset.personalToggle;if(!["pins","favorites","hidden","disabled"].includes(key))return;data[key]=data[key].includes(id)?data[key].filter(x=>x!==id):[...data[key],id];}
  if(b.dataset.personalColor){if(b.dataset.personalColor==="default")delete data.colors[id];else data.colors[id]=b.dataset.personalColor;}
  if(b.dataset.personalMove){const i=data.pins.indexOf(id),j=Math.max(0,Math.min(data.pins.length-1,i+Number(b.dataset.personalMove)));if(i>=0)[data.pins[i],data.pins[j]]=[data.pins[j],data.pins[i]];}
  savePersonalTools(data);render();applyPersonalColors();showPersonalTools(current);
 }catch(error){toast(error.message,true);}
});
document.addEventListener("change",event=>{
  const id=event.target.dataset.personalFreeColor;
  if(id && personalCatalog().some(item=>item.id===id)){
    const prefs=readPersonalTools();prefs.colors[id]=event.target.value;
    savePersonalTools(prefs);applyPersonalColors();return;
  }
  if(!event.target.matches("[data-personal-panel-color]"))return;
  const prefs=readPersonalTools();prefs.panelColor=event.target.value;
  savePersonalTools(prefs);applyPersonalColors();
});
function sidebarWidth(value){
  return Math.max(180,Math.min(420,Math.floor(innerWidth*.42),Number(value)||240));
}
let railDrag;
function saveSidebarWidth(width){
  const prefs=readPersonalTools();prefs.width=sidebarWidth(width);
  savePersonalTools(prefs);applyPersonalColors();
}
document.addEventListener("pointerdown",event=>{
  const handle=event.target.closest(".arena-sidebar-resize");
  if(!handle || event.button!==0)return;
  event.preventDefault();
  railDrag={handle,id:event.pointerId,width:$("#arenaSidebar").offsetWidth};
  handle.setPointerCapture(event.pointerId);
});
document.addEventListener("pointermove",event=>{
  if(railDrag?.id!==event.pointerId)return;
  railDrag.width=sidebarWidth(event.clientX);
  document.body.style.setProperty("--arena-user-rail",railDrag.width+"px");
});
document.addEventListener("lostpointercapture",event=>{
  if(railDrag?.id!==event.pointerId)return;
  const width=railDrag.width;railDrag=null;saveSidebarWidth(width);
});
document.addEventListener("keydown",event=>{
  if(!event.target.matches(".arena-sidebar-resize") || !["ArrowLeft","ArrowRight"].includes(event.key))return;
  event.preventDefault();saveSidebarWidth($("#arenaSidebar").offsetWidth+(event.key==="ArrowRight"?16:-16));
});
window.addEventListener("resize",()=>applyPersonalColors(),{passive:true});
new MutationObserver(()=>applyPersonalColors()).observe(app,{childList:true,subtree:true});
applyPersonalColors();

// Crachás de evento: identificação documental, sem autoridade de login.
let credentialRows=[],credentialLoaded=false,credentialBusy=false,credentialQuery="",credentialStatus="ativa";
const credentialDisplayModes={single:"Modalidade vinculada",all:"Todas as modalidades",hidden:"Sem modalidade no crachá"};
const credentialDisplaySession=new Map();
function credentialDisplayKey(id){
  return "arena-credential-display-v1:"+JSON.stringify([user?.uid||"",id]);
}
function credentialDisplay(id){
  const key=credentialDisplayKey(id);
  let choice=credentialDisplaySession.get(key);
  try { choice=choice||localStorage.getItem(key); } catch {}
  return Object.hasOwn(credentialDisplayModes,choice)?choice:"single";
}
function saveCredentialDisplay(id,choice){
  if(!Object.hasOwn(credentialDisplayModes,choice))return;
  const key=credentialDisplayKey(id);
  credentialDisplaySession.set(key,choice);
  try { localStorage.setItem(key,choice); } catch {}
}
function credentialDisplayOptions(choice){
  return Object.entries(credentialDisplayModes).map(([id,label])=>
    `<option value="${id}" ${id===choice?"selected":""}>${label}</option>`).join("");
}
function credentialSportLine(event,choice){
  if(choice==="hidden")return "";
  if(choice==="all")return "Todas as modalidades";
  return [event.sport,event.category].filter(Boolean).join(" • ");
}
function credentialValidityLabel(value) {
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/;
  return value ? value.replace(isoDate, "$3/$2/$1") : "Não informada";
}
function credentialIsExpired(record) {
  const now=new Date(),today=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
  return !!record.validUntil && record.validUntil<today;
}
function credentialEventOptions(championships){
  const editions=new Map();
  for(const event of championships){
    if(event.testData===true)continue;
    const key=JSON.stringify([event.name,event.season].map(value=>String(value||"").trim().toLocaleLowerCase("pt-BR")));
    const current=editions.get(key);
    if(!current||event.id<current.id)editions.set(key,event);
  }
  return [...editions.values()].sort((a,b)=>championshipTitle(a).localeCompare(championshipTitle(b),"pt-BR"))
    .map(event=>`<option value="${esc(event.id)}">${esc(championshipTitle(event))}</option>`).join("");
}
function credentialsPanel() {
  const eventOptions=credentialEventOptions(state.championships);
  const query=credentialQuery.toLocaleLowerCase("pt-BR");
  const all=credentialRows.filter(r=>state.championships.some(c=>c.id===r.eventId));
  const rows=all.filter(r=>(!credentialStatus||r.status===credentialStatus)&&[r.name,r.function,r.organization,r.id].join(" ").toLocaleLowerCase("pt-BR").includes(query));
  return `<section class="card"><h2>Credenciais de eventos</h2><p>Crachás de identificação para operadores, organização, arbitragem e apoio. Não criam contas e não concedem permissões no sistema. A lista e a emissão são exclusivas do administrador.</p><form id="event-credential"><div class="formgrid"><label>Edição do campeonato<select name="eventId" required><option value="">Selecione a edição</option>${eventOptions}</select></label><label>Conta existente opcional<select name="credentialUser"><option value="">Pessoa sem conta vinculada</option>${(state.users||[]).filter(u=>!u.deleted).map(u=>`<option value="${esc(u.id)}">${esc(u.name||u.email||u.id)}</option>`).join("")}</select></label><label>Nome completo<input name="name" maxlength="150" required></label><label>Função<input name="function" list="credentialFunctions" maxlength="80" required></label><datalist id="credentialFunctions"><option>Operador</option><option>Organização</option><option>Arbitragem</option><option>Apoio</option><option>Equipe técnica</option><option>Imprensa</option></datalist><label>Organização / equipe<input name="organization" maxlength="150"></label><label>Modalidade no crachá<select name="credentialDisplay"><option value="hidden" selected>Sem modalidade no crachá</option><option value="all">Todas as modalidades</option></select></label><label>Válida até<input type="date" name="validUntil" required></label></div><button class="primary" ${C.demo||credentialBusy||!eventOptions?"disabled":""}>Emitir e salvar credencial</button></form><p>O código é um identificador para conferência nesta lista, sem validação pública online. A revogação não altera um crachá já impresso: a organização deve consultar a situação atual.</p></section><section class="card"><h3>Credenciais emitidas</h3><div class="toolbar"><button type="button" data-credential-load ${C.demo||credentialBusy?"disabled":""}>${credentialLoaded?"Atualizar credenciais":"Consultar credenciais"}</button></div><div class="formgrid"><label>Pesquisar nome, função ou código<input name="credential-query" value="${esc(credentialQuery)}"></label><label>Situação<select name="credential-status"><option value="ativa" ${credentialStatus==="ativa"?"selected":""}>Ativas</option><option value="revogada" ${credentialStatus==="revogada"?"selected":""}>Revogadas</option><option value="" ${!credentialStatus?"selected":""}>Todas</option></select></label></div>${!credentialLoaded?'<p>Consulte a lista para carregar os registros do banco.</p>':`<div class="tablewrap"><table><thead><tr><th>Pessoa / código</th><th>Evento</th><th>Função / organização</th><th>Validade / situação</th><th>Ações</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}<small class="cell-sub">${esc(r.id)}</small></td><td>${esc(championshipTitle(state.championships.find(c=>c.id===r.eventId)))}</td><td>${esc(r.function)}<small class="cell-sub">${esc(r.organization)}</small></td><td>${esc(credentialValidityLabel(r.validUntil))}<br>${esc(r.status)}${credentialIsExpired(r)?" • VENCIDA":""}</td><td><label>Modalidade no crachá<select data-credential-display="${esc(r.id)}">${credentialDisplayOptions(credentialDisplay(r.id))}</select></label><button type="button" data-credential-print="${esc(r.id)}">Ver prévia</button>${r.status==="ativa"?`<button type="button" data-credential-revoke="${esc(r.id)}">Revogar</button>`:""}</td></tr>`).join("")}</tbody></table></div><p>${rows.length} credencial(is). Eventos reservados como teste não entram nesta lista.</p>`}</section>`;
}
async function printEventCredential(record) {
  const event=state.championships.find(c=>c.id===record.eventId);if(!event)throw Error("Evento indisponível nesta área.");
  const win=window.open("","_blank");if(!win)throw Error("Permita abrir a visualização de impressão neste navegador.");
  win.opener=null;win.document.open();win.document.write(credentialHTML(record,event));win.document.close();
  const back=win.document.createElement("button");
  back.type="button";back.className="credential-preview-back";back.textContent="Voltar";back.onclick=()=>win.close();
  win.document.body.prepend(back);
  const printCSS=win.document.createElement("style");
  printCSS.textContent=".credential-preview-back{min-height:44px;margin-bottom:10px}@media print{.credential-preview-back{display:none}}";
  win.document.head.append(printCSS);
  try {
    const {qrSvg}=await import("./vendor/arena-qrcode.js");
    if(win.closed)return;
    const qr=win.document.getElementById("credential-qr-image");
    qr.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(qrSvg(publicPanelURL(),""));
    await qr.decode();
    win.document.getElementById("credential-qr-enable").disabled=false;
  } catch {
    if(!win.closed)win.document.getElementById("credential-qr-error").textContent="QR Code indisponível nesta prévia.";
  }
}
function credentialHTML(record,event,branding=state.partners,preview=false) {
  const sportLine=credentialSportLine(event,preview?"single":credentialDisplay(record.id));
  const custom=window.ArenaDocuments?.active(branding,"credentials");
  const brand=position=>window.ArenaDocuments?.render(branding,"credentials",position,state.settings.logo||"",registrationStyleWithCurrentLogos().schoolLogo||"")||"";
  const logo=state.settings.logo||"",safe=/^https:\/\//i.test(logo)||/^data:image\/(png|jpeg|webp);base64,/i.test(logo);
  const sizingTools = preview ? "" : `<form class="tools" id="badge-size">
    <label>Orientação <select name="orientation"><option value="vertical">Vertical</option><option value="horizontal">Horizontal</option></select></label>
    <label>Largura (mm) <input name="width" type="number" min="40" max="180" step="0.1" value="90" required></label>
    <label>Altura (mm) <input name="height" type="number" min="40" max="180" step="0.1" value="130" required></label>
    <button type="submit">Imprimir / salvar em PDF</button>
    <fieldset class="credential-qr-tools">
      <legend>QR Code do painel público</legend>
      <label><input id="credential-qr-enable" name="includeQr" type="checkbox" disabled> Incluir QR Code</label>
      <fieldset id="credential-qr-adjust" disabled>
        <label>Tamanho (mm) <input name="qrSize" type="range" min="15" max="36" value="22"> <output id="credential-qr-size">22 mm</output></label>
        <label>Posição horizontal <input name="qrX" type="range" min="0" max="100" value="50"></label>
        <label>Posição vertical <input name="qrY" type="range" min="0" max="100" value="100"></label>
        <label>Rotação <select name="qrAngle"><option value="0">0°</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option></select></label>
        <button type="button" id="credential-qr-reset">Restaurar posição e tamanho</button>
      </fieldset>
      <p id="credential-qr-error" role="status"></p>
      <p>Arraste o QR Code com o mouse ou com o dedo. Confira se ele cobre algum texto antes de imprimir.</p>
    </fieldset>
    <p>Meça o espaço interno da capa. Na impressão, use escala de 100%.</p>
  </form>`;
  const sizingScript = preview ? "" : `<script>
    const form=document.getElementById("badge-size"), frame=document.querySelector(".badge-size-frame"), badge=frame.firstElementChild;
    const {orientation,width,height,includeQr,qrSize,qrX,qrY,qrAngle}=form.elements;
    const qr=document.getElementById("credential-qr"), image=document.getElementById("credential-qr-image");
    const inset=6;
    function qrBounds(){
      return {x:Math.max(0,frame.clientWidth-qr.offsetWidth-2*inset),
        y:Math.max(0,frame.clientHeight-qr.offsetHeight-2*inset)};
    }
    function placeQR(){
      const bounds=qrBounds();
      qr.style.left=inset+bounds.x*Number(qrX.value)/100+"px";
      qr.style.top=inset+bounds.y*Number(qrY.value)/100+"px";
    }
    function fit(){
      if(!form.checkValidity())return;
      frame.style.width=width.value+"mm";
      frame.style.height=height.value+"mm";
      badge.style.width=orientation.value==="horizontal"?"130mm":"90mm";
      qr.hidden=!includeQr.checked;
      document.getElementById("credential-qr-adjust").disabled=qr.hidden;
      qr.style.width=qrSize.value+"mm";
      image.style.transform="rotate("+qrAngle.value+"deg)";
      document.getElementById("credential-qr-size").value=qrSize.value+" mm";
      if(!qr.hidden)placeQR();
      const available=Math.max(1,frame.clientHeight-(qr.hidden?0:qr.offsetHeight+2*inset));
      const scale=Math.min(frame.clientWidth/badge.offsetWidth,available/badge.offsetHeight);
      badge.style.left=(frame.clientWidth-badge.offsetWidth*scale)/2+"px";
      badge.style.top=(available-badge.offsetHeight*scale)/2+"px";
      badge.style.transform="scale("+scale+")";
    }
    orientation.addEventListener("change",()=>{
      if((orientation.value==="horizontal")!==(Number(width.value)>Number(height.value))){
        const previous=width.value;width.value=height.value;height.value=previous;
      }
      fit();
    });
    form.addEventListener("input",event=>{if(event.target!==orientation)fit();});
    form.addEventListener("submit",event=>{event.preventDefault();fit();window.print();});
    document.getElementById("credential-qr-reset").onclick=()=>{
      qrSize.value="22";qrX.value="50";qrY.value="100";qrAngle.value="0";fit();
    };
    let drag=null;
    qr.addEventListener("pointerdown",event=>{
      if(!event.isPrimary||event.button!==0)return;
      drag={id:event.pointerId,x:event.clientX-qr.offsetLeft,y:event.clientY-qr.offsetTop};
      qr.setPointerCapture(event.pointerId);
    });
    qr.addEventListener("pointermove",event=>{
      if(drag?.id!==event.pointerId)return;
      const bounds=qrBounds();
      const percent=(offset,extent)=>extent?Math.min(100,Math.max(0,100*offset/extent)):0;
      qrX.value=percent(event.clientX-drag.x-inset,bounds.x);
      qrY.value=percent(event.clientY-drag.y-inset,bounds.y);
      placeQR();
    });
    qr.addEventListener("lostpointercapture",()=>{drag=null;});
    window.addEventListener("load",fit);
    window.addEventListener("beforeprint",fit);
    if(typeof ResizeObserver==="function")new ResizeObserver(fit).observe(badge);
    fit();
  </script>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Credencial • ${esc(record.name)}</title><style>@page{size:A4;margin:15mm}*{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#142832;background:#fff}.badge{width:90mm;min-height:130mm;border:2px solid #183e52;border-radius:5mm;padding:7mm;margin:10mm auto;text-align:center;overflow-wrap:anywhere}.logo{height:18mm;max-width:65mm;object-fit:contain}.function{margin:4mm 0;font-size:16px;font-weight:bold}.name{position:relative;isolation:isolate;margin:6mm 0 4mm;padding:4mm 3mm;font-size:24px;font-weight:bold;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.name-band{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}.code{font-size:10px;margin-top:7mm}.status{font-weight:bold;color:${record.status==="revogada"?"#9b1c1c":"#174f30"}}.tools{text-align:center;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;padding:8px}.tools p{flex-basis:100%;margin:0}.tools input{width:7em}.badge-size-frame{width:90mm;height:130mm;margin:10mm auto;position:relative;break-inside:avoid;border:2px solid #183e52;border-radius:5mm}.badge-size-frame>.badge{position:absolute;inset:0 auto auto 0;min-height:0;margin:0;border:0;transform-origin:top left}.credential-qr-tools{max-width:100%;min-width:0}.credential-qr-tools fieldset{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;border:0;margin:4px 0;padding:0;min-width:0}.credential-qr-tools input[type=checkbox]{width:auto}.credential-qr{position:absolute;z-index:5;margin:0;text-align:center;background:#fff;color:#142832;font:9px Arial;max-width:calc(100% - 12px);cursor:grab;touch-action:none;user-select:none}.credential-qr[hidden]{display:none}.credential-qr img{display:block;width:100%;aspect-ratio:1;pointer-events:none}.credential-qr figcaption{padding:1px 0 2px}@media print{.tools{display:none}}${partnerPrintCSS}</style></head><body>${sizingTools}${preview?"":'<div class="badge-size-frame">'}<article class="badge">${brand("header")}${!custom&&safe?`<img class="logo" src="${esc(logo)}" alt="Logo da organização">`:""}<p>${esc(state.settings.title)}</p><h2>${esc(championshipTitle(event))}</h2>${sportLine?`<p>${esc(sportLine)}</p>`:""}<div class="name"><svg class="name-band" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="100" fill="#163f55"/></svg>${esc(record.name)}</div><div class="function">${esc(record.function)}</div><p>${esc(record.organization||"Organização do evento")}</p><p>Válida até ${esc(credentialValidityLabel(record.validUntil))}</p><p class="status">${record.status!=="ativa"?"CREDENCIAL REVOGADA":credentialIsExpired(record)?"CREDENCIAL VENCIDA":"CREDENCIAL ATIVA"}</p><p class="code">Código ${esc(record.id)}<br>Conferência pela organização na lista de credenciais.<br>Identificação de evento sem concessão de acesso ao sistema.</p>${brand("footer")+brand("background")}<p class="code">WagnerBIZZA • Arena</p></article>${preview?"":'<figure id="credential-qr" class="credential-qr" hidden><img id="credential-qr-image" alt="QR Code do painel público"><figcaption>Acompanhe os jogos</figcaption></figure></div>'}${sizingScript}</body></html>`;
}

document.addEventListener("change",e=>{
 if(role!=="admin")return;
 if(e.target.dataset.credentialDisplay)saveCredentialDisplay(e.target.dataset.credentialDisplay,e.target.value);
 if(e.target.name==="credentialUser"){const person=(state.users||[]).find(u=>u.id===e.target.value);if(person)e.target.form.elements.name.value=person.name||"";}
 if(e.target.name==="credential-query"){credentialQuery=e.target.value;render();}
 if(e.target.name==="credential-status"){credentialStatus=e.target.value;render();}
});
document.addEventListener("submit",async e=>{
 if(e.target.id!=="event-credential")return;e.preventDefault();
 try{if(role!=="admin"||C.demo)throw Error("Emissão exclusiva do administrador conectado.");if(credentialBusy)return;const data=Object.fromEntries(new FormData(e.target));credentialBusy=true;render();const {credentialDisplay:display,...record}=data;const id=await cloud.issueCredential({...record,userId:data.credentialUser});if(id)saveCredentialDisplay(id,display);credentialRows=await cloud.eventCredentials();credentialLoaded=true;toast("Credencial emitida. Use Visualizar / imprimir na lista.");}catch(error){toast(error.message,true);}finally{credentialBusy=false;render();}
});
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-credential-load],[data-credential-print],[data-credential-revoke]");if(!b||role!=="admin")return;
 try{
  if(b.hasAttribute("data-credential-load")){if(C.demo)throw Error("Use a conta administrativa real.");credentialRows=await cloud.eventCredentials();credentialLoaded=true;render();}
  if(b.dataset.credentialPrint){const record=credentialRows.find(r=>r.id===b.dataset.credentialPrint);if(record)await printEventCredential(record);}
  if(b.dataset.credentialRevoke){if(!confirm("Revogar esta credencial? Isso não bloqueia a conta da pessoa no sistema."))return;await cloud.revokeCredential(b.dataset.credentialRevoke);credentialRows=await cloud.eventCredentials();render();toast("Credencial revogada.");}
 }catch(error){toast(error.message,true);}
});

// Fecha menus flutuantes e caixas modais pelo fundo, em qualquer dispositivo.
{
  const floatingBoxes = [
    ["#arenaWeather[open]", ".arena-weather-card"],
    ["#connectionIndicator[open]", "#connectionIndicator"],
    ["#arenaSidebar .arena-side-group[open]", "#arenaSidebar"],
  ];
  let pressedBackdrop = null;

  function backdropAt(event) {
    const dialog = event.target.closest?.("dialog:modal");
    if (!dialog) return null;
    if (dialog.id === "arenaTutorial") return event.target.closest("#arenaTourPanel") ? null : dialog;
    if (event.target !== dialog) return null;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return event.clientX < left || event.clientX >= right ||
      event.clientY < top || event.clientY >= bottom ? dialog : null;
  }

  document.addEventListener("pointerdown", event => {
    pressedBackdrop = event.isPrimary && event.button === 0 ? backdropAt(event) : null;
  }, true);
  document.addEventListener("pointercancel", () => { pressedBackdrop = null; }, true);
  document.addEventListener("click", event => {
    const dialog = pressedBackdrop;
    pressedBackdrop = null;
    if (dialog && event.detail > 0 && dialog === backdropAt(event)) {
      dialog.close();
      return;
    }
    if (document.querySelector("dialog:modal")) return;
    for (const [selector, boundary] of floatingBoxes) {
      for (const box of document.querySelectorAll(selector)) {
        const container = box.closest(boundary) || box;
        if (!container.contains(event.target)) box.open = false;
      }
    }
  }, true);
}

document.addEventListener("submit",event=>{
  if(admin || event.target.id!=="arenaPublicSearch")return;
  event.preventDefault();
  publicMatchQuery=event.target.elements.namedItem("publicMatchSearch").value;
  publicArea=publicMatchQuery.trim()?"search":"active";
  render();
  requestAnimationFrame(()=>scrollBelowPinnedCards($("#publicHubContent")));
});

document.addEventListener("input",event=>{
  if(admin || event.target.id!=="publicMatchSearch")return;
  publicMatchQuery=event.target.value;
  const results=$("#publicMatches");
  if(results)results.innerHTML=publicMatches(publicFilter);
  stopInvisibleTimeline();
});
