"""Generate street routes between Altillo and every ordered pair of plazas."""
import json
import math
from pathlib import Path
from generar_circuito import graph_for, shortest_path

HERE = Path(__file__).resolve().parent

def build(catalog):
    places = [{"id":"altillo", "name":"Altillo Beni", "x":-8.0, "z":0.0}] + catalog["landmarks"]
    targets = [(p["x"], p["z"]) for p in places]
    graph, anchors = graph_for(catalog["roads"], targets)
    routes = []
    for i in range(1,len(places)):
        for j in range(1,len(places)):
            if i == j:
                continue
            indices = [0,i,j,0]
            points, stops, legs = [], [], []
            distance = 0.0
            for n, k in enumerate(indices):
                anchor, offset = anchors[k]
                start = distance
                if n == 0:
                    points.append({"x":anchor[0],"z":anchor[1],"distanceMeters":0})
                else:
                    path = shortest_path(graph, anchors[indices[n-1]][0], anchor)
                    for a,b in zip(path,path[1:]):
                        distance += math.dist(a,b)
                        points.append({"x":b[0],"z":b[1],"distanceMeters":round(distance,3)})
                    legs.append({"from":places[indices[n-1]]["id"],"to":places[k]["id"],
                                 "startMeters":round(start,3),"endMeters":round(distance,3)})
                stops.append({"id":places[k]["id"],"name":places[k]["name"],
                              "x":targets[k][0],"z":targets[k][1],
                              "distanceMeters":round(distance,3),"pointIndex":len(points)-1,
                              "distanceToAnchorMeters":round(offset,3)})
            routes.append({"distanceMeters":round(distance,3),"points":points,
                           "checkpoints":stops,"legs":legs})
    return routes

if __name__ == "__main__":
    catalog=json.loads((HERE/"centro.json").read_text(encoding="utf-8"))
    routes=build(catalog)
    (HERE/"rutas-pueblo.json").write_text(json.dumps(routes,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print(f"{len(routes)} rutas generadas")
