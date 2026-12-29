#!/usr/bin/env python3
"""Package an explicit non-secret allowlist for owner-operated VPS installation."""
import hashlib
from pathlib import Path
import tarfile

base = Path(__file__).resolve().parent
names = ['server.py', 'auth_store.py', 'common.py', 'collect.py', 'alerts.py', 'reboot.py',
         'provision-account.py', 'publish.py', 'test-notification.py', 'install.py',
         'install-netdata.sh', 'settings.example.json', 'notifications.example.json', 'README.mn.md']
names += ['systemd/' + name for name in ('starter-monitoring-ui.service', 'starter-monitoring-collect.service',
          'starter-monitoring-collect.timer', 'starter-monitoring-tls.service', 'starter-monitoring-tls.timer',
          'starter-monitoring-reboot.service', 'starter-monitoring-reboot.timer')]
names += ['build/web/' + name for name in ('login.html', 'dashboard.html', 'styles.css', 'login.js', 'dashboard.js')]
for name in names:
    if not (base / name).is_file() or (base / name).is_symlink():
        raise SystemExit('Missing package input: ' + name + '. Run build.py first.')
output = base / 'build/starter-monitoring.tar.gz'
with tarfile.open(output, 'w:gz') as archive:
    for name in names:
        archive.add(base / name, arcname='monitoring/' + name, recursive=False)
checksum = hashlib.sha256(output.read_bytes()).hexdigest()
output.with_suffix(output.suffix + '.sha256').write_text(checksum + '  ' + output.name + '\n')
print('Created ' + str(output) + ' and SHA256 sidecar (no credentials, data or test fixtures).')
