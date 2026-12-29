"""Config preservation, isolated exports and inherited recovery behavior."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[3]
spec = importlib.util.spec_from_file_location('template', ROOT / 'deploy/template/template.py')
template = importlib.util.module_from_spec(spec)
spec.loader.exec_module(template)
lab_spec = importlib.util.spec_from_file_location('lab_acceptance', Path(__file__).with_name('lab_acceptance.py'))
lab = importlib.util.module_from_spec(lab_spec)
lab_spec.loader.exec_module(lab)


class TemplateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.bundle = Path(cls.directory.name) / 'bundle'
        cls.cfg = template.export_bundle(ROOT, cls.bundle, 'demoapp', 'demoapp.test', 'local/demoapp')

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_lab_cleanup_is_repeatable_and_preserves_real_releases(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            state = root / 'var/lib/demoapp/deployed-sha'
            state.parent.mkdir(parents=True)
            state.write_text('a' * 40)
            stages = root / 'srv/demoapp/releases'
            for sha in ('a' * 40, 'b' * 40, 'c' * 40):
                (stages / sha).mkdir(parents=True)
                (stages / sha / 'compose.yaml').write_text('old fixture')
            image = 'ghcr.io/local/demoapp-backend:' + 'b' * 40
            with patch.object(lab, 'Path', side_effect=lambda p: root / str(p).lstrip('/')), \
                    patch.object(template, 'host_guard'), patch.object(template, 'require_installed_identity'), \
                    patch.object(template, 'health'), patch.object(template, 'run', return_value=(image+'\n').encode()) as run:
                lab.cleanup_rehearsal_releases(template, self.cfg, 'a' * 40)
                self.assertTrue((stages / ('a' * 40) / 'compose.yaml').is_file())
                self.assertFalse((stages / ('b' * 40)).exists())
                self.assertFalse((stages / ('c' * 40)).exists())
                removed = [c.args[0] for c in run.call_args_list if c.args[0][:3] == ['docker', 'image', 'rm']]
                self.assertEqual(removed, [['docker', 'image', 'rm', image]])
                run.reset_mock(return_value=True)
                run.return_value = b''
                lab.cleanup_rehearsal_releases(template, self.cfg, 'a' * 40)
                self.assertEqual(run.call_count, 1)  # image inventory only
                state.write_text('c' * 40)
                run.reset_mock()
                with self.assertRaisesRegex(template.TemplateError, 'original release'):
                    lab.cleanup_rehearsal_releases(template, self.cfg, 'a' * 40)
                run.assert_not_called()

    def test_lab_return_preserves_the_original_staged_runtime(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            sha = 'a' * 40
            state = root / 'var/lib/demoapp/deployed-sha'
            state.parent.mkdir(parents=True)
            state.write_text(sha)
            stage = root / 'srv/demoapp/releases' / sha
            stage.mkdir(parents=True)
            original = stage / 'compose.yaml'
            original.write_text('previous runtime')
            with patch.object(lab, 'Path', side_effect=lambda p: root / str(p).lstrip('/')), \
                    patch.object(template, 'host_guard'), patch.object(template, 'require_installed_identity'), \
                    patch.object(template, 'health'), patch.object(template, 'run') as run:
                lab.return_to_original_release(template, self.cfg, self.bundle, sha)
                self.assertEqual(run.call_args.args[0], ['/usr/local/sbin/demoapp-deploy', sha])
                self.assertEqual(run.call_args.kwargs['env']['TEMPLATE_LOCAL_IMAGES'], '1')
                self.assertEqual(original.read_text(), 'previous runtime')
                (stage / 'unsafe').symlink_to(original)
                run.reset_mock()
                with self.assertRaisesRegex(template.TemplateError, 'Unsafe original'):
                    lab.return_to_original_release(template, self.cfg, self.bundle, sha)
                run.assert_not_called()

    def test_export_has_no_credentials_or_production_identity(self):
        for path in (self.bundle / 'deploy').rglob('*'):
            if path.is_file():
                self.assertNotIn('example.com', path.read_text())
                self.assertNotIn('/etc/starter', path.read_text())
                self.assertNotIn('/srv/starter', path.read_text())
        self.assertFalse(list(self.bundle.rglob('.env*')))
        self.assertFalse(list(self.bundle.rglob('production.config')))
        self.assertFalse((self.bundle / '.github').exists())
        template.load_bundle(self.bundle)

    def test_export_pins_infrastructure_and_lowercase_repository_tags(self):
        runtime = '\n'.join(p.read_text() for p in (self.bundle / 'deploy').rglob('*.sh'))
        runtime += (self.bundle / 'compose.yaml').read_text() + (self.bundle / 'compose.prod.yaml').read_text()
        for floating, pinned in template.IMAGE_PINS.items():
            self.assertNotIn(floating, runtime)
            self.assertIn(pinned, runtime)
        workflow = (self.bundle / 'examples/ci-cd.yml').read_text()
        self.assertNotIn('ghcr.io/${{ github.repository }}', workflow)
        self.assertIn('ghcr.io/local/demoapp-backend:${{ github.sha }}', workflow)
        self.assertIn('ssh -p "$VPS_PORT"', workflow)
        self.assertEqual(workflow.count('10#$VPS_PORT <= 65535'), 2)

    def test_workflow_rejects_invalid_port_before_network_commands(self):
        workflow = (self.bundle / 'examples/ci-cd.yml').read_text()
        check = next(line.strip() for line in workflow.splitlines() if '10#$VPS_PORT <= 65535' in line)
        for port in ('not-a-port', '22 -oProxyCommand=bad', '0', '65536'):
            result = subprocess.run(['bash', '-ec', check + '\necho reached'],
                                    env=dict(os.environ, VPS_PORT=port), capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn(b'reached', result.stdout)
        result = subprocess.run(['bash', '-ec', check + '\necho reached'],
                                env=dict(os.environ, VPS_PORT='2222'), capture_output=True)
        self.assertEqual(result.returncode, 0)

    def test_mismatched_bundle_refuses_release_and_operations_before_commands(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            identity = root / 'demoapp/project.json'
            identity.parent.mkdir()
            identity.write_text(json.dumps(dict(self.cfg, repository='other/project')))
            with patch.object(template, 'Path', side_effect=lambda p: root if str(p) == '/etc' else Path(p)), \
                    patch.object(template, 'run') as run:
                with self.assertRaisesRegex(template.TemplateError, 'identity differs'):
                    template.deploy(self.bundle, self.cfg, 'a' * 40, True)
                with self.assertRaisesRegex(template.TemplateError, 'identity differs'):
                    template.operations(SimpleNamespace(action='restore', confirm_restore=True), self.cfg)
                run.assert_not_called()

    def test_host_bootstrap_preserves_explicit_ssh_port_and_blocks_production(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            script = (ROOT / 'deploy/template/host.sh').read_text()
            script = script.replace('[[ $EUID == 0 ]]', 'true')
            script = script.replace('/etc/starter/production.config', str(root / 'production.config'))
            script = script.replace('. /etc/os-release', 'ID=ubuntu; VERSION_ID=24.04')
            script = script[:script.index('export DEBIAN_FRONTEND')]+script[script.index('# Only these container ports'):]
            path = root / 'host.sh'; path.write_text(script)
            ufw = root / 'ufw'; ufw.write_text('#!/bin/sh\nprintf "%s\n" "$*" >> "$TEST_UFW_LOG"\n'); ufw.chmod(0o755)
            env = dict(os.environ, PATH=str(root)+':'+os.environ['PATH'], TEST_UFW_LOG=str(root / 'calls'))
            result = subprocess.run(['bash', str(path), '2222'], env=env, capture_output=True)
            self.assertEqual(result.returncode, 0)
            self.assertEqual((root / 'calls').read_text().splitlines(), ['allow 2222/tcp','allow 80/tcp','allow 443/tcp','--force enable'])
            (root / 'calls').unlink()
            (root / 'production.config').touch()
            result = subprocess.run(['bash', str(path), '22'], env=env, capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse((root / 'calls').exists())

    def test_archive_contains_exactly_manifest_members(self):
        expected = set(json.loads((self.bundle / 'manifest.json').read_text())) | {'manifest.json'}
        with tarfile.open(self.bundle.with_name(self.bundle.name + '.tar.gz')) as archive:
            self.assertEqual(set(archive.getnames()), expected)
            self.assertTrue(all(member.isfile() for member in archive.getmembers()))

    def test_namespace_injection_and_production_targets_rejected(self):
        for app, domain, repo in [('starter', 'demo.test', 'local/demo'), ('bad;id', 'demo.test', 'local/demo'),
                                  ('demo', 'www.example.com', 'local/demo'),
                                  ('demo', 'demo.test;id', 'local/demo'), ('demo', 'demo.test', 'local/demo;id')]:
            with self.subTest(app=app, domain=domain), self.assertRaises(template.TemplateError):
                template.validate_project(app, domain, repo)

    def test_lab_subdomain_export_does_not_allow_existing_production_names(self):
        template.validate_project('labdemo', 'lab.example.com', 'local/labdemo')
        for domain in ('example.com', 'www.example.com', 'monitoring.example.com',
                       'api.example.com'):
            with self.subTest(domain=domain), self.assertRaises(template.TemplateError):
                template.validate_project('labdemo', domain, 'local/labdemo')
        with patch.object(template.sys, 'platform', 'linux'), patch.object(template.os, 'geteuid', return_value=0), \
                patch.object(template, 'Path') as path:
            path.return_value.exists.return_value = True
            with self.assertRaisesRegex(template.TemplateError, 'Existing Starter production host'):
                template.host_guard()

    def test_access_is_data_not_shell_code(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'access'
            path.write_text('SMTP_PASSWORD="$(touch /should-not-exist)"\n')
            self.assertEqual(template.read_access(path)['SMTP_PASSWORD'], '$(touch /should-not-exist)')
            path.write_text('UNKNOWN_KEY=private\n')
            with self.assertRaises(template.TemplateError) as error:
                template.read_access(path)
            self.assertNotIn('private', str(error.exception))
            path.write_text('TLS_EMAIL=one\nTLS_EMAIL=two\n')
            with self.assertRaises(template.TemplateError):
                template.read_access(path)
            path.write_text('STARTER_SLACK_PRIMARY=xoxb-fixture-private-token\n')
            with self.assertRaises(template.TemplateError) as error:
                template.read_access(path)
            self.assertNotIn('xoxb', str(error.exception))

    def test_public_init_requires_explicit_mode_before_host_mutation(self):
        with patch.object(template, 'run') as run:
            with self.assertRaises(template.TemplateError):
                template.initialize(self.bundle, dict(self.cfg, domain='example.com'), None, 'a' * 40, None)
            with self.assertRaises(template.TemplateError):
                template.initialize(self.bundle, self.cfg, None, 'a' * 40, None, public=True)
            run.assert_not_called()

    def test_github_access_is_accepted_but_never_enters_runtime_config(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'access'
            path.write_text('GITHUB_TOKEN=fixture-github-access\n')
            access = template.read_access(path)
            self.assertEqual(access['GITHUB_TOKEN'], 'fixture-github-access')
            runtime = template.dotenv(template.config_values(self.cfg, access))
            self.assertNotIn('GITHUB_TOKEN', runtime)
            self.assertNotIn('fixture-github-access', runtime)

    def test_vps_access_is_setup_data_and_never_enters_runtime_config(self):
        values = {'VPS_HOST': '192.0.2.10', 'VPS_USER': 'fixture-deployer', 'VPS_PORT': '2222',
                  'VPS_SSH_KEY_PATH': '/nonexistent/fixture-key', 'VPS_SSH_ALIAS': 'fixture-vps',
                  'VPS_SUDO_PASSWORD': 'fixture-sudo-secret', 'DEPLOY_DOMAIN': 'trial.example.test',
                  'DNS_PROVIDER': 'fixture-provider', 'DATA_ACCESS_EMAIL': 'fixture-owner@example.test',
                  'DATA_ACCESS_PASSWORD': "fixture-domain-$;'password"}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'access'
            path.write_text(''.join(key + '=' + value + '\n' for key, value in values.items()))
            access = template.read_access(path)
            self.assertEqual(access, values)
            runtime = template.dotenv(template.config_values(self.cfg, access))
            for key, value in values.items():
                self.assertNotIn(key + '=', runtime)
                if key != 'VPS_PORT':
                    self.assertNotIn(value, runtime)
            self.assertIn('https://www.demoapp.test', runtime)

    def test_ssh_password_without_key_is_preserved_as_data_only(self):
        password = "fixture-$()#;'=password"
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'access'
            path.write_text('VPS_HOST=192.0.2.10\nVPS_USER=fixture-user\nVPS_PORT=22\n'
                            + 'VPS_SSH_PASSWORD="' + password + '"\n'
                            + 'VPS_SUDO_PASSWORD="' + password + '"\n')
            access = template.read_access(path)
            self.assertEqual(access['VPS_SSH_PASSWORD'], password)
            self.assertEqual(access['VPS_SUDO_PASSWORD'], password)
            self.assertNotIn('VPS_SSH_KEY_PATH', access)
            runtime = template.dotenv(template.config_values(self.cfg, access))
            self.assertNotIn(password, runtime)
            self.assertNotIn('VPS_SSH_PASSWORD', runtime)
            self.assertNotIn('VPS_SUDO_PASSWORD', runtime)

    def test_vps_port_rejects_invalid_values_without_echoing_input(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'access'
            for value in ('0', '65536', '-22', 'private-port-value'):
                path.write_text('VPS_PORT=' + value + '\n')
                with self.subTest(value=value), self.assertRaises(template.TemplateError) as error:
                    template.read_access(path)
                self.assertEqual(str(error.exception), 'VPS_PORT must be between 1 and 65535.')
            path.write_text('VPS_PORT=\nVPS_SUDO_PASSWORD=\n')
            self.assertEqual(template.read_access(path), {'VPS_PORT': '', 'VPS_SUDO_PASSWORD': ''})

    def test_failed_initial_acme_does_not_install_certificate_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            tls = root / 'demoapp/tls'
            tls.mkdir(parents=True)
            with patch.object(template, 'Path', side_effect=lambda value: root if str(value) == '/etc' else Path(value)), \
                    patch.object(template, 'compose', side_effect=[b'', template.TemplateError('ACME failed')]):
                with self.assertRaises(template.TemplateError):
                    template.public_tls(self.cfg, {'TLS_EMAIL': 'admin@example.test'}, {})
            self.assertEqual(list(tls.iterdir()), [])

    def test_existing_starter_host_is_refused_before_mutation(self):
        with patch.object(template.sys, 'platform', 'linux'), patch.object(template.os, 'geteuid', return_value=0), \
                patch.object(template, 'Path') as path:
            path.return_value.exists.return_value = True
            with self.assertRaises(template.TemplateError) as error:
                template.host_guard()
            self.assertIn('Existing Starter production host', str(error.exception))

    def test_config_is_private_and_reruns_preserve_secrets(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'production.config'
            template.ensure_config(path, self.cfg, {})
            original = path.read_bytes()
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            template.ensure_config(path, self.cfg, {'TLS_EMAIL': 'new@example.test'})
            self.assertEqual(path.read_bytes(), original)
            other = template.config_values(self.cfg, {})
            self.assertNotIn(other['DEMOAPP_DB_PASSWORD'].encode(), original)
            path.chmod(0o644)
            with self.assertRaises(template.TemplateError):
                template.ensure_config(path, self.cfg, {})

    def test_completed_init_is_idempotent_and_does_not_read_new_access(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            state = root / 'var/lib/demoapp'
            state.mkdir(parents=True)
            (state / 'initialized').write_text('ready')
            (state / 'deployed-sha').write_text('a' * 40)
            identity = root / 'etc/demoapp/project.json'
            identity.parent.mkdir(parents=True)
            identity.write_text(json.dumps(dict(self.cfg, source_sha='older-source-metadata')))
            def local_path(value):
                return root / str(value).lstrip('/') if str(value) in ('/etc', '/var/lib') else Path(value)
            with patch.object(template, 'Path', side_effect=local_path), patch.object(template, 'health') as health, \
                    patch.object(template, 'read_access') as read_access, patch.object(template, 'run') as run:
                template.initialize(self.bundle, self.cfg, Path('/not-opened'), 'a' * 40, None)
                health.assert_called_once_with(self.cfg)
                read_access.assert_not_called()
                run.assert_not_called()

    def test_resend_requires_sender_and_lab_defaults_to_mailpit(self):
        values = template.config_values(self.cfg, {})
        self.assertEqual(values['SMTP_HOST'], 'mailpit')
        with self.assertRaises(template.TemplateError):
            template.config_values(self.cfg, {'SMTP_PASSWORD': 'fixture'})
        values = template.config_values(self.cfg, {'SMTP_PASSWORD': 'fixture', 'MAIL_FROM': 'Lab <noreply@notify.demo.test>'})
        self.assertEqual(values['SMTP_HOST'], 'smtp.resend.com')

    def test_repository_name_is_not_rewritten_by_app_namespace(self):
        cfg = dict(self.cfg, repository='owner/starterclone')
        self.assertEqual(template.render_text('ghcr.io/your-org/admin-starter-backend', cfg),
                         'ghcr.io/owner/starterclone-backend')

    def test_tampering_fails_before_host_actions(self):
        path = self.bundle / 'compose.yaml'
        original = path.read_bytes()
        try:
            path.write_bytes(original + b'\n# changed\n')
            with self.assertRaises(template.TemplateError):
                template.load_bundle(self.bundle)
        finally:
            path.write_bytes(original)

    def test_unlisted_metadata_is_rejected_before_installation(self):
        path = self.bundle / 'deploy/systemd/._demoapp-backup.service'
        try:
            path.write_bytes(b'\x00\xffmacOS metadata')
            with self.assertRaises(template.TemplateError):
                template.load_bundle(self.bundle)
        finally:
            path.unlink()

    def test_rendered_shell_syntax(self):
        for path in self.bundle.rglob('*.sh'):
            subprocess.run(['bash', '-n', str(path)], check=True, capture_output=True)

    def test_compose_modes_render_without_secrets(self):
        with tempfile.TemporaryDirectory() as directory:
            config = Path(directory) / 'fixture.config'
            config.write_text(template.dotenv(template.config_values(self.cfg, {})))
            for overlay in (None, 'compose.prod.bootstrap.yaml', 'compose.prod.yaml'):
                cmd = ['docker', 'compose', '--env-file', str(config), '-f', str(self.bundle / 'compose.yaml')]
                if overlay:
                    cmd += ['-f', str(self.bundle / overlay)]
                result = subprocess.run(cmd + ['config', '--quiet'], capture_output=True)
                self.assertEqual(result.returncode, 0, 'Generated Compose failed validation.')

    def test_existing_release_failure_suite_with_new_namespace(self):
        # Reuse the actual rollback fault-injection suite against the exported helper.
        source = template.render_text((ROOT / 'deploy/tests/test_release.py').read_text(), self.cfg)
        source = source.replace("SOURCE = Path(__file__).resolve().parents[1] / 'demoapp-deploy-root.sh'",
                                'SOURCE = Path(' + repr(str(self.bundle / 'deploy/demoapp-deploy-root.sh')) + ')')
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'test_release.py'
            path.write_text(source)
            result = subprocess.run([sys.executable, '-B', str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
