"""Persist completed races for the game server."""
import json
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path


def database_path():
    default = Path(__file__).resolve().parent.parent / "ring-racer-data" / "ring-racer.sqlite3"
    return Path(os.environ.get("RING_RACER_DB", str(default)))


def save_race(race, path=None):
    from mongo_store import database, mongo_errors
    db = database() if path is None else None
    if db is not None:
        with mongo_errors():
            db.races.replace_one({'_id': race['id']}, {'_id': race['id'], 'result': race,
                                 'finished_at': datetime.now(timezone.utc)}, upsert=True)
        return
    path = Path(path) if path else database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS races (
                id TEXT PRIMARY KEY, finished_at TEXT NOT NULL, result TEXT NOT NULL
            )""")
            db.execute("INSERT OR REPLACE INTO races (id, finished_at, result) VALUES (?, ?, ?)",
                       (race["id"], datetime.now(timezone.utc).isoformat(), json.dumps(race, ensure_ascii=False)))
