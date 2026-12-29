#!/usr/bin/env python3
"""Install dedicated host services. Does not edit app config, credentials or ingress."""
import argparse
import os
import grp
from pathlib import Path
import pwd
import shutil
import subprocess

BASE = Path(__file__).resolve().parent
DEST = Path('/usr/local/lib/starter-monitoring')


def directory(path, mode, uid=0, gid=0):
    p = Path(path)
    p.mkdir(parents=True, exist_ok=True)
    p.chmod(mode)
    os.chown(p, uid, gid)
    return p


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--enable-reboot', action='store_true', help='Enable conditional 04:00 Asia/Ulaanbaatar reboots')
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit('Run as root.')
    os.umask(0o077)
    if not (BASE / 'build/web/dashboard.js').is_file():
        raise SystemExit('Build browser assets before installing.')
    subprocess.run(['docker', 'version', '--format', '{{.Server.Version}}'], check=True, stdout=subprocess.DEVNULL)
    try:
        user = pwd.getpwnam('starter-monitoring')
    except KeyError:
        subprocess.run(['useradd', '--system', '--user-group', '--home-dir', '/var/lib/starter-monitoring-auth', '--shell', '/usr/sbin/nologin', 'starter-monitoring'], check=True)
        user = pwd.getpwnam('starter-monitoring')
    if grp.getgrgid(user.pw_gid).gr_name != 'starter-monitoring':
        raise SystemExit('Monitoring requires its own dedicated OS group.')
    directory('/etc/starter-monitoring', 0o750, 0, user.pw_gid)
    directory('/var/lib/starter-monitoring', 0o755)
    directory('/var/lib/starter-monitoring-private', 0o700)
    directory('/var/lib/starter-monitoring-auth', 0o700, user.pw_uid, user.pw_gid)
    directory('/run/starter-monitoring', 0o755, user.pw_uid, user.pw_gid)
    for path in ('nginx', 'letsencrypt'):
        directory('/etc/starter/monitoring/' + path, 0o755 if path == 'nginx' else 0o700)
    directory(DEST, 0o755)
    directory(DEST / 'web', 0o755)
    for name in ('server.py', 'auth_store.py', 'common.py', 'collect.py', 'alerts.py', 'reboot.py', 'provision-account.py', 'publish.py', 'test-notification.py'):
        shutil.copyfile(BASE / name, DEST / name)
        (DEST / name).chmod(0o644)
    for path in (BASE / 'build/web').iterdir():
        if path.suffix in ('.html', '.css', '.js'):
            shutil.copyfile(path, DEST / 'web' / path.name)
            (DEST / 'web' / path.name).chmod(0o644)
    for source, target, mode in [('settings.example.json', 'settings.json', 0o644), ('notifications.example.json', 'notifications.json', 0o600)]:
        path = Path('/etc/starter-monitoring') / target
        if not path.exists():
            shutil.copyfile(BASE / source, path)
            path.chmod(mode)
    for path in (BASE / 'systemd').iterdir():
        shutil.copyfile(path, Path('/etc/systemd/system') / path.name)
        (Path('/etc/systemd/system') / path.name).chmod(0o644)
    subprocess.run(['systemctl', 'daemon-reload'], check=True)
    subprocess.run(['systemctl', 'enable', '--now', 'starter-monitoring-collect.timer'], check=True)
    if args.enable_reboot:
        # Security updates keep their existing policy; our timer owns reboot timing.
        Path('/etc/apt/apt.conf.d/99-starter-reboot').write_text('// Starter: scheduled reboot timer owns reboot timing.\nUnattended-Upgrade::Automatic-Reboot "false";\n')
        Path('/etc/apt/apt.conf.d/99-starter-reboot').chmod(0o644)
        subprocess.run(['systemctl', 'enable', '--now', 'starter-monitoring-reboot.timer'], check=True)
    if Path('/etc/starter-monitoring/accounts.sqlite3').exists():
        subprocess.run(['systemctl', 'enable', 'starter-monitoring-ui.service'], check=True)
        subprocess.run(['systemctl', 'restart', 'starter-monitoring-ui.service'], check=True)
    print('Installed. Provision a monitoring account if new; ingress remains unchanged.')


if __name__ == '__main__':
    main()
