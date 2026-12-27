"""Store the public character preferences associated with a browser profile."""
from contextlib import closing
import json
import sqlite3
import time
from race_store import database_path

COLORS = ('verde', 'azul', 'rojo', 'ocre', 'crema')
HORSES = ('castano', 'bayo', 'morcillo', 'alazan')


def normalize(data):
    look = data.get('appearance') if isinstance(data.get('appearance'), dict) else {}
    return {
        'name': str(data.get('name') or 'Jinete').strip()[:24] or 'Jinete',
        'appearance': {
            'sex': 'mujer' if look.get('sex') == 'mujer' else 'hombre',
            'color': look.get('color') if look.get('color') in COLORS else 'verde',
            'horse': look.get('horse') if look.get('horse') in HORSES else 'castano',
        },
    }


def read_profile(key):
    from mongo_store import database, mongo_errors
    mongo = database()
    if mongo is not None:
        with mongo_errors():
            row = mongo.player_profiles.find_one({'_id': key})
        return row.get('profile') if row else None
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS player_profiles (id TEXT PRIMARY KEY, profile TEXT NOT NULL, updated REAL NOT NULL)')
        row = db.execute('SELECT profile FROM player_profiles WHERE id=?', (key,)).fetchone()
    return json.loads(row[0]) if row else None


def save_profile(key, data):
    profile = normalize(data)
    from mongo_store import database, mongo_errors
    mongo = database()
    if mongo is not None:
        with mongo_errors():
            mongo.player_profiles.replace_one({'_id': key}, {'_id': key, 'profile': profile, 'updated': time.time()}, upsert=True)
    else:
        path = database_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(path)) as db, db:
            db.execute('CREATE TABLE IF NOT EXISTS player_profiles (id TEXT PRIMARY KEY, profile TEXT NOT NULL, updated REAL NOT NULL)')
            db.execute('INSERT INTO player_profiles VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET profile=excluded.profile, updated=excluded.updated',
                       (key, json.dumps(profile, ensure_ascii=False), time.time()))
    return profile
