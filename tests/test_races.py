import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("ring_server", Path(__file__).resolve().parents[1] / "server.py")
game = importlib.util.module_from_spec(spec)
spec.loader.exec_module(game)

class RaceTests(unittest.TestCase):
    def setUp(self):
        game.QUEUE.clear()
        game.RACES.clear()
        game.ACTIVE = None

    def test_centered_strike_and_single_attempt(self):
        p = game.player("Jinete")
        p["x"] = game.RINGS[0] - 2.2
        game.strike(p, 2.42)
        game.strike(p, 2.42)
        self.assertEqual(p["hits"], 1)
        self.assertEqual(p["hit_time"], 0)

    def test_late_or_early_strike_does_not_win(self):
        p = game.player("Jinete")
        p["x"] = game.RINGS[0] - 2.2 - 1
        game.strike(p, 2.42)
        self.assertEqual(p["hits"], 0)

    def test_bump_only_slows_nearby_adjacent_rider(self):
        a, b, c = [game.player(str(i)) for i in range(3)]
        a["lane"], b["lane"], c["lane"] = 0, 1, 2
        race = {"players": [a, b, c]}
        game.bump(race, a, 1, 10)
        self.assertEqual(b["slow_until"], 10.8)
        self.assertEqual(c["slow_until"], 0)
        game.bump(race, a, 1, 10.2)
        self.assertEqual(b["slow_until"], 10.8)

    def test_scare_changes_one_rider_and_records_visual_event(self):
        a, b = game.player("Uno"), game.player("Dos")
        a["lane"], b["lane"] = 0, 1
        race = {"players": [a, b], "started": 10, "next_scare": 12, "effects": []}
        game.scare(race, 11)
        self.assertEqual(race["effects"], [])
        with patch.object(game.random, "choice", side_effect=[b, 1.16]), \
             patch.object(game.random, "randrange", return_value=2), \
             patch.object(game.random, "uniform", return_value=2):
            game.scare(race, 12)
        self.assertEqual(a["scare_until"], 0)
        self.assertAlmostEqual(b["scare_until"], 12.9)
        self.assertEqual(b["scare_factor"], 1.16)
        self.assertEqual(race["effects"], [{"at": 2, "source": 2, "lane": 1, "boost": True}])
        self.assertEqual(race["next_scare"], 14)

    def test_one_race_at_a_time_and_solo_bots(self):
        first = {"id": "first", "phase": "waiting", "deadline": 1, "players": [game.player("Uno")]}
        second = {"id": "second", "phase": "queued", "deadline": None, "players": [game.player("Dos")]}
        game.QUEUE.extend([first, second])
        with patch.object(game.time, "monotonic", return_value=2) as clock:
            game.tick()
            self.assertIs(game.ACTIVE, first)
            self.assertEqual(len(first["players"]), 5)
            self.assertEqual(sum(p["bot"] for p in first["players"]), 4)
            self.assertEqual(second["phase"], "queued")
            for i in range(120):
                clock.return_value = 2 + (i + 1) * .1
                game.tick()
            self.assertIsNone(game.ACTIVE)
            self.assertEqual(second["phase"], "waiting")

    def test_multiple_humans_do_not_get_bots(self):
        race = {"id": "human", "phase": "waiting", "deadline": 1,
                "players": [game.player("Uno"), game.player("Dos")]}
        game.QUEUE.append(race)
        with patch.object(game.time, "monotonic", return_value=2):
            game.tick()
        self.assertEqual(len(race["players"]), 2)
        self.assertFalse(any(p["bot"] for p in race["players"]))

    def test_sixth_rider_waits_for_next_race(self):
        for i in range(6):
            _, race = game.enqueue(str(i))
        self.assertEqual([len(r["players"]) for r in game.QUEUE], [5, 1])
        self.assertEqual(race["phase"], "queued")

if __name__ == "__main__":
    unittest.main()
