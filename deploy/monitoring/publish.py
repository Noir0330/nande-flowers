#!/usr/bin/env python3
"""Publish a separate DNS/TLS vhost only when explicitly run by the operator."""
import argparse
import fcntl
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlsplit
from common import CONFIG, atomic_json, settings

INGRESS = Path('/etc/starter/monitoring/nginx/dashboard.conf')


class PublicationError(RuntimeError):
    """Only fixed stage names, exit codes and allowlisted reasons enter output."""


def command_stage(args):
    if args[:2] == ['docker', 'run']:
        return 'ACME_CERTIFICATE'
    if args[:3] == ['docker', 'exec', 'starter-nginx-1']:
        return 'NGINX_CONFIG' if '-t' in args else 'NGINX_RELOAD'
    if args[0] == 'curl':
        return 'UI_SOCKET' if '--unix-socket' in args else 'HTTPS_CHECK'
    if args[0] == 'systemctl':
        return 'RENEWAL_TIMER'
    return 'COMMAND'


def failure_reason(output):
    output = output.lower()
    reasons = (
        ('nxdomain', 'DNS_NXDOMAIN'),
        ('no valid a records', 'DNS_NO_ADDRESS'),
        ('dns problem', 'DNS_ERROR'),
        ('could not resolve', 'DNS_ERROR'),
        ('invalid response', 'ACME_CHALLENGE_RESPONSE'),
        ('unauthorized', 'ACME_UNAUTHORIZED'),
        ('rate limit', 'RATE_LIMIT'),
        ('too many certificates', 'RATE_LIMIT'),
        ('connection refused', 'CONNECTION_REFUSED'),
        ('timed out', 'TIMEOUT'),
        ('timeout', 'TIMEOUT'),
        ('permission denied', 'PERMISSION_DENIED'),
        ('cannot load certificate', 'CERTIFICATE_UNAVAILABLE'),
        ('host not found in upstream', 'UPSTREAM_DNS'),
        ('unknown directive', 'NGINX_DIRECTIVE'),
        ('no such file or directory', 'MISSING_FILE'),
    )
    return next((reason for marker, reason in reasons if marker in output), 'DETAIL_NOT_CLASSIFIED')


def run(args):
    stage = command_stage(args)
    print('Checking ' + stage + '...', flush=True)
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=480)
    except subprocess.TimeoutExpired:
        raise PublicationError(stage + ': TIMEOUT') from None
    except OSError as error:
        raise PublicationError(stage + ': OS_ERROR_' + str(error.errno)) from None
    if stage == 'HTTPS_CHECK' and result.returncode == 0 and (result.stdout or '').strip() != '200':
        status = (result.stdout or '').strip()
        reason = 'HTTP_' + status if re.fullmatch(r'[1-5][0-9]{2}', status) else 'INVALID_STATUS'
        raise PublicationError(stage + ': ' + reason)
    if result.returncode:
        reason = failure_reason((result.stdout or '') + '\n' + (result.stderr or ''))
        if stage == 'HTTPS_CHECK':
            curl_reasons = {7: 'CONNECTION_FAILED', 28: 'TIMEOUT', 35: 'TLS_HANDSHAKE', 60: 'TLS_VERIFICATION'}
            reason = curl_reasons.get(result.returncode, reason)
            status = (result.stdout or '').strip()
            if result.returncode == 22 and re.fullmatch(r'[1-5][0-9]{2}', status):
                reason = 'HTTP_' + status
        raise PublicationError(f'{stage}: exit={result.returncode}; {reason}')


def safe_failure(error):
    if isinstance(error, PublicationError):
        return str(error)
    if isinstance(error, subprocess.CalledProcessError):
        return 'PREFLIGHT_COMMAND: exit=' + str(error.returncode)
    if isinstance(error, OSError):
        return 'FILESYSTEM: OS_ERROR_' + str(error.errno)
    return 'CONFIG_OR_RUNTIME: ' + type(error).__name__


def nginx_config(host, tls):
    http = f'''server {{
    listen 80;
    server_name {host};
    location /.well-known/acme-challenge/ {{ root /var/www/certbot; }}
    location / {{ return 301 https://{host}$request_uri; }}
}}
'''
    if not tls:
        return http
    return http + f'''
limit_req_zone $binary_remote_addr zone=starter_monitor_login:1m rate=5r/m;
server {{
    listen 443 ssl;
    server_name {host};
    ssl_certificate /etc/nginx/monitoring-tls/live/{host}/fullchain.pem;
    ssl_certificate_key /etc/nginx/monitoring-tls/live/{host}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 4k;
    access_log off;
    add_header X-Robots-Tag "noindex, nofollow, noarchive" always;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy same-origin always;
    add_header Strict-Transport-Security "max-age=31536000" always;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Connection "";
    proxy_connect_timeout 3s;
    proxy_read_timeout 20s;
    location = /healthz {{ return 404; }}
    location = /auth/check {{ return 404; }}
    location = /auth/login {{
        limit_req zone=starter_monitor_login burst=5 nodelay;
        limit_req_status 429;
        proxy_pass http://unix:/run/starter-monitoring/ui.sock;
    }}
    location / {{ proxy_pass http://unix:/run/starter-monitoring/ui.sock; }}
}}
'''


def reload():
    run(['docker', 'exec', 'starter-nginx-1', 'nginx', '-t'])
    run(['docker', 'exec', 'starter-nginx-1', 'nginx', '-s', 'reload'])


def verify_https(origin, host):
    # nginx -s reload acknowledges a signal, not readiness of the new workers.
    # Keep verification enabled and give the new SNI vhost a bounded startup window.
    for attempt in range(10):
        try:
            run(['curl', '--fail', '--silent', '--show-error', '--output', '/dev/null',
                 '--write-out', '%{http_code}', '--noproxy', '*', '--resolve', host + ':443:127.0.0.1',
                 '--connect-timeout', '3', '--max-time', '8', origin + '/login'])
            return
        except PublicationError:
            if attempt == 9:
                raise
            print('Waiting for HTTPS readiness (' + str(attempt + 1) + '/10)...', flush=True)
            time.sleep(2)


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--publish', action='store_true')
    mode.add_argument('--renew', action='store_true')
    parser.add_argument('--email')
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit('Run as root.')
    os.umask(0o077)
    cfg = settings()
    host = urlsplit(cfg['origin']).hostname
    if host == urlsplit(cfg['public_origin']).hostname:
        raise SystemExit('Monitoring requires a separate hostname.')
    email = args.email or cfg.get('tls_email', '')
    if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
        raise SystemExit('Pass --email on first publication.')
    with Path('/var/lock/starter-deploy.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        mounts = subprocess.check_output(['docker', 'inspect', '--format', '{{range .Mounts}}{{println .Destination}}{{end}}', 'starter-nginx-1'], text=True)
        for path in ('/etc/nginx/monitoring', '/etc/nginx/monitoring-tls', '/run/starter-monitoring'):
            if path not in mounts.splitlines():
                raise SystemExit('Deploy the updated production Compose before publishing monitoring.')
        run(['curl', '--fail', '--silent', '--unix-socket', '/run/starter-monitoring/ui.sock', 'http://localhost/healthz'])
        if args.renew and not INGRESS.exists():
            raise SystemExit('Publish the dashboard before enabling renewal.')
        old = INGRESS.read_bytes() if INGRESS.exists() else None
        try:
            if old is None:
                INGRESS.write_text(nginx_config(host, False)); INGRESS.chmod(0o644)
                reload()
            run(['docker', 'run', '--rm', '--network', 'bridge',
                 '-v', 'starter_certbot-webroot:/var/www/certbot',
                 '-v', '/etc/starter/monitoring/letsencrypt:/etc/letsencrypt',
                 'certbot/certbot:latest', 'certonly', '--non-interactive', '--webroot',
                 '--webroot-path', '/var/www/certbot', '--cert-name', host,
                 '--email', email, '--agree-tos', '--keep-until-expiring', '-d', host])
            INGRESS.write_text(nginx_config(host, True)); INGRESS.chmod(0o644)
            reload()
            verify_https(cfg['origin'], host)
            cfg['tls_email'] = email
            atomic_json(CONFIG, cfg, 0o644)
        except Exception as error:
            if old is None:
                INGRESS.unlink(missing_ok=True)
            else:
                INGRESS.write_bytes(old); INGRESS.chmod(0o644)
            try:
                reload()
            except Exception as rollback_error:
                raise PublicationError(safe_failure(error) + '; INGRESS_ROLLBACK_FAILED: ' + safe_failure(rollback_error)) from None
            raise
    run(['systemctl', 'enable', '--now', 'starter-monitoring-tls.timer'])
    print('Monitoring HTTPS and renewal timer ready. Verify login and Slack delivery.')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        raise SystemExit('Monitoring publication/renewal failed: ' + safe_failure(error)) from None
