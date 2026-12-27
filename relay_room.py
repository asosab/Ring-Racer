"""Simulación de postas de Ring Racer. El coordinador externo gestiona cola y reloj.

Las distancias y posiciones de la ruta están expresadas en metros. Cada equipo
controla una montura por tramo y el relevo ocurre automáticamente al cruzar el
checkpoint. Una instancia representa una sola carrera.
"""
from bisect import bisect_right
from copy import deepcopy
import json
import math
from pathlib import Path


DEFAULT_ROUTE = Path(__file__).resolve().parent / "geografia" / "circuito-postas.json"
MAX_TEAMS = 5
CRUISE_SPEED = 7.2
SPRINT_SPEED = 9.0
LATERAL_SPEED = 2.6
DEFAULT_HALF_WIDTH = 3.6


def _number(value):
    value = float(value)
    if not math.isfinite(value):
        raise ValueError("Se esperaba un número finito")
    return value


def _clamp(value, low, high):
    return max(low, min(high, value))


class RelayRoute:
    """Lee el circuito generado por geografia y permite interpolar posiciones."""

    def __init__(self, data):
        self.points = [(_number(p["distanceMeters"]), _number(p["x"]), _number(p["z"]))
                       for p in data["points"]]
        if len(self.points) < 2 or abs(self.points[0][0]) > .01:
            raise ValueError("La ruta debe comenzar en cero y tener al menos dos puntos")
        self.distances = [p[0] for p in self.points]
        if any(b <= a for a, b in zip(self.distances, self.distances[1:])):
            raise ValueError("Las distancias de la ruta deben crecer")
        self.length = self.distances[-1]
        self.checkpoints = [dict(c) for c in data["checkpoints"]]
        self.legs = [dict(leg) for leg in data["legs"]]
        if len(self.legs) != 3 or len(self.checkpoints) != 4:
            raise ValueError("Se requieren tres tramos y cuatro puntos de relevo")
        ends = [_number(c["distanceMeters"]) for c in self.checkpoints]
        if (abs(ends[0]) > .01 or abs(ends[-1] - self.length) > .5
                or any(b <= a for a, b in zip(ends, ends[1:]))):
            raise ValueError("Los checkpoints no corresponden a la ruta")
        for i, leg in enumerate(self.legs):
            if (abs(_number(leg["startMeters"]) - ends[i]) > .5
                    or abs(_number(leg["endMeters"]) - ends[i+1]) > .5):
                raise ValueError("Los tramos deben coincidir con los checkpoints")
        # Use the final polyline distance for consistent interpolation and finish.
        self.ends = ends[1:]
        self.ends[-1] = self.length
        self.name = str(data.get("name", "Circuito de postas del centro"))

    @classmethod
    def load(cls, path=DEFAULT_ROUTE):
        with Path(path).open(encoding="utf-8") as stream:
            return cls(json.load(stream))

    def position_at(self, distance, offset=0):
        """Posición x/z y rumbo en radianes, medido desde el eje x hacia z."""
        distance = _clamp(distance, 0, self.length)
        i = min(len(self.points)-2, max(0, bisect_right(self.distances, distance)-1))
        a, b = self.points[i], self.points[i+1]
        t = (distance-a[0])/(b[0]-a[0])
        dx, dz = b[1]-a[1], b[2]-a[2]
        size = math.hypot(dx, dz)
        if size < 1e-9:
            return {"x":a[1], "z":a[2], "heading":0.0}
        return {"x":a[1]+t*dx-offset*dz/size,
                "z":a[2]+t*dz+offset*dx/size,
                "heading":math.atan2(dz, dx)}


class RelayRoom:
    """Una carrera de hasta cinco equipos. Llamar tick(dt) desde el servidor.

    add_team(id, name, bot=False, appearance=None) antes de start(). action()
    mantiene el último control recibido. snapshot() devuelve datos serializables.
    El llamador debe serializar las llamadas si comparte la instancia entre hilos.
    """

    def __init__(self, route=None, bot_fill=True):
        self.route = route if isinstance(route, RelayRoute) else (
            RelayRoute(route) if isinstance(route, dict) else RelayRoute.load(route or DEFAULT_ROUTE))
        self.bot_fill = bot_fill
        self.phase = "waiting"
        self.teams = []
        self.elapsed = 0.0
        self.events = []

    def add_team(self, team_id, name, bot=False, appearance=None):
        if self.phase != "waiting" or len(self.teams) >= MAX_TEAMS:
            raise ValueError("La carrera ya comenzó o está completa")
        team_id = str(team_id)
        if not team_id or any(t["id"] == team_id for t in self.teams):
            raise ValueError("El equipo necesita un identificador único")
        self.teams.append({"id":team_id, "name":str(name)[:40], "bot":bool(bot),
                           "appearance":deepcopy(appearance or {}), "distanceMeters":0.0,
                           "offsetMeters":0.0, "legIndex":0, "elapsed":0.0,
                           "legTimes":[], "finished":False,
                           "controls":{"steer":0.0, "throttle":1.0, "sprint":False}})

    def start(self):
        if self.phase != "waiting" or not self.teams:
            raise ValueError("Se necesita una carrera en espera con al menos un equipo")
        if self.bot_fill and sum(not t["bot"] for t in self.teams) == 1:
            i = 1
            while len(self.teams) < MAX_TEAMS:
                bot_id = f"bot-{i}"
                if not any(t["id"] == bot_id for t in self.teams):
                    self.add_team(bot_id, f"Equipo {i}", bot=True)
                i += 1
        count = len(self.teams)
        for i, team in enumerate(self.teams):
            team["offsetMeters"] = 0.0 if count == 1 else -2.4+4.8*i/(count-1)
        self.phase = "running"

    def action(self, team_id, steer=0, throttle=1, sprint=False):
        if self.phase != "running":
            return False
        team = next((t for t in self.teams if t["id"] == str(team_id)), None)
        if team is None or team["bot"] or team["finished"]:
            return False
        team["controls"] = {"steer":_clamp(_number(steer), -1, 1),
                            "throttle":_clamp(_number(throttle), 0, 1),
                            "sprint":bool(sprint)}
        return True

    def _bot_controls(self, team, index):
        # Move across the street to pass a nearby rider, with a gentle baseline weave.
        target = 1.25*math.sin(team["distanceMeters"]*.045+index*1.7)
        for other in self.teams:
            if other is team or other["finished"]:
                continue
            ahead = other["distanceMeters"]-team["distanceMeters"]
            if -.3 < ahead < 4 and abs(other["offsetMeters"]-team["offsetMeters"]) < 1.1:
                target = -2.5 if other["offsetMeters"] > 0 else 2.5
                break
        return {"steer":_clamp((target-team["offsetMeters"])*1.3, -1, 1),
                "throttle":.88+.025*(index % 4), "sprint":True}

    def _step(self, dt):
        active = [t for t in self.teams if not t["finished"]]
        old = {t["id"]:(t["distanceMeters"], t["offsetMeters"]) for t in active}
        for i, team in enumerate(self.teams):
            if team["finished"]:
                continue
            controls = self._bot_controls(team, i) if team["bot"] else team["controls"]
            distance, offset = old[team["id"]]
            speed = (SPRINT_SPEED if controls["sprint"] else CRUISE_SPEED)*controls["throttle"]
            # Contact slows the rider approaching from behind; street position is free.
            for other in active:
                if other is team:
                    continue
                other_d, other_z = old[other["id"]]
                if 0 <= other_d-distance < 1.4 and abs(other_z-offset) < .72:
                    speed *= .65
                    break
            advance = min(speed*dt, self.route.length-distance)
            move_dt = advance/speed if speed > 0 else dt
            team["distanceMeters"] = distance+advance
            team["offsetMeters"] = _clamp(offset+controls["steer"]*LATERAL_SPEED*move_dt,
                                           -DEFAULT_HALF_WIDTH, DEFAULT_HALF_WIDTH)
            before_time = team["elapsed"]
            team["elapsed"] += move_dt
            while team["legIndex"] < 3 and team["distanceMeters"] >= self.route.ends[team["legIndex"]]-1e-8:
                leg = team["legIndex"]
                crossing = before_time + (self.route.ends[leg]-distance)/speed if speed > 0 else before_time
                previous = sum(team["legTimes"])
                team["legTimes"].append(max(0.0, crossing-previous))
                team["legIndex"] += 1
                self.events.append({"type":"handoff" if leg < 2 else "finish", "teamId":team["id"],
                                    "fromLeg":leg, "toLeg":leg+1 if leg < 2 else None,
                                    "checkpointId":self.route.checkpoints[leg+1]["id"], "elapsed":crossing})
                if leg == 2:
                    team["finished"] = True
                    team["elapsed"] = crossing
                    team["distanceMeters"] = self.route.length
                    break
        self.elapsed += dt
        if all(t["finished"] for t in self.teams):
            self.phase = "finished"
            self.elapsed = max(t["elapsed"] for t in self.teams)

    def tick(self, dt):
        """Avanza segundos de simulación. Subpasos estables para intervalos largos."""
        dt = _number(dt)
        if dt < 0 or dt > 3600:
            raise ValueError("dt debe estar entre 0 y 3600 segundos")
        while dt > 1e-9 and self.phase == "running":
            step = min(.1, dt)
            self._step(step)
            dt -= step

    def snapshot(self):
        teams = deepcopy(self.teams)
        for team in teams:
            team.pop("controls", None)
            team["position"] = self.route.position_at(team["distanceMeters"], team["offsetMeters"])
            team["progress"] = team["distanceMeters"]/self.route.length
            team["activeLeg"] = None if team["finished"] else team["legIndex"]
        ranking = sorted(teams, key=lambda t: (-t["distanceMeters"], t["elapsed"]))
        return {"phase":self.phase, "elapsed":self.elapsed, "distanceMeters":self.route.length,
                "teams":teams, "ranking":[t["id"] for t in ranking], "events":deepcopy(self.events)}
