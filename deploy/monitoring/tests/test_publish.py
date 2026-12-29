from pathlib import Path
import tempfile
import subprocess
import unittest
from unittest.mock import patch
import publish


class PublicationTests(unittest.TestCase):
    def test_https_redirect_is_not_a_ready_login_page(self):
        with patch.object(publish.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, stdout='301', stderr='')):
            with self.assertRaisesRegex(publish.PublicationError, '^HTTPS_CHECK: HTTP_301$'):
                publish.run(['curl', 'https://example.test/login'])

    def test_https_waits_for_reload_without_disabling_certificate_verification(self):
        with patch.object(publish, 'run', side_effect=[publish.PublicationError('TLS_VERIFICATION'), None]) as run, patch.object(publish.time, 'sleep') as sleep:
            publish.verify_https('https://monitoring.example.test', 'monitoring.example.test')
        self.assertEqual(run.call_count, 2)
        sleep.assert_called_once_with(2)
        self.assertIn('--resolve', run.call_args.args[0])
        self.assertNotIn('--insecure', run.call_args.args[0])
        self.assertNotIn('-k', run.call_args.args[0])

    def test_persistent_https_failure_still_fails_after_bounded_retries(self):
        with patch.object(publish, 'run', side_effect=publish.PublicationError('HTTP_502')) as run, patch.object(publish.time, 'sleep'):
            with self.assertRaisesRegex(publish.PublicationError, 'HTTP_502'):
                publish.verify_https('https://monitoring.example.test', 'monitoring.example.test')
        self.assertEqual(run.call_count, 10)

    def test_https_error_reports_only_numeric_status_or_tls_reason(self):
        for code, stdout, reason in [(22, '502', 'HTTP_502'), (60, '000', 'TLS_VERIFICATION')]:
            result = subprocess.CompletedProcess([], code, stdout=stdout, stderr='private-payload')
            with patch.object(publish.subprocess, 'run', return_value=result):
                with self.assertRaises(publish.PublicationError) as caught:
                    publish.run(['curl', 'https://example.test/login'])
            self.assertIn(reason, str(caught.exception))
            self.assertNotIn('private', str(caught.exception))

    def test_command_failure_names_stage_without_raw_output_or_arguments(self):
        result = subprocess.CompletedProcess([], 1, stdout='secret-payload', stderr='Invalid response for challenge-private-value')
        with patch.object(publish.subprocess, 'run', return_value=result):
            with self.assertRaises(publish.PublicationError) as caught:
                publish.run(['docker', 'run', '--email', 'private@example.test'])
        self.assertEqual(str(caught.exception), 'ACME_CERTIFICATE: exit=1; ACME_CHALLENGE_RESPONSE')
        self.assertNotIn('private', str(caught.exception))
        self.assertNotIn('secret', str(caught.exception))

    def test_timeout_and_unclassified_errors_do_not_leak_output(self):
        with patch.object(publish.subprocess, 'run', side_effect=subprocess.TimeoutExpired(['secret'], 480)):
            with self.assertRaisesRegex(publish.PublicationError, '^HTTPS_CHECK: TIMEOUT$'):
                publish.run(['curl', 'https://example.test/login'])
        self.assertEqual(publish.failure_reason('secret-payload'), 'DETAIL_NOT_CLASSIFIED')
        self.assertEqual(publish.safe_failure(ValueError('secret-payload')), 'CONFIG_OR_RUNTIME: ValueError')

    def exercise(self, old=None, failure=None):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            ingress = root / 'dashboard.conf'
            config = root / 'settings.json'
            if old is not None:
                ingress.write_text(old)
            calls = []
            failed = False
            def run(args):
                nonlocal failed
                calls.append(args)
                if failure and not failed and failure(args):
                    failed = True
                    raise RuntimeError('fixture failure')
            cfg = {'origin': 'https://monitoring.example.test', 'public_origin': 'https://www.example.test'}
            mounts = '/etc/nginx/monitoring\n/etc/nginx/monitoring-tls\n/run/starter-monitoring\n'
            with patch.object(publish, 'INGRESS', ingress), patch.object(publish, 'CONFIG', config), patch.object(publish, 'Path', return_value=root / 'lock'), patch.object(publish, 'settings', return_value=cfg), patch.object(publish.os, 'geteuid', return_value=0), patch.object(publish, 'run', side_effect=run), patch.object(publish.subprocess, 'check_output', return_value=mounts), patch('sys.argv', ['publish.py', '--publish', '--email', 'test@example.test']):
                if failure:
                    with self.assertRaises(RuntimeError):
                        publish.main()
                else:
                    publish.main()
            return ingress.read_text() if ingress.exists() else None, calls, config.exists()

    def test_first_publication_acme_failure_removes_only_new_ingress(self):
        result, _, saved = self.exercise(failure=lambda args: 'certonly' in args)
        self.assertIsNone(result)
        self.assertFalse(saved)

    def test_existing_ingress_survives_acme_failure(self):
        result, _, saved = self.exercise(old='previous-good-vhost', failure=lambda args: 'certonly' in args)
        self.assertEqual(result, 'previous-good-vhost')
        self.assertFalse(saved)

    def test_live_health_failure_restores_previous_ingress(self):
        result, _, _ = self.exercise(old='previous-good-vhost', failure=lambda args: '--resolve' in args)
        self.assertEqual(result, 'previous-good-vhost')

    def test_success_validates_nginx_and_enables_renewal(self):
        result, calls, saved = self.exercise()
        self.assertIn('listen 443 ssl;', result)
        self.assertIn('http://unix:/run/starter-monitoring/ui.sock', result)
        self.assertTrue(saved)
        self.assertIn(['docker', 'exec', 'starter-nginx-1', 'nginx', '-t'], calls)
        self.assertIn(['systemctl', 'enable', '--now', 'starter-monitoring-tls.timer'], calls)
