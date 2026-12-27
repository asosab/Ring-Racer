import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from player_profiles import read_profile, save_profile


class MultimodeTests(unittest.TestCase):
    def setUp(self):
        server.QUEUE.clear()
        server.RACES.clear()
        server.ACTIVE = None
        server.PENDING_RESULTS.clear()
        self.addCleanup(server.QUEUE.clear)
        self.addCleanup(server.RACES.clear)
        self.addCleanup(setattr, server, 'ACTIVE', None)
        self.addCleanup(server.PENDING_RESULTS.clear)

    def test_modes_share_one_queue(self):
        with patch.object(server.time, 'monotonic', return_value=100) as clock:
            a, first = server.enqueue('Ana', mode='postas')
            _, second = server.enqueue('Luis', mode='sortija')
            self.assertEqual(second['phase'], 'queued')
            clock.return_value = 111
            server.tick()
            self.assertIs(server.ACTIVE, first)
            self.assertEqual(len(first['relay'].teams), 5)
            self.assertEqual(sum(t['bot'] for t in first['relay'].teams), 4)
            first['relay'].tick(1)
            self.assertTrue(all(t['distanceMeters'] > 0 for t in first['relay'].teams))
            self.assertEqual(server.public(first)['mode'], 'postas')
            self.assertEqual(second['phase'], 'queued')
            first['relay'].tick(500)
            server.tick()
            server.tick()
            self.assertEqual(second['phase'], 'waiting')

    def test_lateral_position_matters_for_ring(self):
        p = server.player('Ana')
        p['x'] = server.RINGS[0] - 2.2
        p['z'] = 1
        server.strike(p, 2.42)
        self.assertEqual(p['hits'], 0)
        q = server.player('Luis')
        q['x'] = p['x']
        q['z'] = 1
        server.strike(q, 2.42, aim_side=-1)
        self.assertEqual(q['hits'], 1)

    def test_character_profile_survives_new_connection(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {
            'RING_RACER_DB': str(Path(tmp) / 'ring-racer.sqlite3'),
            'RING_RACER_MONGO_URI': '',
        }):
            saved = save_profile('browser-profile', {
                'name': 'Ana', 'appearance': {'sex': 'mujer', 'color': 'azul', 'horse': 'bayo'}
            })
            self.assertEqual(read_profile('browser-profile'), saved)
            self.assertEqual(saved['appearance']['horse'], 'bayo')
            self.assertIsNone(read_profile('another-profile'))

    def test_shared_http_world_profile_and_queue(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {
            'RING_RACER_DB': str(Path(tmp) / 'game.sqlite3'),
            'RING_RACER_MONGO_URI': '',
            'RING_RACER_QUIET': '1',
        }):
            http = server.GameHTTPServer(('127.0.0.1', 0), server.Handler)
            thread = threading.Thread(target=http.serve_forever, daemon=True)
            thread.start()
            base = 'http://127.0.0.1:' + str(http.server_port)
            def get(path):
                with urlopen(base + path, timeout=5) as response:
                    return json.load(response)
            def post(path, data):
                req = Request(base + path, json.dumps(data).encode(), {'Content-Type': 'application/json'})
                with urlopen(req, timeout=5) as response:
                    return json.load(response)
            try:
                self.assertEqual(len(get('/api/world')['landmarks']), 6)
                profile = {'id': 'local-test', 'name': 'Ana', 'appearance': {'horse': 'bayo'}}
                post('/api/profile', profile)
                self.assertEqual(get('/api/profile?id=local-test')['profile']['name'], 'Ana')
                a = post('/api/join', {'mode': 'postas', 'name': 'Ana'})
                b = post('/api/join', {'mode': 'sortija', 'name': 'Luis'})
                self.assertEqual(a['race']['phase'], 'waiting')
                self.assertEqual(b['race']['phase'], 'queued')
                self.assertEqual(get('/api/race?id=' + a['race']['id'])['mode'], 'postas')
                for item in (a, b):
                    post('/api/leave', {'race': item['race']['id'], 'player': item['player']})
            finally:
                http.shutdown()
                http.server_close()
                thread.join()


if __name__ == '__main__':
    unittest.main()
