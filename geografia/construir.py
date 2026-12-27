"""Extract the historic centre from a projected Ring Racer OSM aerial extract.

Usage: python geografia/construir.py path/to/santa-cruz-aerial.json
The convex hull of the four municipal first-ring avenues is an approximation,
not an official cadastral boundary. Coordinates are in metres, x east, z south.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import unicodedata

ORIGIN = [-17.783113432394256, -63.180403122295616]
RADIUS = 6371000
AVENUES = ('Avenida Cañoto', 'Avenida Uruguay', 'Avenida Argomosa', 'Avenida Viedma')
ROAD_KINDS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential',
              'unclassified', 'living_street', 'service', 'pedestrian', 'motorway_link',
              'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'}


def slug(value):
    value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower()
    return '-'.join(''.join(c if c.isalnum() else ' ' for c in value).split())


def cross(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])


def hull(points):
    points = sorted(set(map(tuple, points)))
    def half(items):
        result = []
        for p in items:
            while len(result) >= 2 and cross(result[-2], result[-1], p) <= 0:
                result.pop()
            result.append(p)
        return result
    return half(points)[:-1] + half(points[::-1])[:-1]


def clip_segment(a, b, boundary):
    """Clip a line to a counterclockwise convex polygon."""
    lo, hi = 0.0, 1.0
    for p, q in zip(boundary, boundary[1:] + boundary[:1]):
        ca, cb = cross(p, q, a), cross(p, q, b)
        if ca < 0 and cb < 0:
            return None
        if ca < 0 or cb < 0:
            t = ca / (ca - cb)
            if ca < 0:
                lo = max(lo, t)
            else:
                hi = min(hi, t)
    if lo > hi:
        return None
    return [tuple(round(a[i] + t*(b[i]-a[i]), 1) for i in range(2)) for t in (lo, hi)]


def clip_line(points, boundary):
    lines = []
    for a, b in zip(points, points[1:]):
        segment = clip_segment(a, b, boundary)
        if not segment or segment[0] == segment[1]:
            continue
        if lines and lines[-1][-1] == segment[0]:
            lines[-1].append(segment[1])
        else:
            lines.append(segment)
    return lines


def centroid(points):
    ring = points if points[0] == points[-1] else points + points[:1]
    area = sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(ring, ring[1:]))
    if abs(area) < 1e-6:
        return [sum(p[i] for p in points)/len(points) for i in range(2)]
    return [sum((a[i]+b[i])*(a[0]*b[1]-b[0]*a[1]) for a,b in zip(ring,ring[1:]))/(3*area)
            for i in range(2)]


def geographic(x, z):
    return [round(ORIGIN[0] - z/(RADIUS*math.pi/180), 7),
            round(ORIGIN[1] + x/(RADIUS*math.pi/180*math.cos(math.radians(ORIGIN[0]))), 7)]


def build(data):
    features = data['features']
    # Exclude continuations of similarly named avenues elsewhere in the city.
    boundary = hull(p for f in features if f.get('name') in AVENUES for p in f['points']
                    if abs(p[0]) < 1300 and abs(p[1]) < 1300)
    if len(boundary) < 3:
        raise ValueError('Missing first-ring avenue geometry')
    roads, landmarks = [], []
    for f in features:
        kind, name, points = f['kind'], f.get('name', ''), f['points']
        if len(points) < 2:
            continue
        if kind in ROAD_KINDS:
            for line in clip_line(points, boundary):
                fingerprint = json.dumps([name, line], ensure_ascii=False).encode()
                road = {'id': hashlib.sha256(fingerprint).hexdigest()[:16], 'name': name,
                        'kind': kind, 'points': line}
                if f.get('osmId'):
                    road['osmId'] = f['osmId']
                roads.append(road)
        elif kind == 'green' and name and any(w in slug(name).split('-') for w in ('plaza', 'plazuela', 'plazita', 'parque')):
            center = centroid(points)
            if not all(cross(a,b,center) >= 0 for a,b in zip(boundary, boundary[1:] + boundary[:1])):
                continue
            x,z = map(lambda v: round(v, 1), center)
            lat,lon = geographic(x,z)
            xs, zs = zip(*points)
            landmark = {'id': slug(name), 'name': name, 'x': x, 'z': z, 'lat': lat, 'lon': lon,
                        'width': round(max(xs)-min(xs), 1), 'depth': round(max(zs)-min(zs), 1),
                        'polygon': points}
            if f.get('osmId'):
                landmark['osmId'] = f['osmId']
            landmarks.append(landmark)
    return {'version': 1, 'source': 'https://www.openstreetmap.org/copyright',
            'attribution': '© OpenStreetMap contributors',
            'license': 'https://opendatacommons.org/licenses/odbl/1-0/',
            'boundaryReference': 'https://www.gmsantacruz.gob.bo/pdf/Codigo_de_Urbanismo_y_Obras_TOMO_III.pdf',
            'boundaryMethod': 'Convex hull of mapped first-ring avenues; approximate, not cadastral',
            'origin': ORIGIN, 'projection': 'local equirectangular metres, x east, z south',
            'boundary': boundary, 'roads': roads, 'landmarks': landmarks}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).with_name('centro.json'))
    args = parser.parse_args()
    data = json.loads(args.source.read_text(encoding='utf-8'))
    if data.get('origin') != ORIGIN:
        raise ValueError('Unexpected projection origin')
    result = build(data)
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"{len(result['roads'])} road segments, {len(result['landmarks'])} landmarks")
