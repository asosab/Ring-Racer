import os
from pathlib import Path
import sys
from types import ModuleType
import unittest
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import mongo_store


class MongoAvailabilityTests(unittest.TestCase):
    def test_initial_connection_failure_is_retryable(self):
        class DriverError(Exception):
            pass

        driver = ModuleType('pymongo')
        errors = ModuleType('pymongo.errors')
        errors.PyMongoError = DriverError
        client = MagicMock()
        client.admin.command.side_effect = DriverError('temporarily unavailable')
        driver.MongoClient = MagicMock(return_value=client)
        with patch.dict(sys.modules, {'pymongo': driver, 'pymongo.errors': errors}), \
             patch.dict(os.environ, {'RING_RACER_MONGO_URI': 'configured'}), \
             patch.object(mongo_store, '_database', None):
            with self.assertRaises(OSError):
                mongo_store.database()
            self.assertIsNone(mongo_store._database)
            client.close.assert_called_once()
            client.admin.command.side_effect = None
            self.assertIs(mongo_store.database(), client.__getitem__.return_value)


if __name__ == '__main__':
    unittest.main()
