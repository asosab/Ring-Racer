import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from relay_room import RelayRoom, RelayRoute


def straight_route():
    return {"points":[{"x":d,"z":0,"distanceMeters":d} for d in (0, 10, 20, 30)],
            "checkpoints":[{"id":str(d),"distanceMeters":d} for d in (0, 10, 20, 30)],
            "legs":[{"from":str(d),"to":str(d+10),"startMeters":d,"endMeters":d+10}
                    for d in (0, 10, 20)]}


class RelayTests(unittest.TestCase):
    def test_real_route_and_interpolation(self):
        route = RelayRoute.load()
        self.assertAlmostEqual(route.length, 1624.759, places=2)
        self.assertEqual(len(route.ends), 3)
        self.assertEqual(route.position_at(-10), route.position_at(0))
        self.assertEqual(route.position_at(route.length+10), route.position_at(route.length))
        straight = RelayRoute(straight_route())
        self.assertEqual(straight.position_at(5, 2), {"x":5, "z":2, "heading":0})

    def test_solo_fills_bots_and_human_race_does_not(self):
        solo = RelayRoom(straight_route())
        solo.add_team("a", "Ana")
        solo.start()
        self.assertEqual(len(solo.teams), 5)
        self.assertEqual(sum(t["bot"] for t in solo.teams), 4)
        self.assertFalse(solo.action("bot-1", 1))
        multi = RelayRoom(straight_route())
        multi.add_team("a", "Ana")
        multi.add_team("b", "Luis")
        multi.start()
        self.assertEqual(len(multi.teams), 2)
        self.assertFalse(any(t["bot"] for t in multi.teams))

    def test_three_legs_handoff_and_finish_with_precise_times(self):
        room = RelayRoom(straight_route(), bot_fill=False)
        room.add_team("a", "Ana")
        room.start()
        room.tick(1.5)
        self.assertEqual(room.snapshot()["teams"][0]["activeLeg"], 1)
        room.tick(3)
        result = room.snapshot()
        team = result["teams"][0]
        self.assertEqual(result["phase"], "finished")
        self.assertEqual(team["activeLeg"], None)
        self.assertEqual([e["type"] for e in result["events"]], ["handoff", "handoff", "finish"])
        self.assertEqual([e["checkpointId"] for e in result["events"]], ["10", "20", "30"])
        self.assertAlmostEqual(team["elapsed"], 30/7.2)
        self.assertAlmostEqual(sum(team["legTimes"]), team["elapsed"])
        self.assertEqual(team["distanceMeters"], 30)
        json.dumps(result)

    def test_free_steering_throttle_sprint_and_snapshot_isolation(self):
        room = RelayRoom(straight_route(), bot_fill=False)
        room.add_team("a", "Ana", appearance={"color":"rojo"})
        self.assertFalse(room.action("a", 1))
        room.start()
        self.assertTrue(room.action("a", 8, .5, True))
        room.tick(.5)
        team = room.snapshot()["teams"][0]
        self.assertAlmostEqual(team["distanceMeters"], 2.25)
        self.assertAlmostEqual(team["offsetMeters"], 1.3)
        team["appearance"]["color"] = "verde"
        self.assertEqual(room.snapshot()["teams"][0]["appearance"]["color"], "rojo")
        room.tick(5)
        self.assertEqual(room.snapshot()["teams"][0]["offsetMeters"], 3.6)

    def test_capacity_and_invalid_data(self):
        room = RelayRoom(straight_route())
        with self.assertRaises(ValueError):
            room.start()
        for i in range(5):
            room.add_team(str(i), str(i))
        with self.assertRaises(ValueError):
            room.add_team("6", "extra")
        room.start()
        with self.assertRaises(ValueError):
            room.tick(float("nan"))
        with self.assertRaises(ValueError):
            room.tick(-1)
        with self.assertRaises(ValueError):
            room.action("0", float("inf"))
        bad = straight_route()
        bad["points"][2]["distanceMeters"] = 5
        with self.assertRaises(ValueError):
            RelayRoute(bad)

    def test_ranking_and_stopped_team(self):
        room = RelayRoom(straight_route(), bot_fill=False)
        room.add_team("a", "Ana")
        room.add_team("b", "Luis")
        room.start()
        room.action("a", throttle=0)
        room.tick(5)
        result = room.snapshot()
        self.assertEqual(result["ranking"][0], "b")
        self.assertTrue(result["teams"][1]["finished"])
        self.assertEqual(result["phase"], "running")
        room.action("a", sprint=True)
        room.tick(5)
        self.assertEqual(room.phase, "finished")


if __name__ == "__main__":
    unittest.main()
