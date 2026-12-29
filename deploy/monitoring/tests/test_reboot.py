import tempfile
from contextlib import ExitStack
import os
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from common import SERVICES
from reboot import GRACE, expected_reboot_alarm, main, progress, ready


class RebootTests(unittest.TestCase):
    def healthy(self):
        return {'timestamp': 1000, 'homepage': True, 'api': True, 'checkpoint_age': 3600,
                'containers': [{'name': name, 'healthy': True} for name in SERVICES], 'failures': []}

    def test_gate_requires_recent_healthy_stack_and_backup(self):
        status = self.healthy()
        self.assertTrue(ready(status, 1060))
        for changes in ({'timestamp': 0}, {'timestamp': 2000}, {'homepage': False}, {'api': False},
                        {'maintenance': True}, {'checkpoint_age': None}, {'checkpoint_age': 27 * 3600},
                        {'containers': []}, {'failures': ['disk-free-below-20-percent']}):
            with self.subTest(changes=changes):
                self.assertFalse(ready({**status, **changes}, 1060))

    def test_recovery_needs_changed_boot_and_two_healthy_samples(self):
        plan = {'boot_id': 'old', 'requested_at': 1000, 'phase': 'pending', 'good': 0}
        plan, grace, failed = progress(plan, 'old', 1060, True)
        self.assertTrue(grace)
        self.assertFalse(failed)
        self.assertEqual(plan['good'], 0)
        plan, grace, failed = progress(plan, 'new', 1120, True)
        self.assertEqual(plan['phase'], 'pending')
        plan, _, _ = progress(plan, 'new', 1180, False)
        self.assertEqual(plan['good'], 0)
        for now in (1240, 1300):
            plan, grace, failed = progress(plan, 'new', now, True)
        self.assertFalse(grace)
        self.assertFalse(failed)
        self.assertEqual(plan['phase'], 'recovered')

    def test_grace_expires_even_if_reboot_or_recovery_never_happens(self):
        for boot_id in ('old', 'new'):
            for now in (1000 + GRACE, 999):
                plan = {'boot_id': 'old', 'requested_at': 1000, 'phase': 'pending'}
                _, grace, failed = progress(plan, boot_id, now, False)
                self.assertFalse(grace)
                self.assertTrue(failed)

    def test_reboot_alarm_suppression_is_scoped_to_the_planned_boot(self):
        plan = {'boot_id': 'old', 'requested_at': 1000, 'phase': 'pending'}
        plan, _, _ = progress(plan, 'new', 1120, True)
        plan, _, _ = progress(plan, 'new', 1180, True)
        self.assertTrue(expected_reboot_alarm(plan, 'new', 1600))
        self.assertFalse(expected_reboot_alarm(plan, 'new', 1120 + GRACE))
        self.assertFalse(expected_reboot_alarm(plan, 'unexpected', 1240))
        pending = {**plan, 'phase': 'pending', 'good': 0}
        _, grace, failed = progress(pending, 'unexpected', 1240, True)
        self.assertFalse(grace)
        self.assertTrue(failed)

    def test_apply_never_reboots_without_required_marker(self):
        with tempfile.TemporaryDirectory() as directory, patch('reboot.REQUIRED', Path(directory) / 'absent'), \
                patch('reboot.os.geteuid', return_value=0), patch('sys.argv', ['reboot.py', '--apply']), \
                patch('reboot.subprocess.run') as command, patch('reboot.announce') as announce:
            main()
            command.assert_not_called()
            announce.assert_not_called()

    def test_apply_refuses_unhealthy_stack(self):
        with tempfile.TemporaryDirectory() as directory:
            required = Path(directory) / 'required'
            required.touch()
            with patch('reboot.REQUIRED', required), patch('reboot.os.geteuid', return_value=0), \
                    patch('sys.argv', ['reboot.py', '--apply']), patch('reboot.read_json', return_value={}), \
                    patch('reboot.subprocess.run') as command, patch('reboot.announce') as announce:
                main()  # A transient deferral must not latch the systemd unit failed.
                command.assert_not_called()
                announce.assert_called_once()

    def run_ready(self, apply, busy=False):
        """Exercise real temporary lock files; the reboot command is always mocked."""
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            for name in ('required', 'deploy.lock', 'lock-frontend', 'lock'):
                (root / name).touch()
            paths = {'/var/lock/starter-deploy.lock': root / 'deploy.lock', '/var/lib/dpkg': root}
            def path(value):
                return paths.get(value, Path(value))
            with patch('reboot.REQUIRED', root / 'required'), patch('reboot.os.geteuid', return_value=0), \
                    patch('sys.argv', ['reboot.py', '--apply' if apply else '--check']), \
                    patch('reboot.time.time', return_value=1060), patch('reboot.read_json', return_value=self.healthy()), \
                    patch('reboot.Path', side_effect=path), patch('reboot.BOOT_ID') as boot, \
                    patch('reboot.atomic_json') as write, patch('reboot.subprocess.run') as command, \
                    patch('reboot.announce') as announce, patch('reboot.fcntl.lockf') as apt_lock:
                boot.read_text.return_value = 'old-boot\n'
                if busy:
                    apt_lock.side_effect = BlockingIOError()
                main()
                return write, command, announce

    def test_check_never_writes_plan_announces_or_reboots(self):
        write, command, announce = self.run_ready(False)
        write.assert_not_called()
        command.assert_not_called()
        announce.assert_not_called()

    def test_apply_writes_plan_before_reboot_and_respects_package_lock(self):
        write, command, announce = self.run_ready(True)
        self.assertEqual(write.call_args.args[1]['boot_id'], 'old-boot')
        self.assertEqual(write.call_args.args[1]['phase'], 'pending')
        command.assert_called_once_with(['systemctl', 'reboot'], check=True, timeout=30)
        self.assertIn('MAINTENANCE]', announce.call_args.args[0])
        write, command, announce = self.run_ready(True, busy=True)
        write.assert_not_called()
        command.assert_not_called()
        self.assertIn('WARNING]', announce.call_args.args[0])


class CollectorRebootTests(unittest.TestCase):
    def sample(self, plan, now, healthy, previous_maintenance=False):
        from collect import collect
        with tempfile.TemporaryDirectory() as directory, ExitStack() as stack:
            root = Path(directory).resolve()
            (root / 'deploy.lock').touch()
            (root / 'meminfo').write_text('MemTotal: 1000 kB\nMemAvailable: 800 kB\n')
            (root / 'boot').write_text('new')
            backup = root / 'backups'
            snapshot = backup / '.snapshot-test'
            snapshot.mkdir(parents=True)
            receipt = snapshot / 'SHA256SUMS'
            receipt.touch()
            os.utime(receipt, (now - 3600, now - 3600))
            (backup / 'last-success').symlink_to(snapshot)
            paths = {'/var/lock/starter-deploy.lock': root / 'deploy.lock', '/proc/meminfo': root / 'meminfo',
                     '/var/backups/starter': backup, '/var/backups/starter/last-success': backup / 'last-success',
                     '/var/lib/starter/deployed-sha': root / 'absent',
                     '/etc/starter/monitoring/nginx/dashboard.conf': root / 'absent'}
            def command(args, *unused):
                if args[0] == 'docker':
                    return '3'
                if args[:2] == ['systemctl', 'is-active']:
                    return 'active'
                if args[:2] == ['systemctl', 'show']:
                    return 'success'
                return ''
            def container(name):
                return {'name': name, 'healthy': healthy, 'started': 'new', 'restarts': 0}
            patches = {'Path': lambda value: paths.get(value, Path(value)), 'BOOT_ID': root / 'boot',
                       'read_json': lambda *unused: plan, 'atomic_json': lambda *unused: None,
                       'container': container, 'resources': lambda *unused: None,
                       'public_check': lambda *unused: healthy, 'command': command,
                       'tls_days': lambda *unused: 90,
                       'http_json': lambda *unused: {'alarms': {
                           'reboot': {'name': 'system_reboot_detection', 'status': 'WARNING'},
                           'other': {'name': 'other_alarm', 'status': 'CRITICAL'}}}}
            for name, value in patches.items():
                stack.enter_context(patch('collect.' + name, side_effect=value) if callable(value)
                                    else patch('collect.' + name, value))
            stack.enter_context(patch('collect.shutil.disk_usage', return_value=SimpleNamespace(total=100, free=10)))
            stack.enter_context(patch('collect.os.statvfs', return_value=SimpleNamespace(f_favail=90, f_files=100)))
            previous = {'maintenance': previous_maintenance,
                        'containers': [{'name': name, 'started': 'old', 'restarts': 0} for name in SERVICES]}
            return collect({'public_origin': 'https://example.test'}, previous, now)

    def test_grace_suppresses_expected_noise_but_preserves_resource_alerts(self):
        plan = {'boot_id': 'old', 'requested_at': 1000, 'phase': 'pending',
                'observed_boot_id': 'new', 'boot_seen_at': 1060}
        during = self.sample(plan, 1120, False)
        self.assertTrue(during['maintenance'])
        self.assertEqual(during['failures'], ['disk-free-below-20-percent', 'netdata-other_alarm'])
        expired = self.sample(plan, 1660, False)
        self.assertFalse(expired['maintenance'])
        for name in ('planned-reboot-recovery-failed', 'container-backend', 'website-unavailable',
                     'api-or-database-unavailable', 'netdata-system_reboot_detection'):
            self.assertIn(name, expired['failures'])

    def test_healthy_planned_reboot_avoids_container_restart_storm(self):
        plan = {'boot_id': 'old', 'requested_at': 1000, 'phase': 'pending', 'good': 1,
                'observed_boot_id': 'new', 'boot_seen_at': 1060}
        status = self.sample(plan, 1180, True, previous_maintenance=True)
        self.assertEqual(status['planned_reboot']['phase'], 'recovered')
        self.assertFalse(status['maintenance'])
        self.assertEqual(status['failures'], ['disk-free-below-20-percent', 'netdata-other_alarm'])

    def test_unexpected_reboot_still_reports_restart_and_reboot_alarm(self):
        status = self.sample(None, 1180, True)
        self.assertIn('container-restarted-backend', status['failures'])
        self.assertIn('netdata-system_reboot_detection', status['failures'])
