"""Build a relay route along the mapped streets in centro.json."""
import argparse
import heapq
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
STOPS = [
    ('altillo-salida', 'Altillo Beni · salida', (-8.0, 0.0)),
    ('plaza-24-de-septiembre', 'Plaza 24 de Septiembre', 'plaza-24-de-septiembre'),
    ('parque-el-arenal', 'Parque El Arenal', 'parque-el-arenal'),
    ('altillo-meta', 'Altillo Beni · meta', (-8.0, 0.0)),
]
EXCLUDED = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'service'}


def key(p):
    return tuple(round(v, 3) for v in p)


def subtract(a, b):
    return (a[0]-b[0], a[1]-b[1])


def cross(a, b):
    return a[0]*b[1] - a[1]*b[0]


def interpolate(a, b, t):
    return (a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t)


def project(point, a, b):
    v, w = subtract(b, a), subtract(point, a)
    length2 = v[0]**2 + v[1]**2
    t = max(0, min(1, (v[0]*w[0]+v[1]*w[1])/length2)) if length2 else 0
    return t, interpolate(a, b, t)


def intersection(a, b, c, d):
    r, s = subtract(b, a), subtract(d, c)
    den = cross(r, s)
    if abs(den) < 1e-9:
        return None
    ca = subtract(c, a)
    t, u = cross(ca, s)/den, cross(ca, r)/den
    if -1e-9 <= t <= 1+1e-9 and -1e-9 <= u <= 1+1e-9:
        return max(0, min(1, t)), max(0, min(1, u))
    return None


def graph_for(roads, targets):
    segments = [(tuple(a), tuple(b)) for road in roads if road['kind'] not in EXCLUDED
                for a,b in zip(road['points'], road['points'][1:]) if a != b]
    splits = [{0.0, 1.0} for _ in segments]
    # Split at street crossings as well as mapped vertices. The source lacks
    # elevation tags, so crossing streets are treated as connected.
    bounds = [(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]))
              for a,b in segments]
    for i,(a,b) in enumerate(segments):
        ax,az,bx,bz = bounds[i]
        for j in range(i):
            cx,cz,dx,dz = bounds[j]
            if bx < cx or dx < ax or bz < cz or dz < az:
                continue
            hit = intersection(a,b,*segments[j])
            if hit:
                splits[i].add(hit[0])
                splits[j].add(hit[1])
            else:
                # Handle shared endpoints on collinear segments.
                for p in segments[j]:
                    t, q = project(p,a,b)
                    if math.dist(p,q) < 0.001:
                        splits[i].add(t)
                for p in (a,b):
                    t, q = project(p,*segments[j])
                    if math.dist(p,q) < 0.001:
                        splits[j].add(t)
    anchors = []
    for target in targets:
        candidates = [(math.dist(target, q), i, t, q) for i,(a,b) in enumerate(segments)
                      for t,q in [project(target,a,b)]]
        if not candidates:
            raise ValueError('No hay calles transitables')
        distance, i, t, q = min(candidates)
        splits[i].add(t)
        anchors.append((key(q), distance))
    graph = {}
    for (a,b), ts in zip(segments, splits):
        nodes = [key(interpolate(a,b,t)) for t in sorted(ts)]
        for p,q in zip(nodes, nodes[1:]):
            if p == q:
                continue
            distance = math.dist(p,q)
            graph.setdefault(p, {})[q] = distance
            graph.setdefault(q, {})[p] = distance
    return graph, anchors


def shortest_path(graph, start, end):
    queue = [(0, start)]
    distances, previous = {start: 0}, {}
    while queue:
        distance, node = heapq.heappop(queue)
        if distance != distances[node]:
            continue
        if node == end:
            path = [end]
            while path[-1] != start:
                path.append(previous[path[-1]])
            return path[::-1]
        for neighbor, weight in graph.get(node, {}).items():
            candidate = distance + weight
            if candidate < distances.get(neighbor, math.inf):
                distances[neighbor] = candidate
                previous[neighbor] = node
                heapq.heappush(queue, (candidate, neighbor))
    raise ValueError(f'No hay ruta entre {start} y {end}')


def build(catalog):
    landmarks = {l['id']: (l['x'],l['z']) for l in catalog['landmarks']}
    targets = [landmarks[target] if isinstance(target, str) else target for _,_,target in STOPS]
    graph, anchors = graph_for(catalog['roads'], targets)
    route, checkpoints, legs = [], [], []
    distance = 0.0
    for i, ((stop_id, name, _), target, (anchor, offset)) in enumerate(zip(STOPS, targets, anchors)):
        start_distance = distance
        if i == 0:
            route.append({'x': anchor[0], 'z': anchor[1], 'distanceMeters': 0})
        else:
            path = shortest_path(graph, anchors[i-1][0], anchor)
            for p,q in zip(path,path[1:]):
                distance += math.dist(p,q)
                route.append({'x': q[0], 'z': q[1], 'distanceMeters': round(distance, 3)})
            legs.append({'from': STOPS[i-1][0], 'to': stop_id,
                         'startMeters': round(start_distance, 3), 'endMeters': round(distance, 3)})
        checkpoints.append({'id': stop_id, 'name': name, 'x': target[0], 'z': target[1],
                            'distanceMeters': round(distance, 3),
                            'anchor': {'x': anchor[0], 'z': anchor[1]},
                            'distanceToAnchorMeters': round(offset, 3), 'pointIndex': len(route)-1})
    return {'version': 1, 'origin': catalog['origin'], 'projection': catalog['projection'],
            'source': catalog['source'], 'attribution': catalog['attribution'],
            'method': 'Shortest street paths, undirected; crossings connected without elevation data. '
                      'Altillo anchor approximate; plaza stops are nearest mapped streets to polygon centres.',
            'distanceMeters': round(distance, 3), 'points': route, 'checkpoints': checkpoints, 'legs': legs}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=HERE/'centro.json')
    parser.add_argument('--output', type=Path, default=HERE/'circuito-postas.json')
    args = parser.parse_args()
    route = build(json.loads(args.catalog.read_text(encoding='utf-8')))
    args.output.write_text(json.dumps(route, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"Circuito de {route['distanceMeters']:.1f} m, {len(route['points'])} puntos")
