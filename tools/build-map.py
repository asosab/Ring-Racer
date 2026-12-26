"""Convert an OSM XML extract into the map used by Ring Racer."""
import json
from pathlib import Path
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
source = root / "assets" / "centro.osm"
tree = ET.parse(source).getroot()
nodes = {n.attrib["id"]: [float(n.attrib["lat"]), float(n.attrib["lon"])]
         for n in tree.findall("node")}
features = []
for way in tree.findall("way"):
    tags = {t.attrib["k"]: t.attrib["v"] for t in way.findall("tag")}
    kind = ("road" if tags.get("highway") in {
        "primary", "secondary", "tertiary", "residential", "pedestrian",
        "living_street", "unclassified", "service"
    } else "park" if tags.get("leisure") == "park" else
        "building" if "building" in tags else None)
    if not kind:
        continue
    points = [nodes[n.attrib["ref"]] for n in way.findall("nd") if n.attrib["ref"] in nodes]
    if len(points) < 2:
        continue
    features.append({"kind": kind, "name": tags.get("name", ""),
                     "points": [[round(a, 6), round(b, 6)] for a, b in points]})
out = {"attribution": "© OpenStreetMap contributors",
       "license": "https://opendatacommons.org/licenses/odbl/1-0/",
       "source": "https://www.openstreetmap.org/",
       "features": features}
(root / "assets" / "centro.json").write_text(
    json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{len(features)} elementos exportados")
