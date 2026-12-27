"""Build the aerial map from public OpenStreetMap geometry.

Run from any directory with Python 3. Network access to Overpass is required.
"""
import gzip
import json
import math
from pathlib import Path
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
LAT, LON = -17.783113432394256, -63.180403122295616
EARTH = 6371000
SCALE = math.pi / 180 * EARTH
COS = math.cos(math.radians(LAT))
CITY = "(-17.91,-63.34,-17.65,-63.04)"
LOCAL = "(-17.789,-63.187,-17.777,-63.174)"


def query(body):
    statement = "[out:json][timeout:180];" + body + "out geom;"
    url = "https://overpass-api.de/api/interpreter?" + urllib.parse.urlencode({"data": statement})
    request = urllib.request.Request(url, headers={
        "User-Agent": "RingRacerMap/1.0 (OpenStreetMap attribution in application)",
        "Accept-Encoding": "gzip",
    })
    with urllib.request.urlopen(request, timeout=210) as response:
        data = response.read()
        if response.headers.get("Content-Encoding") == "gzip":
            data = gzip.decompress(data)
    result = json.loads(data)
    if result.get("remark"):
        raise RuntimeError(result["remark"])
    return result["elements"]


def project(point):
    return [round((point["lon"] - LON) * SCALE * COS, 1),
            round((LAT - point["lat"]) * SCALE, 1)]


def simplify(points, tolerance):
    if len(points) <= 2:
        return points
    x, y = points[0]
    dx, dy = points[-1][0] - x, points[-1][1] - y
    length = dx * dx + dy * dy
    maximum, index = 0, 0
    for i, (px, py) in enumerate(points[1:-1], 1):
        t = max(0, min(1, ((px - x) * dx + (py - y) * dy) / length)) if length else 0
        distance = (px - x - t * dx) ** 2 + (py - y - t * dy) ** 2
        if distance > maximum:
            maximum, index = distance, i
    if maximum > tolerance * tolerance:
        return simplify(points[:index + 1], tolerance)[:-1] + simplify(points[index:], tolerance)
    return [points[0], points[-1]]


def main():
    roads = query('way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]' + CITY + ";")
    areas = query('(way["leisure"="park"]' + CITY + ';way["landuse"~"^(forest|grass|recreation_ground|residential|commercial|industrial|retail)$"]' + CITY + ';way["natural"="water"]' + CITY + ';);')
    local = query('(way["building"]' + LOCAL + ';way["highway"="service"]' + LOCAL + ';);')
    features = []
    for way in roads + areas + local:
        tags = way.get("tags", {})
        kind = tags.get("highway") or ("building" if "building" in tags else
               "water" if tags.get("natural") == "water" else
               "urban" if tags.get("landuse") in ("residential", "commercial", "industrial", "retail") else "green")
        points = [project(p) for p in way.get("geometry", []) if "lat" in p]
        if len(points) < 2:
            continue
        if kind not in ("building", "green", "water", "urban"):
            points = simplify(points, 0.35 if any(abs(p[0]) < 1600 and abs(p[1]) < 1600 for p in points) else 2)
        if len(points) < 2:
            continue
        features.append({"kind": kind, "name": tags.get("name", ""), "points": points})
    output = {"source": "https://www.openstreetmap.org/copyright",
              "attribution": "© OpenStreetMap contributors",
              "origin": [LAT, LON], "features": features}
    target = ROOT / "assets" / "santa-cruz-aerial.json"
    target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(features)} features, {target.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
