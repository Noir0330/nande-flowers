"""Isolated browser fixture. Test-only credentials and synthetic metrics, never production."""
import json
import math
import os
from pathlib import Path
import shutil
import sys
import time

sys.path.insert(0, '/source')
from auth_store import initialize_accounts, password_digest, Store
import server

base = Path('/fixture')
base.mkdir(exist_ok=True)
initialize_accounts(base / 'accounts.sqlite3', 'test@example.test', b'fixture-salt', password_digest('test-only-password', b'fixture-salt'))
server.STATIC = Path('/source/build/web')


def metric(url):
    now = int(time.time())
    if 'system.cpu' in url:
        labels, values = ['time', 'user', 'system'], [12, 6]
    elif 'system.ram' in url:
        labels, values = ['time', 'used', 'free', 'cached', 'buffers'], [2100, 5000, 600, 200]
    else:
        labels, values = ['time', 'received', 'sent'], [1350, -870]
    return {'labels': labels, 'data': [[now - i * 15, *[v * (1 + math.sin(i / 4) * .25) for v in values]] for i in range(60)]}


server.http_json = metric
status = {'timestamp': time.time(), 'homepage': True, 'api': True, 'release': 'a' * 40,
          'host': {'cpus': 4, 'memory_total': 8 * 2 ** 30, 'disk_free': 63 * 2 ** 30, 'disk_total': 100 * 2 ** 30},
          'containers': [{'name': name, 'healthy': True, 'state': 'running', 'health': 'none' if name in ('nginx', 's3') else 'healthy', 'restarts': 0} for name in ('postgres', 's3', 'backend', 'portal', 'nginx')],
          'timers': [{'name': name, 'state': 'active', 'result': 'success'} for name in ('backup', 'certificates')],
          'checkpoint_age': 3600, 'tls_days': 70, 'failures': [], 'active_alerts': [], 'notifications_configured': True, 'notifications': {'primary': 'idle'}}
(base / 'status.json').write_text(json.dumps(status))
store = Store(base / 'accounts.sqlite3', base / 'sessions.sqlite3')
socket = Path('/run/starter-monitoring/ui.sock')
socket.unlink(missing_ok=True)
app = server.UnixServer(str(socket), server.handler_for(store, 'https://127.0.0.1:18443', base / 'status.json'))
socket.chmod(0o666)
app.serve_forever()
