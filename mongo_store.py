"""Optional MongoDB storage for the hosted game."""
import os
from contextlib import contextmanager

_database = None


@contextmanager
def mongo_errors():
    from pymongo.errors import PyMongoError
    try:
        yield
    except PyMongoError as error:
        raise OSError('No se pudo acceder a la base del juego') from error


def database():
    global _database
    uri = os.environ.get('RING_RACER_MONGO_URI')
    if not uri:
        return None
    if _database is None:
        from pymongo import MongoClient
        client = MongoClient(uri, serverSelectionTimeoutMS=5000)
        try:
            with mongo_errors():
                client.admin.command('ping')
        except OSError:
            client.close()
            raise
        _database = client['ring-racer']
    return _database
