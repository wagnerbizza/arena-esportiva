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
day = datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()
def fetch_fixtures(params):
    request = Request("https://v3.football.api-sports.io/fixtures?" + urlencode(params),
                      headers={"x-apisports-key": key})
    with urlopen(request, timeout=25) as response:
        payload = json.load(response)
        remaining = response.headers.get("x-ratelimit-requests-remaining", "")
    if payload.get("errors") or not isinstance(payload.get("response"), list):
        raise ValueError("A fonte de placares recusou a consulta. Confira o plano e a cota.")
    return payload["response"], int(remaining) if remaining.isdecimal() else 0


try:
    fixtures, remaining = fetch_fixtures({"date": day, "timezone": "America/Sao_Paulo"})
except ValueError as error:
    raise SystemExit(str(error)) from None
competitions = {71: "Brasileirão Série A", 475: "Paulista", 13: "Libertadores"}
rows = []
live_statuses = {"1H", "HT", "2H", "ET", "BT", "P", "LIVE"}
now = datetime.now(timezone.utc)
# Reserve enough calls for the remaining scheduled 15-minute updates.
scheduled_left = sum(60 * hour + minute > 60 * now.hour + now.minute
                     for hour in range(24) for minute in (7, 22, 37, 52))
has_live = any(item["fixture"]["status"]["short"] in live_statuses
               and (item["league"]["id"] in competitions
                    or (item["league"].get("country") == "Brazil"
                        and item["league"]["name"] in {"Paulista - A1", "Paulista A1"}))
               and "events" not in item for item in fixtures)
live_fixtures = {}
if has_live and remaining > scheduled_left:
    try:
        live_rows, _ = fetch_fixtures({"live": "all", "timezone": "America/Sao_Paulo"})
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
               "games": sorted(rows, key=lambda row: row["date"])}, file, ensure_ascii=False)
