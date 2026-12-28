"""Carrera libre por las calles del centro, con rutas compartidas por partida."""
import json
import math
import random
from copy import deepcopy
from pathlib import Path
from relay_room import RelayRoute

ROUTES = Path(__file__).resolve().parent / "geografia" / "rutas-pueblo.json"

class PuebloRoom:
    def __init__(self, rng=None):
        self.rng = rng or random.Random()
        self.route = RelayRoute(self.rng.choice(json.loads(ROUTES.read_text(encoding="utf-8"))))
        self.teams = []
        self.phase = "waiting"
        self.elapsed = 0.0
        self.winner = None
        self.next_effect = 2.0
        self.events = []

    def add_team(self, team_id, name, bot=False, appearance=None):
        if self.phase != "waiting" or len(self.teams) >= 5:
            raise ValueError("La carrera está completa")
        self.teams.append({"id":str(team_id),"name":name,"bot":bot,
                           "appearance":deepcopy(appearance or {}),"distanceMeters":0.0,
                           "offsetMeters":0.0,"speed":0.0,"elapsed":0.0,"finished":False,
                           "slow":0.0,"boost":0.0,"controls":{"steer":0,"throttle":0}})

    def start(self):
        if len(self.teams) == 1:
            for i in range(4):
                self.add_team("bot-"+str(i), "Jinete "+str(i+1), True,
                              {"sex":"mujer" if i%2 else "hombre","color":["azul","rojo","ocre","crema"][i]})
        for i,t in enumerate(self.teams):
            t["offsetMeters"] = (i-(len(self.teams)-1)/2)*1.2
        self.phase = "running"

    def action(self, player, steer=0, throttle=0, sprint=False):
        t = next((t for t in self.teams if t["id"] == player and not t["bot"]), None)
        if not t or self.phase != "running":
            return False
        def bound(v, lo, hi):
            v=float(v)
            return max(lo,min(hi,v)) if math.isfinite(v) else 0
        t["controls"] = {"steer":bound(steer,-1,1),"throttle":bound(throttle,-1,1)}
        return True

    def tick(self, dt):
        if self.phase != "running":
            return
        dt=max(0,min(.1,dt))
        self.elapsed += dt
        active=[t for t in self.teams if not t["finished"]]
        if self.elapsed >= self.next_effect and active:
            self.next_effect=self.elapsed+self.rng.uniform(2,5)
            t=self.rng.choice(active)
            boost=self.rng.choice((True,False))
            t["boost" if boost else "slow"]=1.0
            self.events.append({"at":self.elapsed,"player":t["id"],"boost":boost})
            self.events=self.events[-12:]
        old={t["id"]:(t["distanceMeters"],t["offsetMeters"]) for t in active}
        finishes=[]
        for i,t in enumerate(self.teams):
            if t["finished"]:
                continue
            d,z=old[t["id"]]
            c=t["controls"]
            if t["bot"]:
                target=1.8*math.sin(d*.035+i*1.7)
                c={"steer":max(-1,min(1,(target-z)*1.5)),"throttle":1}
            acceleration=5*c["throttle"] if c["throttle"] else -1.8
            speed=max(0,min(11,t["speed"]+acceleration*dt))
            if t["slow"]>0: speed=min(speed,5)
            if t["boost"]>0: speed=min(13,speed+3*dt)
            t["slow"]=max(0,t["slow"]-dt)
            t["boost"]=max(0,t["boost"]-dt)
            if any(q is not t and abs(old[q["id"]][0]-d)<1.8 and
                   abs(old[q["id"]][1]-z)<.85 for q in active):
                speed*=max(0,1-2*dt)
            t["speed"]=speed
            t["offsetMeters"]=max(-3,min(3,z+c["steer"]*3*dt))
            advance=speed*dt
            t["distanceMeters"]=min(self.route.length,d+advance)
            if d+advance >= self.route.length:
                t["elapsed"]=self.elapsed-dt+(self.route.length-d)/speed
                t["finished"]=True
                finishes.append(t)
            else:
                t["elapsed"]+=dt
        if finishes and self.winner is None:
            self.winner=min(finishes,key=lambda t:t["elapsed"])["id"]
        if all(t["finished"] for t in self.teams):
            self.phase="finished"

    def snapshot(self):
        teams=deepcopy(self.teams)
        for t in teams:
            t.pop("controls",None)
            t["position"]=self.route.position_at(t["distanceMeters"],t["offsetMeters"])
            t["progress"]=t["distanceMeters"]/self.route.length
        ranking=sorted(teams,key=lambda t:(-t["distanceMeters"],t["elapsed"]))
        return {"phase":self.phase,"elapsed":self.elapsed,"winner":self.winner,
                "distanceMeters":self.route.length,"teams":teams,"ranking":[t["id"] for t in ranking],
                "checkpoints":self.route.checkpoints,
                "events":deepcopy(self.events)}
