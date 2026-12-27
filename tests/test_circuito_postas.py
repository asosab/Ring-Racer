import json
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'geografia'))
import generar_circuito as circuito


class CircuitoPostasTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = json.loads((ROOT / 'geografia' / 'centro.json').read_text(encoding='utf-8'))
        cls.route = json.loads((ROOT / 'geografia' / 'circuito-postas.json').read_text(encoding='utf-8'))

    def test_checkpoints_and_distances(self):
        route = self.route
        points = route['points']
        self.assertEqual([c['id'] for c in route['checkpoints']], [s[0] for s in circuito.STOPS])
        self.assertEqual((points[0]['x'], points[0]['z']), (points[-1]['x'], points[-1]['z']))
        distance = 0
        for a,b in zip(points, points[1:]):
            distance += math.dist((a['x'],a['z']), (b['x'],b['z']))
            self.assertAlmostEqual(b['distanceMeters'], distance, delta=0.002)
        self.assertAlmostEqual(distance, route['distanceMeters'], delta=0.002)
        for stop in route['checkpoints']:
            point = points[stop['pointIndex']]
            self.assertEqual(stop['distanceMeters'], point['distanceMeters'])
            self.assertEqual(stop['anchor'], {'x': point['x'], 'z': point['z']})
        for leg in route['legs']:
            self.assertLess(leg['startMeters'], leg['endMeters'])

    def test_every_segment_follows_a_mapped_street(self):
        segments = [(a,b) for road in self.catalog['roads'] if road['kind'] not in circuito.EXCLUDED
                    for a,b in zip(road['points'],road['points'][1:])]
        points = self.route['points']
        for a,b in zip(points,points[1:]):
            p,q = (a['x'],a['z']), (b['x'],b['z'])
            self.assertTrue(any(math.dist(p,circuito.project(p,c,d)[1]) < 0.01 and
                                math.dist(q,circuito.project(q,c,d)[1]) < 0.01
                                for c,d in segments), (p,q))

    def test_reproducible(self):
        self.assertEqual(circuito.build(self.catalog), self.route)


if __name__ == '__main__':
    unittest.main()
