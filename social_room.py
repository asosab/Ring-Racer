"""Shared visitors and chat for the game scene."""
from contextlib import closing
import math
import sqlite3
import time
import uuid

from race_store import database_path


class SocialRoom:
    def __init__(self, path=None, clock=time.monotonic, wall_clock=time.time):
        self.path = path or database_path()
        self.clock = clock
        self.wall_clock = wall_clock
        self.visitors = {}
        self.messages = None

    def _load_messages(self):
        if self.messages is not None:
            return
        cutoff = self.wall_clock() - 1800
        from mongo_store import database, mongo_errors
        mongo = database()
        if mongo is not None:
            with mongo_errors():
                self.messages = list(mongo.chat_messages.find(
                    {'created': {'$gt': cutoff}}, {'_id': 0}).sort('created', 1))
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute('CREATE TABLE IF NOT EXISTS chat_messages (id TEXT PRIMARY KEY, name TEXT NOT NULL, text TEXT NOT NULL, created REAL NOT NULL)')
            columns = {row[1] for row in db.execute('PRAGMA table_info(chat_messages)')}
            for name, kind in [('sender', 'TEXT'), ('x', 'REAL'), ('z', 'REAL')]:
                if name not in columns:
                    db.execute(f'ALTER TABLE chat_messages ADD COLUMN {name} {kind}')
            rows = db.execute('SELECT id, name, text, created, sender, x, z FROM chat_messages WHERE created > ? ORDER BY created', (cutoff,)).fetchall()
        self.messages = [dict(zip(('id', 'name', 'text', 'created', 'sender', 'x', 'z'), row)) for row in rows]

    @staticmethod
    def _map_position(visitor):
        # Street coordinates use the same frame as the centro view.
        if visitor['area'] == 'centro':
            return visitor['x'], visitor['z']
        return -7.55 - visitor['z'], visitor['x'] + 7

    def _prune(self):
        now = self.clock()
        self.visitors = {key: value for key, value in self.visitors.items() if now - value['seen'] < 15}

    @staticmethod
    def _coordinate(value, default, low, high):
        try:
            value = float(value)
            return min(high, max(low, value)) if math.isfinite(value) else default
        except (TypeError, ValueError):
            return default

    def update(self, data):
        self._prune()
        key = str(data.get('id', ''))[:80]
        if not key:
            raise ValueError('Falta el visitante')
        area = data.get('area') if data.get('area') in ('balcony', 'centro') else 'street'
        look = data.get('appearance') if isinstance(data.get('appearance'), dict) else {}
        x = self._coordinate(data.get('x'), -6, -1400 if area == 'centro' else -30,
                             1400 if area == 'centro' else 30)
        if area == 'centro':
            z = self._coordinate(data.get('z'), 0, -1400, 1400)
        elif area == 'balcony':
            z = self._coordinate(data.get('z'), -5.85, -7.1, -4.3)
        else:
            z = self._coordinate(data.get('z'), -3.9, -5.05 if -8.75 <= x <= -7.65 else -4.5, 4.5)
        if key not in self.visitors and data.get('spawn') and area == 'street':
            slots = [-6, -3.5, -8.5, -1, 1.5, -11, 4, -13.5, 6.5, -16]
            x = next((slot for slot in slots if all(p['area'] != 'street' or abs(p['x'] - slot) > 1.6
                     or p['riding'] for p in self.visitors.values())), x)
            z = -3.9
        self.visitors[key] = {
            'id': key, 'name': str(data.get('name', '')).strip()[:24] or 'Visitante',
            'area': area, 'x': x, 'z': z,
            'y': self._coordinate(data.get('y'), 0, 0, 4) if area == 'centro' else
                 self._coordinate(data.get('y'), 0, 0, 2.56) if area == 'balcony' else 0,
            'yaw': self._coordinate(data.get('yaw'), 0, -100000, 100000) if area == 'centro' else 0,
            'appearance': {'sex': 'mujer' if look.get('sex') == 'mujer' else 'hombre',
                           'color': look.get('color') if look.get('color') in ('verde','azul','rojo','ocre','crema') else 'verde',
                           'horse': look.get('horse') if look.get('horse') in ('castano','bayo','morcillo','alazan') else 'castano'},
            'mounted': bool(data.get('mounted')) if area == 'centro' else False,
            'riding': bool(data.get('riding')), 'race_player': str(data.get('race_player', ''))[:80],
            'seen': self.clock(),
        }

    def send(self, key, text):
        self._prune()
        visitor = self.visitors.get(key)
        text = str(text).strip()[:280]
        if not visitor or not text:
            raise ValueError('Escribí un mensaje después de entrar al circuito')
        self._load_messages()
        x, z = self._map_position(visitor)
        message = {'id': uuid.uuid4().hex, 'name': visitor['name'], 'text': text,
                   'created': self.wall_clock(), 'sender': key, 'x': x, 'z': z}
        from mongo_store import database, mongo_errors
        mongo = database()
        if mongo is not None:
            with mongo_errors():
                mongo.chat_messages.insert_one({'_id': message['id'], **message})
        else:
            with closing(sqlite3.connect(self.path)) as db, db:
                db.execute('INSERT INTO chat_messages (id, name, text, created, sender, x, z) VALUES (:id, :name, :text, :created, :sender, :x, :z)', message)
        self.messages.append(message)

    def snapshot(self, viewer_id=None):
        self._prune()
        self._load_messages()
        cutoff = self.wall_clock() - 1800
        self.messages = [m for m in self.messages if m['created'] > cutoff]
        viewer = self.visitors.get(viewer_id)
        visible = []
        if viewer:
            x, z = self._map_position(viewer)
            for message in self.messages:
                own = message.get('sender') == viewer_id
                mx, mz = message.get('x'), message.get('z')
                nearby = mx is not None and mz is not None and math.hypot(x - mx, z - mz) < 20
                if own or nearby:
                    visible.append({k: message[k] for k in ('id', 'name', 'text', 'created')})
        return {'visitors': [{k: v for k, v in p.items() if k != 'seen'} for p in self.visitors.values()],
                'messages': visible}
