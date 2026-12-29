#!/usr/bin/env python3
"""Conditional maintenance reboot; --check never changes state or reboots."""
import argparse
from contextlib import ExitStack
import fcntl
import os
from pathlib import Path
import subprocess
import time

from alerts import REBOOT_REQUIRED, slack
from common import SERVICES, STATUS, atomic_json, read_json, settings

PLAN = Path('/var/lib/starter-monitoring-private/reboot.json')
BOOT_ID = Path('/proc/sys/kernel/random/boot_id')
REQUIRED = Path('/run/reboot-required')
GRACE = 600


def ready(status, now):
    """Do not reboot an unhealthy stack or one without a recent local backup."""
    age = now - status.get('timestamp', 0)
    containers = {item['name']: item.get('healthy') for item in status.get('containers', [])}
    return (0 <= age <= 180 and not status.get('maintenance')
            and status.get('homepage') is True and status.get('api') is True
            and all(containers.get(name) is True for name in SERVICES)
            and status.get('checkpoint_age') is not None and 0 <= status['checkpoint_age'] <= 26 * 3600
            and not (set(status.get('failures', [])) - {REBOOT_REQUIRED}))


def progress(plan, boot_id, now, healthy):
    """A persistent deadline bounds suppression even if startup never recovers."""
    if not plan or plan.get('phase') == 'recovered':
        return plan, False, False
    plan = dict(plan)
    rebooted = boot_id != plan['boot_id']
    if rebooted:
        plan.setdefault('observed_boot_id', boot_id)
        plan.setdefault('boot_seen_at', now)
        if plan['observed_boot_id'] != boot_id:
            return plan, False, True  # Another reboot during recovery is unexpected.
    plan['good'] = plan.get('good', 0) + 1 if rebooted and healthy else 0
    if plan['good'] >= 2:
        plan['phase'] = 'recovered'
        return plan, False, False
    expired = not 0 <= now - plan['requested_at'] < GRACE
    return plan, not expired, expired


def expected_reboot_alarm(plan, boot_id, now):
    # Netdata reports recent reboots for ten minutes after startup, independently
    # of app recovery. Suppress only the boot recorded by this maintenance run.
    return bool(plan and plan.get('observed_boot_id') == boot_id
                and 0 <= now - plan.get('boot_seen_at', 0) < GRACE)


def announce(message):
    # Existing runtime delivery only; URLs never enter output or persisted state.
    cfg = settings()
    channels = read_json('/etc/starter-monitoring/notifications.json', {}) or {}
    for name, url in channels.items():
        if name in ('primary', 'secondary') and url:
            try:
                slack(url, message + '\n' + cfg['origin'])
            except Exception:
                print(name + ': delivery_failed')


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit('Run as root.')
    if not REQUIRED.exists():
        print('No reboot required; skipped.')
        return
    now = time.time()
    if not ready(read_json(STATUS, {}), now):
        if args.apply:
            announce('[Starter WARNING]\n04:00 reboot deferred: health or local backup checks need attention.')
        # Deferral is not a failed unit: that would itself fail the next health
        # gate and prevent all future automatic attempts after a transient issue.
        print('Reboot deferred: fresh healthy status and local checkpoint required.')
        return
    with ExitStack() as stack:
        try:
            lock = stack.enter_context(Path('/var/lock/starter-deploy.lock').open('a'))
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            # APT uses POSIX record locks, not flock. Hold both through the request.
            for name in ('lock-frontend', 'lock'):
                apt = stack.enter_context((Path('/var/lib/dpkg') / name).open('r+'))
                fcntl.lockf(apt, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            if args.apply:
                announce('[Starter WARNING]\n04:00 reboot deferred: deployment, backup, TLS or package update is running.')
            print('Maintenance or package lock busy; skipped until next window.')
            return
        if args.check:
            print('Reboot required; health, backup and maintenance/package locks passed. Check only.')
            return
        plan = {'boot_id': BOOT_ID.read_text().strip(), 'requested_at': now, 'phase': 'pending', 'good': 0}
        atomic_json(PLAN, plan)
        announce('[Starter MAINTENANCE]\nStarting scheduled reboot after updates. Services may be briefly unavailable; recovery will be checked automatically.')
        # No shell, shutdown delay, package upgrade or application configuration change.
        subprocess.run(['systemctl', 'reboot'], check=True, timeout=30)
        print('Scheduled reboot requested.')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        raise SystemExit('Scheduled reboot failed; inspect service locally.') from None
