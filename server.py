"""Serve Ring Racer and coordinate shared races on one game server."""
import json
import random
import threading
import time
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parent
POLICY = json.loads((ROOT / "assets/bot-policy.json").read_text(encoding="utf-8"))
RINGS = [-12, 2, 16]
LOCK = threading.Lock()
RACES = {}
QUEUE = []
ACTIVE = None
MAX_RIDERS = 5

def identifier():
    return uuid.uuid4().hex

def player(name, bot=False):
    return {"id": identifier(), "name": name, "bot": bot, "x": -26.0,
            "score": 0, "hits": 0, "attempts": set(), "sprint": False,
            "elapsed": 0.0, "finished": False, "offsets": {}, "aims": {}}

def enqueue(name):
    if not QUEUE or len(QUEUE[-1]["players"]) >= MAX_RIDERS:
        QUEUE.append({"id": identifier(), "phase": "queued", "players": [], "deadline": None})
        if not ACTIVE and len(QUEUE) == 1:
            QUEUE[0]["phase"] = "waiting"
            QUEUE[0]["deadline"] = time.monotonic() + 10
    p = player(name)
    QUEUE[-1]["players"].append(p)
    return p, QUEUE[-1]

def strike(p, aim, ring_index=None):
    if p["finished"]:
        return
    options = [(abs(x - (p["x"] + 2.2)), i) for i, x in enumerate(RINGS)
               if i not in p["attempts"] and (ring_index is None or i == ring_index)]
    if not options:
        return
    distance, index = min(options)
    if distance > 1.45:
        return
    p["attempts"].add(index)
    error = abs(aim - 2.42)
    if error <= .25:
        p["hits"] += 1
        p["score"] += 125 if error <= .10 and distance <= .65 else 100

def make_bot(n):
    p = player(["Don Mateo", "Doña Carmen", "Don Julián", "Doña Rosa"][n % 4], True)
    p["offsets"] = {i: POLICY["reaction_offset"] + random.gauss(0, POLICY["reaction_noise"]) for i in range(3)}
    p["aims"] = {i: 2.42 + POLICY["aim_bias"] + random.gauss(0, POLICY["aim_noise"]) for i in range(3)}
    p["sprint"] = n % 2 == 0
    return p

def tick():
    global ACTIVE
    now = time.monotonic()
    if ACTIVE and ACTIVE["phase"] == "finished":
        ACTIVE = None
    if not ACTIVE and QUEUE and QUEUE[0].get("deadline") is None:
        QUEUE[0]["deadline"] = now + 10
        QUEUE[0]["phase"] = "waiting"
    if not ACTIVE and QUEUE and now >= QUEUE[0]["deadline"]:
        race = QUEUE.pop(0)
        if len(race["players"]) == 1:
            race["players"].extend([make_bot(i) for i in range(4)])
        race["phase"] = "running"
        race["last"] = now
        RACES[race["id"]] = race
        ACTIVE = race
    for race in list(RACES.values()):
        if race["phase"] != "running":
            continue
        dt = min(.1, now - race["last"])
        race["last"] = now
        for p in race["players"]:
            if p["finished"]:
                continue
            p["elapsed"] += dt
            p["x"] += dt * (7.2 if p["sprint"] else 5.8)
            if p["bot"]:
                for i, x in enumerate(RINGS):
                    if i not in p["attempts"] and x - (p["x"] + 2.2) <= p["offsets"][i]:
                        strike(p, p["aims"][i], i)
            for i, x in enumerate(RINGS):
                if p["x"] + 2.2 > x + 1.45:
                    p["attempts"].add(i)
            if p["x"] >= 26:
                p["x"] = 26
                p["finished"] = True
        if all(p["finished"] for p in race["players"]):
            race["phase"] = "finished"
            race["ended"] = now
    for key, race in list(RACES.items()):
        if race["phase"] == "finished" and now - race["ended"] > 600:
            del RACES[key]

def loop():
    while True:
        with LOCK:
            tick()
        time.sleep(.03)

def public(race):
    return {"id": race["id"], "phase": race["phase"],
            "countdown": max(0, round(race["deadline"] - time.monotonic(), 1)) if race.get("deadline") else None,
            "queue_position": QUEUE.index(race) + 1 if race in QUEUE else 0,
            "spectating": public(ACTIVE) if ACTIVE and ACTIVE is not race else None,
            "players": [{**{k: p[k] for k in ("id", "name", "bot", "x", "score", "hits", "elapsed", "finished")},
                         "attempts": sorted(p["attempts"])}
                        for p in race["players"]]}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def reply(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path)
        if path.path == "/api/status":
            return self.reply({"mode": "shared"})
        if path.path == "/api/current":
            with LOCK:
                data = public(ACTIVE) if ACTIVE else None
            return self.reply({"race": data})
        if path.path == "/api/race":
            key = parse_qs(path.query).get("id", [""])[0]
            with LOCK:
                race = RACES.get(key) or next((r for r in QUEUE if r["id"] == key), None)
                data = public(race) if race else None
            return self.reply(data or {"error": "Carrera no disponible"}, 200 if data else 404)
        if path.path.startswith("/api/"):
            return self.reply({"error": "Ruta desconocida"}, 404)
        return super().do_GET()

    def do_POST(self):
        global ACTIVE
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size > 4096:
                return self.reply({"error": "Solicitud demasiado grande"}, 400)
            data = json.loads(self.rfile.read(size))
        except (ValueError, TypeError):
            return self.reply({"error": "Datos inválidos"}, 400)
        path = urlparse(self.path).path
        with LOCK:
            tick()
            if path == "/api/join":
                name = str(data.get("name", "")).strip()[:24] or "Jinete"
                p, race = enqueue(name)
                return self.reply({"player": p["id"], "race": public(race)})
            key, pid = data.get("race"), data.get("player")
            race = RACES.get(key) or next((r for r in QUEUE if r["id"] == key), None)
            p = next((p for p in race["players"] if p["id"] == pid), None) if race else None
            if not p:
                return self.reply({"error": "Jugador no encontrado"}, 404)
            if path == "/api/leave" and race["phase"] in ("waiting", "queued"):
                race["players"].remove(p)
                if not race["players"]:
                    QUEUE.remove(race)
                return self.reply({"ok": True})
            if path == "/api/action" and race["phase"] == "running":
                p["sprint"] = bool(data.get("sprint", False))
                if data.get("strike"):
                    try:
                        aim = float(data.get("aim", 2.42))
                        strike(p, aim)
                    except (TypeError, ValueError):
                        pass
                return self.reply({"ok": True})
            return self.reply({"error": "La acción no está disponible"}, 400)

if __name__ == "__main__":
    threading.Thread(target=loop, daemon=True).start()
    print("Ring Racer disponible en http://localhost:8000", flush=True)
    ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
