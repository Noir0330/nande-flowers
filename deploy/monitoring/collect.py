#!/usr/bin/env python3
"""Root-only bounded inspection. Never read container environments or production config."""
import concurrent.futures
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
from urllib.parse import urlsplit

from alerts import advance, slack
from common import SERVICES, EXPECTED_HEALTH, STATUS, atomic_json, http_json, read_json, settings
from reboot import BOOT_ID, PLAN, expected_reboot_alarm, progress

STATE = Path('/var/lib/starter-monitoring-private')


def command(args, timeout=8):
    return subprocess.check_output(args, text=True, stderr=subprocess.DEVNULL, timeout=timeout).strip()


def container(name):
    result = {'name': name, 'state': 'unavailable', 'health': 'unavailable', 'restarts': None, 'started': None}
    try:
        # Select individual fields, never the whole State (health output) or Config (secrets).
        raw = command(['docker', 'inspect', '--format', '{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}|{{.RestartCount}}|{{.State.StartedAt}}', 'starter-' + name + '-1'])
        state, health, restarts, started = raw.split('|')
        if state not in ('running', 'exited', 'restarting', 'created', 'paused', 'dead', 'removing') or health not in ('none', 'healthy', 'unhealthy', 'starting'):
            raise ValueError()
        result.update(state=state, health=health, restarts=int(restarts), started=started[:40])
    except Exception:
        pass
    result['healthy'] = result['state'] == 'running' and (result['health'] == 'healthy' if name in EXPECTED_HEALTH else result['health'] in ('none', 'healthy'))
    return result


def memory_bytes(value):
    match = re.fullmatch(r'([0-9.]+)\s*(B|kB|MB|GB|KiB|MiB|GiB)', value.strip())
    if not match:
        raise ValueError('Invalid memory measurement')
    scale = {'B': 1, 'kB': 1000, 'MB': 1000**2, 'GB': 1000**3, 'KiB': 1024, 'MiB': 1024**2, 'GiB': 1024**3}
    return int(float(match[1]) * scale[match[2]])


def resources(containers):
    try:
        raw = command(['docker', 'stats', '--no-stream', '--format', '{{json .}}', *['starter-' + name + '-1' for name in SERVICES]], 10)
        rows = {row['Name']: row for row in map(json.loads, raw.splitlines())}
    except Exception:
        rows = {}
    for item in containers:
        item.update(cpu_percent=None, memory_bytes=None)
        try:
            row = rows['starter-' + item['name'] + '-1']
            cpu = float(row['CPUPerc'].rstrip('%'))
            if not 0 <= cpu <= (os.cpu_count() or 1) * 100:
                raise ValueError()
            item.update(cpu_percent=cpu, memory_bytes=memory_bytes(row['MemUsage'].split('/')[0]))
        except (KeyError, ValueError):
            pass


def public_check(origin, path, local=False):
    args = ['curl', '--fail', '--silent', '--show-error', '--connect-timeout', '3', '--max-time', '8', '--max-filesize', '2000000']
    if local:
        args += ['--resolve', urlsplit(origin).hostname + ':443:127.0.0.1']
    args += ['--write-out', '\n%{http_code}', origin + path]
    try:
        body, status = command(args, 10).rsplit('\n', 1)
        if status != '200':
            return False
        return path == '/' or (json.loads(body).get('ok') is True and json.loads(body).get('db') == 'up')
    except Exception:
        return False


def tls_days(origin):
    # Public certificate over HTTPS; no local certificate/private-key files are read.
    import socket
    import ssl
    host = urlsplit(origin).hostname
    with socket.create_connection(('127.0.0.1', 443), timeout=5) as stream:
        with ssl.create_default_context().wrap_socket(stream, server_hostname=host) as tls:
            return int((ssl.cert_time_to_seconds(tls.getpeercert()['notAfter']) - time.time()) // 86400)


def collect(cfg, previous, now):
    failures = []
    maintenance = False
    with Path('/var/lock/starter-deploy.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            fcntl.flock(lock, fcntl.LOCK_UN)
        except BlockingIOError:
            maintenance = True
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        containers = list(pool.map(container, SERVICES))
        future_home = pool.submit(public_check, cfg['public_origin'], '/', True)
        future_api = pool.submit(public_check, cfg['public_origin'], '/api/v1/health', True)
        home, api = future_home.result(), future_api.result()
    resources(containers)
    boot_id = BOOT_ID.read_text().strip()
    plan, reboot_grace, reboot_failed = progress(read_json(PLAN), boot_id, now,
                                               home and api and all(item['healthy'] for item in containers))
    if plan:
        atomic_json(PLAN, plan)
    if reboot_failed:
        failures.append('planned-reboot-recovery-failed')
    try:
        command(['curl', '--fail', '--silent', '--max-time', '5', '--unix-socket', '/run/starter-monitoring/ui.sock', 'http://localhost/healthz'])
    except Exception:
        failures.append('monitoring-ui-unavailable')
    try:
        connections = int(command(['docker', 'exec', 'starter-postgres-1', 'psql', '-U', 'starter', '-d', 'starter', '-At', '-c', "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database();"]))
    except Exception:
        connections = None
        failures.append('postgres-metrics-unavailable')
    for item in containers:
        if not item['healthy']:
            failures.append('container-' + item['name'])
    if not home:
        failures.append('website-unavailable')
    if not api:
        failures.append('api-or-database-unavailable')
    disk = shutil.disk_usage('/')
    vfs = os.statvfs('/')
    mem = {line.split(':')[0]: int(line.split()[1]) for line in Path('/proc/meminfo').read_text().splitlines()}
    host = {'cpus': os.cpu_count(), 'memory_total': mem['MemTotal'] * 1024, 'memory_available': mem['MemAvailable'] * 1024,
            'disk_total': disk.total, 'disk_free': disk.free, 'inode_free_percent': vfs.f_favail / max(1, vfs.f_files) * 100}
    if disk.free / disk.total < .2:
        failures.append('disk-free-below-20-percent')
    if host['inode_free_percent'] < 20:
        failures.append('inodes-free-below-20-percent')
    if mem['MemAvailable'] / mem['MemTotal'] < .15:
        failures.append('memory-available-below-15-percent')
    timers = []
    for name in ('backup', 'certificates'):
        try:
            state = command(['systemctl', 'is-active', 'starter-' + name + '.timer'])
            outcome = command(['systemctl', 'show', 'starter-' + name + '.service', '-p', 'Result', '--value'])
            ok = state == 'active' and outcome == 'success'
        except Exception:
            state, outcome, ok = 'unavailable', 'unavailable', False
        timers.append({'name': name, 'state': state, 'result': outcome})
        if not ok:
            failures.append(name + '-timer-or-job-failed')
    try:
        # Metadata only: no dump, archive, production config or checksum contents read.
        checkpoint = Path('/var/backups/starter/last-success').resolve(strict=True)
        if checkpoint.parent != Path('/var/backups/starter') or not checkpoint.name.startswith('.snapshot-'):
            raise ValueError()
        age = now - (checkpoint / 'SHA256SUMS').stat().st_mtime
        if age < -60 or age > 26 * 3600:
            failures.append('local-checkpoint-stale')
    except Exception:
        age = None
        failures.append('local-checkpoint-unavailable')
    try:
        days = tls_days(cfg['public_origin'])
        if days < 30:
            failures.append('website-tls-under-30-days')
    except Exception:
        days = None
        failures.append('website-tls-unavailable')
    try:
        failed = command(['systemctl', '--failed', '--no-legend', '--plain'])
        if failed.strip():
            failures.append('systemd-failed-units')
    except Exception:
        failures.append('systemd-check-unavailable')
    alarms = []
    try:
        data = http_json('http://127.0.0.1:19999/api/v1/alarms')
        for key, item in data.get('alarms', {}).items():
            if item.get('status') in ('WARNING', 'CRITICAL'):
                name = re.sub('[^a-zA-Z0-9_.-]', '_', str(item.get('name', key)))[:100]
                alarms.append({'name': name, 'status': item['status']})
                if not (name == 'system_reboot_detection' and expected_reboot_alarm(plan, boot_id, now)):
                    failures.append('netdata-' + name)
    except Exception:
        failures.append('netdata-unavailable')
    old = {x['name']: x for x in (previous or {}).get('containers', [])}
    restart_events = (previous or {}).get('restart_events', {})
    for item in containers:
        last = old.get(item['name'])
        if not reboot_grace and not (previous or {}).get('maintenance') and last and item['started'] and last.get('started') and (item['started'] != last['started'] or item['restarts'] != last.get('restarts')):
            restart_events[item['name']] = now
    restart_events = {name: at for name, at in restart_events.items() if now - at < 600}
    failures.extend('container-restarted-' + name for name in restart_events)
    try:
        release = Path('/var/lib/starter/deployed-sha').read_text().strip()
        if not re.fullmatch('[a-f0-9]{40}', release):
            release = None
    except OSError:
        release = None
    if maintenance or reboot_grace:
        failures = [name for name in failures if not name.startswith(('container-', 'website-unavailable', 'api-or-database-unavailable', 'postgres-metrics-unavailable'))]
        restart_events = {}
    if Path('/etc/starter/monitoring/nginx/dashboard.conf').exists():
        try:
            if tls_days(cfg['origin']) < 30:
                failures.append('monitoring-tls-under-30-days')
        except Exception:
            failures.append('monitoring-tls-unavailable')
        try:
            if command(['systemctl', 'is-active', 'starter-monitoring-tls.timer']) != 'active':
                failures.append('monitoring-tls-timer-inactive')
        except Exception:
            failures.append('monitoring-tls-timer-inactive')
    return {'timestamp': now, 'maintenance': maintenance or reboot_grace, 'host': host, 'containers': containers, 'homepage': home, 'api': api,
            'planned_reboot': plan,
            'timers': timers, 'checkpoint_age': age, 'tls_days': days, 'release': release,
            'alarms': alarms[:50], 'failures': sorted(set(failures)), 'restart_events': restart_events, 'database_connections': connections}


def main():
    os.umask(0o077)
    with (STATE / 'collector.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        cfg = settings()
        now = time.time()
        previous = read_json(STATUS, {})
        try:
            status = collect(cfg, previous, now)
        except Exception:
            status = {'timestamp': now, 'failures': ['collector-failed'], 'containers': [], 'alarms': []}
        atomic_json(STATUS, status, 0o644)  # Web visibility survives a failed notification provider.
        channels = read_json('/etc/starter-monitoring/notifications.json', {}) or {}
        channels = {name: url for name, url in channels.items() if name in ('primary', 'secondary') and isinstance(url, str) and url}
        plan = status.get('planned_reboot') or {}
        notice = {'id': str(plan['requested_at']) + ':recovered',
                  'text': 'Scheduled reboot complete. Website, API and all containers passed two recovery checks.'} if plan.get('phase') == 'recovered' else None
        state, active, delivery = advance(read_json(STATE / 'alerts.json', {}), status['failures'], channels,
                                          lambda name, message: slack(channels[name], message + '\n' + cfg['origin']), now,
                                          levels={'netdata-' + alarm['name']: alarm['status'] for alarm in status.get('alarms', [])}, notice=notice)
        atomic_json(STATE / 'alerts.json', state)
        status.update(active_alerts=active, notifications=delivery, notifications_configured=bool(channels))
        atomic_json(STATUS, status, 0o644)
        print(json.dumps({'collected': True, 'failures': len(status['failures']), 'notification_failures': sum(v == 'delivery_failed' for v in delivery.values())}))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        raise SystemExit('Monitoring collection failed; inspect service/configuration locally.') from None
