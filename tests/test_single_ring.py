import unittest
import server

class SingleRingTests(unittest.TestCase):
    def test_first_success_removes_the_only_ring(self):
        a=server.player('A')
        b=server.player('B')
        for p in (a,b):
            p.update(x=13.8,z=0,elapsed=4)
        race={'winner':None}
        server.strike(a,2.42,race=race)
        server.strike(b,2.42,race=race)
        self.assertEqual(race['winner'],a['id'])
        self.assertEqual((a['hits'],b['hits']),(1,0))

    def test_recent_position_is_interpolated_and_bounded(self):
        p=server.player('A')
        p['history'].extend([(10,13,0,2),(10.2,14,0,2.2)])
        race={'started':8}
        pos=server.position_at(race,p,2.1,10.2)
        self.assertAlmostEqual(pos[0],13.5)
        self.assertEqual(server.position_at(race,p,999,10.2)[0],14)
        self.assertIsNone(server.position_at(race,p,float('nan'),10.2))
