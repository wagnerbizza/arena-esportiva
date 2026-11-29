import json
import os
import sys
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.error import URLError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

key = os.environ.get("ARENA_FOOTBALL_KEY")
if not key:
    raise SystemExit("Configure o segredo ARENA_FOOTBALL_KEY.")
now = datetime.now(timezone.utc)
day = now.astimezone(ZoneInfo("America/Sao_Paulo")).date().isoformat()


def should_fetch(previous, current, local_day, manual=False):
    same_quota_day = previous.get("quotaDay") == current.date().isoformat()
    remaining = previous.get("remainingRequests") if same_quota_day else None
    if remaining is not None and remaining <= 0:
        return False
    if manual or previous.get("day") != local_day:
        return True

    try:
        updated = datetime.fromisoformat(previous["updatedAt"])
    except (KeyError, TypeError, ValueError):
        return True

    interval = 60
    for game in previous.get("games", []):
        if game.get("status") in {"FT", "AET", "PEN", "CANC", "PST", "ABD", "AWD", "WO"}:
            continue
        try:
            kickoff = datetime.fromisoformat(game["date"])
        except (KeyError, TypeError, ValueError):
            continue
        if kickoff.tzinfo is not None and -10 <= (current - kickoff).total_seconds() / 60 <= 180:
            interval = 5
            break
    if remaining is not None and remaining <= 24:
        interval = max(interval, 15)
    if remaining is not None and remaining <= 6:
        interval = 60
    return updated.tzinfo is None or (current - updated).total_seconds() >= interval * 60 - 30


previous = {}
if len(sys.argv) > 2:
    try:
        with open(sys.argv[2], encoding="utf-8") as file:
            previous = json.load(file)
    except (FileNotFoundError, ValueError):
        pass
manual = (
    os.getenv("GITHUB_EVENT_NAME") == "workflow_dispatch"
    and os.getenv("ARENA_DISPATCH_SOURCE") != "cloudflare"
)
if not should_fetch(previous, now, day, manual=manual):
    print("Consulta dispensada pelo intervalo ou pela cota diária.")
    sys.exit(0)


def fetch_fixtures(params):
    request = Request("https://v3.football.api-sports.io/fixtures?" + urlencode(params),
                      headers={"x-apisports-key": key})
    with urlopen(request, timeout=25) as response:
        payload = json.load(response)
        remaining = response.headers.get("x-ratelimit-requests-remaining", "")
    if payload.get("errors") or not isinstance(payload.get("response"), list):
        raise ValueError("A fonte de placares recusou a consulta. Confira o plano e a cota.")
    return payload["response"], int(remaining) if remaining.isdecimal() else None


try:
    fixtures, remaining = fetch_fixtures({"date": day, "timezone": "America/Sao_Paulo"})
except ValueError as error:
    raise SystemExit(str(error)) from None
competitions = {71: "Brasileirão Série A", 475: "Paulista", 13: "Libertadores"}
rows = []
live_statuses = {"1H", "HT", "2H", "ET", "BT", "P", "LIVE"}
has_live = any(item["fixture"]["status"]["short"] in live_statuses
               and (item["league"]["id"] in competitions
                    or (item["league"].get("country") == "Brazil"
                        and item["league"]["name"] in {"Paulista - A1", "Paulista A1"}))
               and "events" not in item for item in fixtures)
live_fixtures = {}
if has_live and remaining is not None and remaining > 25:
    try:
        remaining -= 1
        live_rows, live_remaining = fetch_fixtures({"live": "all", "timezone": "America/Sao_Paulo"})
        if live_remaining is not None:
            remaining = live_remaining
        live_fixtures = {item["fixture"]["id"]: item for item in live_rows}
    except (ValueError, URLError, TimeoutError):
        print("Lances indisponíveis nesta consulta. Publicando os placares do dia.")

for item in fixtures:
    item = live_fixtures.get(item["fixture"]["id"], item)
    league, fixture, teams, goals = (item[key] for key in ("league", "fixture", "teams", "goals"))
    competition = competitions.get(league["id"])
    if not competition and league.get("country") == "Brazil" and league["name"] in {"Paulista - A1", "Paulista A1"}:
        competition = "Paulista"
    if not competition:
        continue
    rows.append({"league": competition, "round": league.get("round", ""),
                 "home": teams["home"]["name"], "away": teams["away"]["name"],
                 "homeLogo": teams["home"].get("logo", ""), "awayLogo": teams["away"].get("logo", ""),
                 "date": fixture["date"], "status": fixture["status"]["short"],
                 "minute": fixture["status"].get("elapsed"),
                 "extra": fixture["status"].get("extra"),
                 "events": [
                     {"minute": event.get("time", {}).get("elapsed"),
                      "extra": event.get("time", {}).get("extra"),
                      "team": (event.get("team") or {}).get("name"),
                      "player": (event.get("player") or {}).get("name"),
                      "type": event.get("type"), "detail": event.get("detail")}
                     for event in item.get("events", [])
                 ] if isinstance(item.get("events"), list) else None,
                 "score": [goals["home"], goals["away"]]})
with open(sys.argv[1], "w", encoding="utf-8") as file:
    json.dump({"day": day, "updatedAt": datetime.now(timezone.utc).isoformat(),
               "quotaDay": now.date().isoformat(), "remainingRequests": remaining,
               "games": sorted(rows, key=lambda row: row["date"])}, file, ensure_ascii=False)
