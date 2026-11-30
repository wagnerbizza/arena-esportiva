const competitions = new Map([[71, "Brasileirão Série A"], [475, "Paulista"], [13, "Libertadores"]]);
const live = new Set(["1H", "HT", "2H", "ET", "BT", "P", "LIVE"]);
const finished = new Set(["FT", "AET", "PEN", "CANC", "PST", "ABD", "AWD", "WO"]);
const dateInBrazil = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });
const minute = 60000;

function competition(league) {
  return competitions.get(league.id) ||
    (league.country === "Brazil" && ["Paulista - A1", "Paulista A1"].includes(league.name) ? "Paulista" : null);
}

function shouldFetch(state, now, day, quotaDay) {
  if (state.error && now - Date.parse(state.attemptedAt) < 60 * minute) return false;
  const previous = state.data;
  if (!previous) return true;
  const remaining = previous.quotaDay === quotaDay ? previous.remainingRequests : null;
  if (remaining === 0) return false;
  if (previous.day !== day) return true;
  const nearGame = previous.games.some(game => {
    const elapsed = (now - Date.parse(game.date)) / minute;
    return !finished.has(game.status) && elapsed >= -10 && elapsed <= 180;
  });
  const interval = remaining !== null && remaining <= 6 ? 60 :
    remaining !== null && remaining <= 24 ? (nearGame ? 15 : 60) : nearGame ? 5 : 60;
  return now - Date.parse(previous.updatedAt) >= interval * minute - 30000;
}

async function fixtures(key, params) {
  const url = new URL("https://v3.football.api-sports.io/fixtures");
  url.search = new URLSearchParams({ timezone: "America/Sao_Paulo", ...params });
  const response = await fetch(url, {
    headers: { "x-apisports-key": key },
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const payload = await response.json();
  const errors = Object.keys(payload.errors ?? {}).map(name => name.toLowerCase());
  if (errors.length || !Array.isArray(payload.response)) {
    const kinds = ["requests", "rateLimit", "plan", "token", "key", "subscription"]
      .filter(name => errors.includes(name.toLowerCase()));
    throw new Error(kinds.length ? kinds.join(", ") : "resposta recusada");
  }
  const header = response.headers.get("x-ratelimit-requests-remaining");
  return { rows: payload.response, remaining: /^\d+$/.test(header ?? "") ? Number(header) : null };
}

function game(item) {
  const { fixture, teams, league, goals } = item;
  return {
    league: competition(league), round: league.round,
    home: teams.home.name, away: teams.away.name,
    homeLogo: teams.home.logo, awayLogo: teams.away.logo,
    date: fixture.date, status: fixture.status.short,
    minute: fixture.status.elapsed, extra: fixture.status.extra,
    events: Array.isArray(item.events) ? item.events.map(event => ({
      minute: event.time?.elapsed, extra: event.time?.extra, team: event.team?.name,
      player: event.player?.name, type: event.type, detail: event.detail,
    })) : null,
    score: [goals.home, goals.away],
  };
}

export default {
  async fetch(request, env) {
    if (request.method !== "GET" || new URL(request.url).pathname !== "/placares.json") {
      return new Response("Não encontrado", { status: 404 });
    }
    const state = await env.PLACARES.get("estado", "json");
    return Response.json({
      ...(state?.data ?? {}),
      sourceStatus: { attemptedAt: state?.attemptedAt ?? null, error: state?.error ?? null },
    }, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } });
  },

  async scheduled(controller, env) {
    const now = new Date(controller.scheduledTime);
    const day = dateInBrazil.format(now);
    const quotaDay = now.toISOString().slice(0, 10);
    const previous = await env.PLACARES.get("estado", "json") ?? {};
    if (!shouldFetch(previous, now, day, quotaDay)) return;
    const attemptedAt = now.toISOString();
    let data;
    try {
      if (!env.ARENA_FOOTBALL_KEY) throw new Error("segredo ARENA_FOOTBALL_KEY ausente");
      const result = await fixtures(env.ARENA_FOOTBALL_KEY, { date: day });
      const rows = result.rows.filter(item => competition(item.league));
      let remaining = result.remaining;
      let liveRows = new Map();
      if (remaining > 25 && rows.some(item => live.has(item.fixture.status.short) && !Array.isArray(item.events))) {
        remaining--;
        try {
          const details = await fixtures(env.ARENA_FOOTBALL_KEY, { live: "all" });
          remaining = details.remaining ?? remaining;
          liveRows = new Map(details.rows.map(item => [item.fixture.id, item]));
        } catch {
          console.warn("Lances indisponíveis. Os placares serão publicados.");
        }
      }
      data = { day, quotaDay, updatedAt: new Date().toISOString(), remainingRequests: remaining,
        games: rows.map(item => game(liveRows.get(item.fixture.id) ?? item)).sort((a, b) => a.date.localeCompare(b.date)) };
    } catch (error) {
      const known = /^(HTTP \d{3}|segredo ARENA_FOOTBALL_KEY ausente|resposta recusada|(?:requests|rateLimit|plan|token|key|subscription)(?:, (?:requests|rateLimit|plan|token|key|subscription))*)$/;
      const reason = known.test(error?.message) ? error.message : "consulta indisponível";
      await env.PLACARES.put("estado", JSON.stringify({ ...previous, attemptedAt, error: reason }));
      console.warn("API-Football: " + reason);
      return;
    }
    await env.PLACARES.put("estado", JSON.stringify({ attemptedAt, data }));
    console.info("Placares publicados.");
  },
};
