"""Persist the bundled geographic catalog using Ring Racer's configured store."""
import argparse
from contextlib import closing
import hashlib
import json
from pathlib import Path
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from race_store import database_path

CATALOG = Path(__file__).with_name('centro.json')


def load_catalog():
    return json.loads(CATALOG.read_text(encoding='utf-8'))


def documents(catalog):
    """One document per mapped road segment or landmark, plus catalog metadata."""
    metadata = {k: v for k, v in catalog.items() if k not in ('roads', 'landmarks')}
    return {
        'geo_catalog': [{'id': 'centro-primer-anillo', **metadata}],
        'geo_roads': catalog['roads'],
        'geo_landmarks': catalog['landmarks'],
    }


def save_sqlite(catalog, path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        for collection, rows in documents(catalog).items():
            # Table names come exclusively from the fixed documents() mapping.
            db.execute(f'CREATE TABLE IF NOT EXISTS {collection} (id TEXT PRIMARY KEY, name TEXT, data TEXT NOT NULL)')
            db.executemany(
                f'INSERT INTO {collection} (id, name, data) VALUES (?, ?, ?) '
                'ON CONFLICT(id) DO UPDATE SET name=excluded.name, data=excluded.data',
                [(r['id'], r.get('name', ''), json.dumps(r, ensure_ascii=False)) for r in rows])


def save_configured(catalog):
    from mongo_store import database, mongo_errors
    db = database()
    if db is None:
        save_sqlite(catalog, database_path())
        return 'sqlite'
    with mongo_errors():
        collections = documents(catalog)
        for collection in ('geo_roads', 'geo_landmarks', 'geo_catalog'):
            rows = collections[collection]
            for row in rows:
                db[collection].replace_one({'_id': row['id']}, {'_id': row['id'], **row}, upsert=True)
    return 'mongodb'


def ensure_catalog():
    """Load the bundled catalog once per content revision into the configured store."""
    from mongo_store import database, mongo_errors
    catalog = load_catalog()
    digest = hashlib.sha256(CATALOG.read_bytes()).hexdigest()
    catalog['contentHash'] = digest
    mongo = database()
    if mongo is not None:
        with mongo_errors():
            current = mongo.geo_catalog.find_one({'_id': 'centro-primer-anillo'})
        if current and current.get('contentHash') == digest:
            return 'mongodb'
        return save_configured(catalog)
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db:
        db.execute('CREATE TABLE IF NOT EXISTS geo_catalog (id TEXT PRIMARY KEY, name TEXT, data TEXT NOT NULL)')
        row = db.execute('SELECT data FROM geo_catalog WHERE id=?', ('centro-primer-anillo',)).fetchone()
    if row and json.loads(row[0]).get('contentHash') == digest:
        return 'sqlite'
    return save_configured(catalog)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sqlite', type=Path, help='Write to this SQLite file instead of configured storage')
    args = parser.parse_args()
    catalog = load_catalog()
    if args.sqlite:
        save_sqlite(catalog, args.sqlite)
        print('Catálogo guardado en SQLite')
    else:
        print('Catálogo guardado en', save_configured(catalog))
