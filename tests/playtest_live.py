"""Exercise a full timed game through its local HTTP interface."""
from contextlib import closing
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import time
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


def run():
    with tempfile.TemporaryDirectory() as folder:
        os.environ['RING_RACER_DB'] = str(Path(folder) / 'playtest.sqlite3')
        server.SOCIAL = server.SocialRoom()
        http = server.GameHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=server.loop, daemon=True).start()
        thread = threading.Thread(target=http.serve_forever, daemon=True)
        thread.start()
        base = 'http://127.0.0.1:' + str(http.server_port)

        def request(path, data=None):
            req = Request(base + path, json.dumps(data).encode() if data is not None else None,
                          {'Content-Type': 'application/json'})
            with urlopen(req, timeout=5) as response:
                return json.load(response)

        def join(name):
            return request('/api/join', {'name': name})

        def finish(players, expected_bots):
            struck = set()
            deadline = time.monotonic() + 55
            while time.monotonic() < deadline:
                race = request('/api/race?id=' + players[0]['race']['id'])
                if race['phase'] == 'running':
                    assert sum(p['bot'] for p in race['players']) == expected_bots
                    for player in players:
                        pid = player['player']
                        p = next(p for p in race['players'] if p['id'] == pid)
                        if p['x'] >= 13.5 and pid not in struck:
                            request('/api/action', {'race': race['id'], 'player': pid,
                                                    'aim': 2.42, 'strike': True})
                            struck.add(pid)
                if race['phase'] == 'finished':
                    assert all(p['hits'] == 1 for p in race['players'] if not p['bot']), race
                    return race
                time.sleep(.06)
            raise AssertionError('La carrera no terminó a tiempo')

        try:
            request('/api/presence', {'id':'a', 'name':'Ana', 'spawn':True})
            request('/api/presence', {'id':'b', 'name':'Luis', 'spawn':True})
            request('/api/chat', {'id':'a', 'text':'Prueba de presentación'})
            assert request('/api/social')['messages'][-1]['name'] == 'Ana'
            solo = join('Ana')
            finish([solo], 4)
            first, second = join('Ana'), join('Luis')
            assert first['race']['id'] == second['race']['id']
            finish([first, second], 0)
            time.sleep(.2)
            with closing(sqlite3.connect(os.environ['RING_RACER_DB'])) as db:
                assert db.execute('SELECT COUNT(*) FROM races').fetchone()[0] == 2
            print('OK: carrera individual, dos jugadores, sortija, chat y dos resultados guardados')
        finally:
            http.shutdown()
            http.server_close()
            thread.join()


if __name__ == '__main__':
    run()
