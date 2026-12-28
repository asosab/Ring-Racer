"""Serve Ring Racer and coordinate shared races on one game server."""
import json
from collections import deque
import math
import os
import random
import sqlite3
import threading
import time
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from race_store import save_race
from social_room import SocialRoom
from geografia.almacen import load_catalog, ensure_catalog
from player_profiles import read_profile, save_profile, normalize
from relay_room import RelayRoom
from pueblo_room import PuebloRoom

ROOT = Path(__file__).resolve().parent
POLICY = json.loads((ROOT / "assets/bot-policy.json").read_text(encoding="utf-8"))
WORLD = load_catalog()
RINGS = [16]
LOCK = threading.Lock()
SOCIAL = SocialRoom()
RACES = {}
QUEUE = []
ACTIVE = None
MAX_RIDERS = 5
START_Z = (-2.7, -1.35, 0, 1.35, 2.7)
TRACK_EDGE = 3.2
PENDING_RESULTS = {}
NEXT_SAVE = 0

def persist_results(now):
    global NEXT_SAVE
    if now < NEXT_SAVE or not PENDING_RESULTS:
        return
    for key, result in list(PENDING_RESULTS.items()):
        try:
            save_race(result)
            del PENDING_RESULTS[key]
        except (OSError, sqlite3.Error) as error:
            print(f"No se pudo guardar la carrera {key}: {error}", flush=True)
    NEXT_SAVE = now + 10

def scare(race, now):
    if now < race["next_scare"]:
        return
    race["next_scare"] = now + random.uniform(1.5, 2.8)
    riders = [p for p in race["players"] if not p["finished"]]
    if not riders:
        return
    p = random.choice(riders)
    factor = random.choice((.72, 1.16))
    p["scare_until"] = now + .9
    p["scare_factor"] = factor
    race["effects"].append({"at": now - race["started"], "source": random.randrange(4),
                            "lane": p["lane"], "boost": factor > 1})

def identifier():
    return uuid.uuid4().hex

def player(name, bot=False, appearance=None):
    look = normalize({"name": name, "appearance": appearance})["appearance"]
    return {"id": identifier(), "name": name, "bot": bot, "x": -26.0,
            "appearance": look,
            "score": 0, "hits": 0, "attempts": set(), "sprint": False,
            "elapsed": 0.0, "finished": False, "offsets": {}, "aims": {},
            "hit_time": None, "slow_until": 0, "bump_at": -10, "lane": 0,
            "scare_until": 0, "scare_factor": 1, "z": 0.0, "steer": 0.0,
            "throttle": 1.0, "history": deque(maxlen=20), "struck": set(), "control_seq": -1}

def enqueue(name, appearance=None, mode="sortija"):
    if mode not in ("sortija", "postas", "pueblo"):
        raise ValueError("Modo de carrera desconocido")
    if not QUEUE or len(QUEUE[-1]["players"]) >= MAX_RIDERS or QUEUE[-1].get("mode", "sortija") != mode:
        QUEUE.append({"id": identifier(), "phase": "queued", "players": [], "deadline": None, "mode": mode})
        if not ACTIVE and len(QUEUE) == 1:
            QUEUE[0]["phase"] = "waiting"
            QUEUE[0]["deadline"] = time.monotonic() + 10
    p = player(name, appearance=appearance)
    QUEUE[-1]["players"].append(p)
    return p, QUEUE[-1]

def strike(p, aim, ring_index=None, aim_side=0, race=None, position=None):
    if (race and race.get("winner")) or (p["finished"] and position is None):
        return
    x, z, elapsed = position or (p["x"], p["z"], p["elapsed"])
    used = p["struck"] if position is not None else p["attempts"]
    options = [(abs(ring - (x + 2.2)), i) for i, ring in enumerate(RINGS)
               if i not in used and (ring_index is None or ring_index == i)]
    if not options:
        return
    distance, index = min(options)
    if distance > 1.45:
        return
    p["struck"].add(index)
    p["attempts"].add(index)
    if distance <= .65 and abs(aim - 2.42) <= .25 and abs(z + aim_side) <= .30:
        p["hits"] += 1
        p["hit_time"] = elapsed
        if race is not None:
            race["winner"] = p["id"]


def position_at(race, p, seen, now):
    """Interpolate only within the recent server history."""
    try:
        seen = float(seen)
        if not math.isfinite(seen):
            return None
        at = max(now - .35, min(now, race["started"] + seen))
    except (TypeError, ValueError, KeyError):
        return None
    history = p["history"]
    if not history:
        return None
    a = history[0]
    for b in history:
        if b[0] >= at:
            t = max(0, min(1, (at - a[0]) / max(.0001, b[0] - a[0])))
            return tuple(a[i] + (b[i] - a[i]) * t for i in (1, 2, 3))
        a = b
    return a[1:]


def bump(race, p, direction, now):
    if direction not in (-1, 1) or p["finished"] or now - p["bump_at"] < 1.5:
        return
    p["bump_at"] = now
    target = next((q for q in race["players"] if q["lane"] == p["lane"] + direction
                   and not q["finished"] and abs(q["x"] - p["x"]) <= 1.6), None)
    if target:
        target["slow_until"] = max(target["slow_until"], now + .8)

def make_bot(n):
    p = player(["Don Mateo", "Doña Carmen", "Don Julián", "Doña Rosa"][n % 4], True)
    p["appearance"] = {"sex": "mujer" if n % 2 else "hombre",
                       "color": ["azul", "rojo", "ocre", "crema"][n % 4]}
    p["offsets"] = {i: POLICY["reaction_offset"] + random.gauss(0, POLICY["reaction_noise"]) for i in range(len(RINGS))}
    p["aims"] = {i: 2.42 + POLICY["aim_bias"] + random.gauss(0, POLICY["aim_noise"]) for i in range(len(RINGS))}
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
        if race.get("mode") == "sortija" and len(race["players"]) == 1:
            race["players"].extend([make_bot(i) for i in range(4)])
        race["phase"] = "running"
        race["last"] = now
        race["started"] = now
        race["winner"] = None
        race["next_scare"] = now + random.uniform(1.5, 2.8)
        race["effects"] = []
        if race.get("mode") in ("postas", "pueblo"):
            relay = race["relay"] = (PuebloRoom() if race["mode"] == "pueblo" else RelayRoom())
            for p in race["players"]:
                relay.add_team(p["id"], p["name"], appearance=p["appearance"])
            relay.start()
            RACES[race["id"]] = race
            ACTIVE = race
            return tick()
        for i, p in enumerate(race["players"]):
            p["lane"] = i
            p["z"] = START_Z[i]
            p["history"].append((now, p["x"], p["z"], p["elapsed"]))
        RACES[race["id"]] = race
        ACTIVE = race
    for race in list(RACES.values()):
        if race["phase"] != "running":
            continue
        dt = min(.1, now - race["last"])
        race["last"] = now
        if race.get("mode") in ("postas", "pueblo"):
            race["relay"].tick(dt)
            if race["relay"].phase == "finished":
                race["phase"] = "finished"
                race["ended"] = now
                PENDING_RESULTS[race["id"]] = public(race)
            continue
        scare(race, now)
        for p in race["players"]:
            if p["finished"]:
                continue
            if p["bot"]:
                p["steer"] = max(-1, min(1, -p["z"] * 1.2)) if p["x"] > 2 else 0
            p["z"] = max(-TRACK_EDGE, min(TRACK_EDGE, p["z"] + p["steer"] * 2.5 * dt))
            speed = (7.2 if p["sprint"] else 5.8) * (.65 + .35 * p["throttle"]) * (.55 if now < p["slow_until"] else 1)
            if now < p["scare_until"]:
                speed *= p["scare_factor"]
            step = min(dt, max(0, (15 - p["x"]) / speed))
            p["elapsed"] += step
            p["x"] += step * speed
            p["history"].append((now, p["x"], p["z"], p["elapsed"]))
            if p["bot"]:
                for i, x in enumerate(RINGS):
                    if i not in p["attempts"] and x - (p["x"] + 2.2) <= p["offsets"][i]:
                        strike(p, p["aims"][i], i, race=race)
            for i, x in enumerate(RINGS):
                if p["x"] + 2.2 > x + 1.45:
                    p["attempts"].add(i)
            if p["x"] >= 15 - 1e-8:
                p["x"] = 15
                p["finished"] = True
        # Nearby horses can impede a rider coming from behind as they cross.
        for p in race["players"]:
            if p["finished"]:
                continue
            if any(not q["finished"] and 0 < q["x"] - p["x"] < 1.25
                   and abs(q["z"] - p["z"]) < .62 for q in race["players"] if q is not p):
                p["slow_until"] = max(p["slow_until"], now + .25)
        if all(p["finished"] for p in race["players"]):
            race["phase"] = "finished"
            race["ended"] = now
            PENDING_RESULTS[race["id"]] = public(race)
    persist_results(now)
    for key, race in list(RACES.items()):
        if race["phase"] == "finished" and now - race["ended"] > 600:
            del RACES[key]

def loop():
    while True:
        with LOCK:
            tick()
        time.sleep(.03)

def public(race):
    if race.get("mode") in ("postas", "pueblo"):
        return {"id": race["id"], "mode": race["mode"], "phase": race["phase"],
                "countdown": max(0, round(race["deadline"] - time.monotonic(), 1)) if race.get("deadline") else None,
                "queue_position": QUEUE.index(race) + 1 if race in QUEUE else 0,
                "players": [{k: p[k] for k in ("id", "name", "appearance")} for p in race["players"]],
                "relay": race["relay"].snapshot() if "relay" in race else None}
    return {"id": race["id"], "phase": race["phase"],
            "mode": "sortija", "winner": race.get("winner"),
            "effect_time": max(0, (race.get("ended", time.monotonic()) - race["started"])) if "started" in race else 0,
            "effects": race.get("effects", []),
            "countdown": max(0, round(race["deadline"] - time.monotonic(), 1)) if race.get("deadline") else None,
            "queue_position": QUEUE.index(race) + 1 if race in QUEUE else 0,
            "spectating": public(ACTIVE) if ACTIVE and ACTIVE is not race and ACTIVE.get("mode") != "postas" else None,
            "players": [{**{k: p[k] for k in ("id", "name", "bot", "appearance", "x", "z", "score", "hits", "elapsed", "finished", "hit_time", "lane")},
                         "stumbling": p["slow_until"] > time.monotonic(),
                         "scared": p["scare_until"] > time.monotonic(),
                         "attempts": sorted(p["attempts"])}
                        for p in race["players"]]}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):
        if not os.environ.get('RING_RACER_QUIET'):
            super().log_message(format, *args)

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
        if path.path == "/api/profile":
            key = parse_qs(path.query).get("id", [""])[0][:80]
            if not key:
                return self.reply({"error": "Falta el perfil"}, 400)
            try:
                return self.reply({"profile": read_profile(key)})
            except (OSError, sqlite3.Error):
                return self.reply({"error": "No se pudo cargar el perfil"}, 503)
        if path.path == "/api/status":
            return self.reply({"mode": "shared", "race_revision": "pueblo-1", "chat_revision": "spatial-1"})
        if path.path == "/api/world":
            return self.reply(WORLD)
        if path.path == "/api/world/places":
            return self.reply({"places": WORLD["landmarks"], "attribution": WORLD["attribution"]})
        if path.path == "/api/social":
            with LOCK:
                try:
                    data = SOCIAL.snapshot()
                except (OSError, sqlite3.Error):
                    return self.reply({"error": "No se pudo cargar el chat"}, 503)
            return self.reply(data)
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
        if path == "/api/profile":
            key = str(data.get("id", ""))[:80]
            if not key:
                return self.reply({"error": "Falta el perfil"}, 400)
            try:
                return self.reply({"profile": save_profile(key, data)})
            except (OSError, sqlite3.Error):
                return self.reply({"error": "No se pudo guardar el perfil"}, 503)
        with LOCK:
            if path in ("/api/presence", "/api/chat", "/api/social-leave"):
                try:
                    if path == "/api/presence":
                        SOCIAL.update(data)
                    elif path == "/api/chat":
                        SOCIAL.send(str(data.get("id", "")), data.get("text", ""))
                    else:
                        SOCIAL.visitors.pop(str(data.get("id", "")), None)
                    return self.reply(SOCIAL.snapshot(str(data.get("id", ""))[:80] if path != "/api/social-leave" else None))
                except (ValueError, TypeError, AttributeError):
                    return self.reply({"error": "Datos del visitante o mensaje inválidos"}, 400)
                except (OSError, sqlite3.Error):
                    return self.reply({"error": "No se pudo guardar el chat"}, 503)
            tick()
            if path == "/api/join":
                name = str(data.get("name", "")).strip()[:24] or "Jinete"
                try:
                    p, race = enqueue(name, data.get("appearance"), data.get("mode", "sortija"))
                except ValueError:
                    return self.reply({"error": "Modo de carrera desconocido"}, 400)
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
                if race.get("mode") in ("postas", "pueblo"):
                    try:
                        race["relay"].action(pid, data.get("steer", 0), data.get("throttle", 1), data.get("sprint", False))
                    except (TypeError, ValueError):
                        return self.reply({"error": "Control inválido"}, 400)
                    return self.reply({"ok": True})
                seq = data.get("seq")
                apply_controls = not isinstance(seq, int) or seq > p["control_seq"]
                if apply_controls and isinstance(seq, int):
                    p["control_seq"] = seq
                if apply_controls:
                    p["sprint"] = bool(data.get("sprint", False))
                def bounded(value, low, high, default):
                    try:
                        value = float(value)
                        return max(low, min(high, value)) if math.isfinite(value) else default
                    except (TypeError, ValueError):
                        return default
                if apply_controls:
                    p["steer"] = bounded(data.get("steer", 0), -1, 1, 0)
                    p["throttle"] = bounded(data.get("throttle", 1), 0, 1, 1)
                if data.get("bump") in (-1, 1):
                    bump(race, p, data["bump"], time.monotonic())
                if data.get("strike"):
                    try:
                        aim = float(data.get("aim", 2.42))
                        strike(p, bounded(aim, 1.9, 2.85, 2.42),
                               aim_side=bounded(data.get("aimSide", 0), -1.25, 1.25, 0),
                               race=race, position=position_at(race, p, data.get("seen"), time.monotonic()))
                    except (TypeError, ValueError):
                        pass
                return self.reply({"ok": True})
            return self.reply({"error": "La acción no está disponible"}, 400)

class GameHTTPServer(ThreadingHTTPServer):
    # Browsers request many scene modules at once during the first visit.
    request_queue_size = 128


if __name__ == "__main__":
    from mongo_store import database
    database()
    ensure_catalog()
    threading.Thread(target=loop, daemon=True).start()
    port = int(os.environ.get("PORT", "8000"))
    print(f"Ring Racer disponible en http://localhost:{port}", flush=True)
    GameHTTPServer((os.environ.get("RING_RACER_HOST", "0.0.0.0"), port), Handler).serve_forever()
