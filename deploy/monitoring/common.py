"""Non-secret status/configuration helpers shared by monitoring services."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

SERVICES = ('postgres', 's3', 'backend', 'portal', 'nginx')
EXPECTED_HEALTH = {'postgres', 'backend', 'portal'}
CONFIG = Path('/etc/starter-monitoring/settings.json')
STATUS = Path('/var/lib/starter-monitoring/status.json')


def settings(path=CONFIG):
    data = json.loads(path.read_text())
    for field in ('origin', 'public_origin'):
        url = urlsplit(data[field])
        if url.scheme != 'https' or not url.hostname or url.username or url.password or url.port or url.path not in ('', '/') or url.query or url.fragment:
            raise ValueError('Expected HTTPS origin without a path')
        if any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789.-' for c in url.hostname):
            raise ValueError('Invalid hostname')
        data[field] = data[field].rstrip('/')
    return data


def atomic_json(path, data, mode=0o600):
    path = Path(path)
    tmp = path.with_suffix('.partial')
    with tmp.open('w') as stream:
        os.chmod(tmp, mode)
        json.dump(data, stream, allow_nan=False)
    tmp.replace(path)


def read_json(path, default=None):
    try:
        return json.loads(Path(path).read_text())
    except (OSError, ValueError):
        return default


def http_json(url, timeout=5):
    with urlopen(Request(url, headers={'User-Agent': 'Starter-Monitor/1'}), timeout=timeout) as response:
        raw = response.read(2_000_001)
        if response.status != 200 or len(raw) > 2_000_000:
            raise ValueError('Invalid metrics response')
        return json.loads(raw)
