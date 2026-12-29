#!/usr/bin/env python3
"""Checks outside the VPS. Fixed public targets; no credentials in output."""
import concurrent.futures
import json
import os
import socket
import ssl
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from alerts import slack

TARGETS = {
    'website': ('https://www.example.com/', 200),
    'api': ('https://www.example.com/api/v1/health', 200),
    'dashboard-login': ('https://monitoring.example.com/login', 200),
    'dashboard-auth': ('https://monitoring.example.com/auth/operations', 401),
}


def check(item):
    name, (url, expected) = item
    try:
        with urlopen(Request(url, headers={'User-Agent': 'Starter-External-Monitor/1'}), timeout=10) as response:
            good = response.status == expected and response.url == url
            if name == 'api':
                data = json.loads(response.read(4096))
                good = good and data.get('ok') is True and data.get('db') == 'up'
            return None if good else name
    except HTTPError as error:
        return None if error.code == expected else name
    except Exception:
        return name


def tls(host):
    try:
        with socket.create_connection((host, 443), timeout=5) as stream:
            with ssl.create_default_context().wrap_socket(stream, server_hostname=host) as stream:
                remaining = ssl.cert_time_to_seconds(stream.getpeercert()['notAfter']) - time.time()
                return None if remaining >= 14 * 86400 else 'tls-' + host
    except Exception:
        return 'tls-' + host


def failures():
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        checks = list(pool.map(check, TARGETS.items()))
        checks += list(pool.map(tls, ('www.example.com', 'monitoring.example.com')))
    return sorted(item for item in checks if item)


def main():
    first = failures()
    time.sleep(10)
    second = failures()
    confirmed = sorted(set(first) & set(second))
    previous = None
    try:
        url = 'https://api.github.com/repos/' + os.environ['GITHUB_REPOSITORY'] + '/actions/workflows/monitoring-availability.yml/runs?status=completed&branch=main&per_page=5'
        request = Request(url, headers={'Authorization': 'Bearer ' + os.environ['GITHUB_TOKEN'], 'Accept': 'application/vnd.github+json'})
        with urlopen(request, timeout=10) as response:
            runs = json.load(response)['workflow_runs']
        previous = next((run['conclusion'] for run in runs if run['conclusion'] in ('success', 'failure')), None)
    except Exception:
        pass  # A GitHub API failure must not prevent outage notification.
    message = None
    if confirmed:
        message = '[Starter EXTERNAL ALERT] ' + ', '.join(confirmed)
    elif not first and not second and previous == 'failure':
        message = '[Starter EXTERNAL RECOVERY] Public website, API, dashboard and TLS checks are healthy.'
    delivery_failed = False
    configured = 0
    for name in ('PRIMARY', 'SECONDARY'):
        url = os.environ.get('STARTER_SLACK_' + name, '')
        if not url:
            continue
        configured += 1
        if message:
            try:
                slack(url, message)
            except Exception:
                delivery_failed = True
    print(json.dumps({'checks': 6, 'failures': confirmed, 'transient': sorted(set(first + second) - set(confirmed)),
                      'notification_destinations': configured, 'delivery_failed': delivery_failed}))
    return bool(confirmed or delivery_failed or not configured or first or second)


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception:
        raise SystemExit('External monitoring failed; no response bodies or notification URLs logged.') from None
