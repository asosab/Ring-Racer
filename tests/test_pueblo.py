import unittest
from pueblo_room import PuebloRoom
from relay_room import RelayRoute
from pueblo_room import ROUTES
import json

class PuebloTests(unittest.TestCase):
    def test_all_routes(self):
        routes=json.loads(ROUTES.read_text(encoding="utf-8"))
        self.assertEqual(len(routes),30)
        for data in routes:
            route=RelayRoute(data)
            self.assertEqual(route.checkpoints[0]["id"],route.checkpoints[-1]["id"])
            self.assertNotEqual(route.checkpoints[1]["id"],route.checkpoints[2]["id"])

    def test_controls_and_finish(self):
        room=PuebloRoom()
        room.add_team("test","Prueba")
        room.start()
        room.action("test",1,1)
        room.tick(.1)
        self.assertGreater(room.teams[0]["speed"],0)
        room.action("test",0,-1)
        room.tick(.1)
        self.assertEqual(room.teams[0]["speed"],0)
        room.action("test",0,1)
        for _ in range(20000):
            room.tick(.1)
            if room.phase=="finished":
                break
        self.assertEqual(room.phase,"finished")
        self.assertIn(room.winner,[t["id"] for t in room.teams])
