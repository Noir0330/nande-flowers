#!/usr/bin/env python3
"""Verify the real generated dashboard without printing account/session values."""
import argparse
import http.cookiejar
import importlib.util
import json
from pathlib import Path
import shlex
import time
import urllib.error
import urllib.request


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', type=Path, required=True)
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location('template', args.bundle / 'template.py')
    template = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(template)
    template.host_guard()
    cfg = template.load_bundle(args.bundle)
    template.require(cfg['domain'].endswith('.test'), 'Only isolated .test labs are supported.')
    app = cfg['app']
    template.health(cfg)
    # Backup resume can serve requests before Docker's next periodic health sample.
    # Wait for that separate signal before asserting the dashboard's container state.
    for attempt in range(30):
        states = template.run(['docker', 'inspect', '--format', '{{.State.Health.Status}}',
                               *[app + '-' + service + '-1' for service in ('postgres', 'backend', 'portal')]])
        if states.decode().splitlines() == ['healthy'] * 3:
            break
        if attempt == 29:
            raise template.TemplateError('Docker health samples did not become healthy.')
        time.sleep(2)
    for unit in ('backup.timer', 'certificates.timer', 'monitoring-ui.service', 'monitoring-collect.timer', 'monitoring-tls.timer'):
        template.run(['systemctl', 'is-active', app + '-' + unit])
    template.run(['systemctl', 'is-active', 'netdata'])
    template.run(['systemctl', 'start', app + '-monitoring-collect.service'])
    origin = 'https://monitoring.' + cfg['domain']
    account = json.loads((Path('/etc') / app / 'monitoring-login.json').read_text())
    cookies = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cookies))

    def request(path, body=None, headers=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(origin + path, data=data,
                                     headers={'Content-Type': 'application/json', 'Origin': origin, **(headers or {})})
        try:
            with opener.open(req, timeout=15) as response:
                raw = response.read()
                return response.status, json.loads(raw) if 'application/json' in response.headers.get('Content-Type', '') else None
        except urllib.error.HTTPError as error:
            return error.code, None

    for path in ('/auth/operations', '/metrics/cpu'):
        template.require(request(path)[0] == 401, 'Unauthenticated metrics were not protected.')
    login = {'username': account['email'], 'password': account['password']}
    template.require(request('/auth/login', login, {'Origin': 'https://untrusted.test'})[0] == 403, 'Origin check failed.')
    template.require(request('/auth/login', login)[0] == 200, 'Monitoring login failed.')
    template.require(all(cookie.secure for cookie in cookies), 'Monitoring cookie must be Secure.')
    _, session = request('/auth/session')
    status, data = request('/auth/operations')
    template.require(status == 200 and not data['stale'], 'Monitoring data is stale/unavailable.')
    template.require(all(item['healthy'] for item in data['containers']), 'A monitored container is unhealthy.')
    template.require(request('/metrics/cpu')[0] == 200, 'CPU chart proxy failed.')
    template.require(request('/auth/logout', {}, {'X-CSRF-Token': session['csrf']})[0] == 200, 'Monitoring logout failed.')
    template.require(request('/auth/operations')[0] == 401, 'Logout did not revoke monitoring access.')
    print('PASS: app health, systemd timers, monitoring auth/origin/logout, live status and CPU metrics')
    print(json.dumps({'failures': data['failures'], 'notifications_configured': data['notifications_configured']}))
    values = dict(word.split('=', 1) for word in shlex.split((Path('/etc') / app / 'production.config').read_text()))
    if values['SMTP_HOST'] == 'mailpit':
        def message_count():
            with urllib.request.urlopen('http://127.0.0.1:8026/api/v1/messages', timeout=5) as response:
                return json.load(response)['total']
        before = message_count()
        body = json.dumps({'email': values['SEED_ADMIN_1_EMAIL']}).encode()
        req = urllib.request.Request(values['PUBLIC_ORIGIN'] + '/api/v1/auth/password-reset/request', data=body,
                                     headers={'Content-Type': 'application/json', 'Origin': values['PUBLIC_ORIGIN']})
        with urllib.request.urlopen(req, timeout=15) as response:
            template.require(response.status == 202, 'Password reset request failed.')
        for _ in range(10):
            if message_count() > before:
                print('PASS: password reset email delivered to local Mailpit (no external email sent)')
                break
            time.sleep(1)
        else:
            raise template.TemplateError('Password reset email did not reach Mailpit.')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        detail = str(error) if type(error).__name__ == 'TemplateError' else type(error).__name__
        raise SystemExit('Monitoring acceptance failed: ' + detail) from None
