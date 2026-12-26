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
        self.assertEqual(p["score"], 125)
        self.assertEqual(p["hits"], 1)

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
