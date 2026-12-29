import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from collect import container, public_check, resources, memory_bytes
from common import settings


class CheckTests(unittest.TestCase):
    def test_container_resource_units_and_unavailable(self):
        self.assertEqual(memory_bytes('1.5GiB'), int(1.5 * 1024 ** 3))
        self.assertEqual(memory_bytes('128MiB'), 128 * 1024 ** 2)
        items = [{'name': 'backend'}, {'name': 'portal'}]
        with patch('collect.command', return_value=json.dumps({'Name': 'starter-backend-1', 'CPUPerc': '12.3%', 'MemUsage': '128MiB / 8GiB'})):
            resources(items)
        self.assertEqual(items[0]['cpu_percent'], 12.3)
        self.assertIsNone(items[1]['memory_bytes'])

    def test_database_requires_healthy_not_merely_running(self):
        with patch('collect.command', return_value='running|none|0|2026-11-25T00:00:00Z'):
            self.assertFalse(container('postgres')['healthy'])
            self.assertTrue(container('s3')['healthy'])

    def test_inspection_never_requests_environment_or_health_output(self):
        with patch('collect.command', return_value='running|healthy|2|2026-11-25T00:00:00Z') as call:
            result = container('backend')
            self.assertTrue(result['healthy'])
            args = call.call_args.args[0]
            self.assertNotIn('Config', args[3])
            self.assertNotIn('Log', args[3])
            self.assertEqual(result['restarts'], 2)

    def test_api_requires_database_up_and_rejects_redirect(self):
        for body, expected in [('{}\n200', False), ('{"ok":true,"db":"down"}\n200', False), ('{"ok":true,"db":"up"}\n200', True), ('\n301', False)]:
            with self.subTest(body=body), patch('collect.command', return_value=body):
                self.assertEqual(public_check('https://www.example.com', '/api/v1/health', True), expected)

    def test_origin_validation_rejects_nginx_injection_and_credentials(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'settings.json'
            for origin in ('https://user:password@example.com', 'https://example.com/path', 'https://example.com;evil', 'http://example.com'):
                path.write_text(json.dumps({'origin': origin, 'public_origin': 'https://www.example.com'}))
                with self.assertRaises(ValueError):
                    settings(path)
