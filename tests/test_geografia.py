import json
from contextlib import closing
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'geografia'))
import almacen
import construir


class GeographyTests(unittest.TestCase):
    def test_catalog(self):
        data = almacen.load_catalog()
        ids = [landmark['id'] for landmark in data['landmarks']]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertIn('plaza-24-de-septiembre', ids)
        self.assertIn('parque-el-arenal', ids)
        self.assertGreater(len(data['roads']), 100)
        self.assertEqual(len(data['roads']), len({r['id'] for r in data['roads']}))
        for landmark in data['landmarks']:
            x, z = landmark['x'], landmark['z']
            self.assertEqual(construir.geographic(x, z), [landmark['lat'], landmark['lon']])
            self.assertGreater(landmark['width'], 0)
            self.assertGreater(landmark['depth'], 0)

    def test_sqlite_import_is_repeatable(self):
        data = almacen.load_catalog()
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'test.sqlite3'
            almacen.save_sqlite(data, path)
            almacen.save_sqlite(data, path)
            with closing(sqlite3.connect(path)) as db:
                self.assertEqual(db.execute('SELECT COUNT(*) FROM geo_roads').fetchone()[0], len(data['roads']))
                row = db.execute('SELECT data FROM geo_landmarks WHERE id=?', ('parque-el-arenal',)).fetchone()
                self.assertEqual(json.loads(row[0])['name'], 'Parque El Arenal')


if __name__ == '__main__':
    unittest.main()
