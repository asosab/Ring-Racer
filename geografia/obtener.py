"""Download a fresh, attributed OSM extract for construir.py (requires Internet)."""
import argparse
import json
import math
from pathlib import Path
import urllib.parse
import urllib.request

from construir import ORIGIN, RADIUS

BBOX = '(-17.795,-63.191,-17.771,-63.169)'
QUERY = ('[out:json][timeout:180];(' +
         'way["highway"]' + BBOX + ';' +
         'way["leisure"="park"]' + BBOX + ';' +
         'way["place"="square"]' + BBOX + ';' +
         'way["landuse"~"^(grass|recreation_ground)$"]' + BBOX + ';' +
         ');out geom;')


def project(lat, lon):
    scale = RADIUS * math.pi / 180
    return [round((lon-ORIGIN[1])*scale*math.cos(math.radians(ORIGIN[0])), 1),
            round((ORIGIN[0]-lat)*scale, 1)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    body = urllib.parse.urlencode({'data': QUERY}).encode()
    request = urllib.request.Request('https://overpass-api.de/api/interpreter', data=body,
                                     headers={'User-Agent': 'RingRacerGeography/1.0'})
    with urllib.request.urlopen(request, timeout=210) as response:
        result = json.load(response)
    if result.get('remark'):
        raise RuntimeError(result['remark'])
    features = []
    for way in result['elements']:
        tags = way.get('tags', {})
        kind = tags.get('highway', 'green')
        points = [project(p['lat'], p['lon']) for p in way.get('geometry', []) if 'lat' in p]
        if len(points) >= 2:
            features.append({'kind': kind, 'name': tags.get('name', ''), 'points': points,
                             'osmId': f"way/{way['id']}"})
    args.output.write_text(json.dumps({'origin': ORIGIN, 'source': 'https://www.openstreetmap.org/copyright',
                                      'features': features}, ensure_ascii=False), encoding='utf-8')
    print(f'{len(features)} vías descargadas')


if __name__ == '__main__':
    main()
