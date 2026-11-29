import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from datetime import datetime, timezone

from api import get_dashboard
from store.db import connect


class DashboardTests(unittest.TestCase):
    def test_missing_database(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch('api.DB_PATH', Path(directory) / 'missing.db'):
                result = get_dashboard()
                self.assertFalse(result['databaseReady'])
                self.assertEqual(result['observations'], [])

    def test_counts_and_history(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'leo.db'
            conn = connect(path)
            now = datetime.now(timezone.utc)
            with conn:
                conn.executemany('INSERT INTO frames (norad_id, ts, ts_unix, station_id, raw_hex, ok) VALUES (?, ?, ?, ?, ?, ?)',
                    [(25544, now.isoformat(), int(now.timestamp()), 1, str(i), i % 2) for i in range(40)] +
                    [(123, now.isoformat(), int(now.timestamp()), 2, 'other', 1)])
            conn.close()
            with patch('api.DB_PATH', path):
                result = get_dashboard()
            self.assertTrue(result['databaseReady'])
            self.assertEqual(result['health']['total'], 40)
            self.assertEqual(result['health']['decoded'], 20)
            self.assertEqual(result['health']['rejected'], 20)
            self.assertEqual(len(result['observations']), 40)
            self.assertEqual(sum(b['count'] for b in result['reception']), 40)

    def test_decoded_payload_and_ranges(self):
        import json
        from ingest.db import connect as connect_ingest
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'leo.db'
            connect_ingest(path).close()
            conn = connect(path)
            now = datetime.now(timezone.utc)
            fields = {'src': 'TEST', 'dest': 'APRS', 'aprs': {'latitude': 42, 'longitude': -71}}
            with conn:
                conn.execute('INSERT INTO frames (norad_id, ts, ts_unix, raw_hex, ok, packet_type, fields) VALUES (?, ?, ?, ?, ?, ?, ?)', (25544, now.isoformat(), int(now.timestamp()), 'abcd', 1, 'position', json.dumps(fields)))
            conn.close()
            with patch('api.DB_PATH', path):
                for hours, bins in [(6,12),(24,24),(168,7),(720,30)]:
                    result = get_dashboard(hours)
                    self.assertEqual(len(result['reception']), bins)
                    self.assertEqual(result['historyHours'], hours)
                    for bucket in result['reception']:
                        start = datetime.fromisoformat(bucket['start'])
                        end = datetime.fromisoformat(bucket['end'])
                        self.assertEqual((end - start).total_seconds(), hours * 3600 / bins)
                    self.assertEqual(sum(b['count'] for b in result['reception']), 1)
                self.assertEqual(result['observations'][0]['fields'], fields)
                self.assertIsNone(result['observations'][0]['crcOk'])
                self.assertEqual(result['positions'][0]['sender'], 'TEST')
                self.assertEqual(result['packetTypes'][0]['n'], 1)
                self.assertEqual(result['diagnostics']['rawFrames'], 0)
