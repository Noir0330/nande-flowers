#!/usr/bin/env python3
"""Export the reviewed Starter deployment into an isolated, versioned app bundle.

No application code is rewritten. Only allowlisted infrastructure is rendered.
Access files are parsed as data, never sourced; credentials are never printed.
"""
import argparse
import contextlib
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.parse import urlsplit

BASE = Path(__file__).resolve().parent
ACCESS_KEYS = {'GITHUB_TOKEN', 'SMTP_PASSWORD', 'MAIL_FROM', 'TLS_EMAIL', 'STARTER_SLACK_PRIMARY',
               'STARTER_SLACK_SECONDARY', 'SEED_ADMIN_1_EMAIL', 'SEED_ADMIN_2_EMAIL',
               'VPS_HOST', 'VPS_USER', 'VPS_PORT', 'VPS_SSH_KEY_PATH', 'VPS_SSH_ALIAS',
               'VPS_SSH_PASSWORD', 'VPS_SUDO_PASSWORD', 'DEPLOY_DOMAIN', 'DNS_PROVIDER',
               'DATA_ACCESS_EMAIL', 'DATA_ACCESS_PASSWORD'}
# Multi-platform registry digests: reviewed infrastructure remains reproducible across exports.
IMAGE_PINS = {
    'postgres:17-alpine': 'postgres@sha256:18cfe3ef5e6815560c98237d6216d1e5119702fb0f3894c8785dd58b8bbe5d73',
    'chrislusf/seaweedfs:latest': 'chrislusf/seaweedfs@sha256:c2658820e763294a9e9de7b36c81e59b879e3459148351aee4e31a126ca64860',
    'axllent/mailpit:latest': 'axllent/mailpit@sha256:d5ecbb067db3705fa953d79e1b7f81ef84038df67aba6c52825d8c02a1ea748a',
    'nginx:1.27-alpine': 'nginx@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10',
    'alpine:3.21': 'alpine@sha256:bc21487101ae47172509130ee1092cc273a831968d64b617776d1f69c81e42ab',
    'certbot/certbot:latest': 'certbot/certbot@sha256:c5698da859429ccee0fcc299a8000368198222d1f9e789ab6e388b491e8ce06d',
}
STORAGE_PROBE = """import {S3Client,HeadBucketCommand} from '@aws-sdk/client-s3';
const e=process.env;
const client=new S3Client({endpoint:e.S3_ENDPOINT,region:e.S3_REGION,forcePathStyle:true,
 credentials:{accessKeyId:e.S3_ACCESS_KEY_ID,secretAccessKey:e.S3_SECRET_ACCESS_KEY},maxAttempts:1});
try {await client.send(new HeadBucketCommand({Bucket:e.S3_BUCKET}),{abortSignal:AbortSignal.timeout(5000)});} catch {process.exit(1);}
"""


class TemplateError(Exception):
    pass


def require(condition, message):
    if not condition:
        raise TemplateError(message)


def run(args, **kwargs):
    """Suppress child output, which may contain credentials or connection strings."""
    result = subprocess.run([str(x) for x in args], stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, **kwargs)
    require(result.returncode == 0, Path(str(args[0])).name + ' failed (exit ' + str(result.returncode) + ').')
    return result.stdout


def atomic(path, data, mode=0o600):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    require(not path.is_symlink(), 'Refusing a symbolic-link destination.')
    fd, name = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as stream:
            os.fchmod(stream.fileno(), mode)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def read_access(path):
    if path is None:
        return {}
    path = Path(path)
    require(path.is_file() and not path.is_symlink(), 'Access file must be a regular file.')
    result = {}
    for number, line in enumerate(path.read_text().splitlines(), 1):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        key, sep, value = line.partition('=')
        key, value = key.strip(), value.strip()
        require(sep and key in ACCESS_KEYS and key not in result,
                'Unknown or duplicate access key on line ' + str(number) + '.')
        if value[:1] in ('"', "'"):
            require(len(value) >= 2 and value[-1] == value[0], 'Unclosed access value.')
            value = value[1:-1]
        # Setup-only passwords never enter the shell-formatted runtime config.
        forbidden = "\r\n\x00" if key in ('VPS_SSH_PASSWORD', 'VPS_SUDO_PASSWORD', 'DATA_ACCESS_PASSWORD') else "\r\n\x00'"
        require(not any(c in value for c in forbidden), 'Unsupported character in access value.')
        if key.startswith('STARTER_SLACK_') and value:
            url = urlsplit(value)
            require(url.scheme == 'https' and url.hostname == 'hooks.slack.com'
                    and url.path.startswith('/services/') and not any((url.username, url.password, url.port, url.query, url.fragment)),
                    'Slack requires an incoming webhook URL, not a bot token.')
        if key == 'VPS_PORT' and value:
            require(bool(re.fullmatch(r'[0-9]{1,5}', value)) and 1 <= int(value) <= 65535,
                    'VPS_PORT must be between 1 and 65535.')
        result[key] = value
    return result


def dotenv(values):
    # Single quotes protect both Compose interpolation and the legacy shell helpers.
    for value in values.values():
        require(not any(c in str(value) for c in "\r\n\x00'"), 'Unsupported configuration value.')
    return ''.join(key + "='" + str(value) + "'\n" for key, value in sorted(values.items()))


def validate_project(app, domain, repository):
    require(bool(re.fullmatch('[a-z][a-z0-9]{2,19}', app)) and app != 'starter',
            'Use a separate app identifier: 3–20 lowercase letters/digits, not starter.')
    protected_parent = domain == 'example.com' or domain.endswith('.example.com')
    # A new lab subdomain may be exported for a separate host; existing production
    # names and the production host itself remain protected.
    require(bool(re.fullmatch(r'[a-z0-9]+(?:[.-][a-z0-9]+)+', domain))
            and len(domain) <= 180
            and (not protected_parent or domain == 'lab.example.com'),
            'Use a separate lab/demo domain; existing production names are protected.')
    require(bool(re.fullmatch(r'[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9_.-]*', repository)),
            'Repository must be a lowercase owner/name.')


def render_text(text, cfg):
    # Order matters: replace external identities before the namespace.
    replacements = list(IMAGE_PINS.items()) + [('ghcr.io/your-org/admin-starter', 'ghcr.io/' + cfg['repository']),
                    ('-u your-org ', '-u ' + cfg['repository'].split('/')[0] + ' '),
                    ('monitoring.example.com', 'monitoring.' + cfg['domain']),
                    ('www.example.com', 'www.' + cfg['domain']),
                    ('example.com', cfg['domain']),
                    ('Admin Starter', cfg['app']), ('STARTER', cfg['app'].upper()),
                    ('STARTER', cfg['app'].upper()),
                    ('STARTER', cfg['app'].upper()), ('Starter', cfg['app']), ('starter', cfg['app'])]
    mapping = dict(replacements)
    return re.sub('|'.join(re.escape(key) for key in mapping), lambda match: mapping[match[0]], text)


def runtime_sources(source):
    """The complete non-secret source allowlist, also used by standalone packaging."""
    paths = ['compose.yaml', 'compose.prod.yaml', 'compose.prod.bootstrap.yaml',
             'deploy/production.config.example', '.github/workflows/ci-cd.yml',
             '.github/workflows/monitoring-availability.yml']
    paths += ['deploy/' + name for name in ('starter-deploy-root.sh', 'renew-certificates.sh',
                                           'backup-release.sh', 'backup-storage.sh', 'check-certificate.sh')]
    paths += ['deploy/nginx/' + name for name in ('local.conf', 'production.conf.template', 'bootstrap.conf.template')]
    paths += [str(p.relative_to(source)) for folder in ('deploy/tests', 'deploy/systemd', 'deploy/monitoring/systemd',
                                                       'deploy/monitoring/web', 'deploy/monitoring/tests')
              for p in sorted((source / folder).iterdir()) if p.is_file() and not p.name.startswith('.') and p.suffix in ('.py', '.ts', '.css', '.html', '.service', '.timer')]
    paths += ['deploy/monitoring/' + name for name in (
        'alerts.py', 'auth_store.py', 'collect.py', 'common.py', 'external.py', 'install.py',
        'install-netdata.sh', 'provision-account.py', 'publish.py', 'server.py',
        'test-notification.py', 'build.py', 'settings.example.json', 'notifications.example.json', 'tsconfig.json')]
    return paths


def runtime_source(source, relative):
    if relative.startswith('.github/workflows/'):
        baseline = source / 'deploy/template/workflows' / Path(relative).name
        if baseline.is_file():
            return baseline
    return source / relative


def source_revision(source):
    # A newly initialized starter has no commits yet. File hashes in the manifest
    # still identify the exported snapshot without inventing a commit SHA.
    try:
        return run(['git', '-C', source, 'rev-parse', '--verify', 'HEAD']).decode().strip()
    except TemplateError:
        return 'uncommitted'

def export_bundle(source, output, app, domain, repository):
    validate_project(app, domain, repository)
    require(not output.exists(), 'Output exists; export a new version to a new directory.')
    archive_path = output.with_name(output.name + '.tar.gz')
    require(not archive_path.exists(), 'Archive already exists; choose a new output name.')
    cfg = {'version': 1, 'app': app, 'domain': domain, 'repository': repository,
           'source_sha': source_revision(source)}
    paths = runtime_sources(source)
    try:
        output.mkdir(parents=True)
        for relative in paths:
            path = runtime_source(source, relative)
            require(path.is_file() and not path.is_symlink(), 'Missing regular template input: ' + relative)
            target = output / relative.replace('starter-', app + '-')
            text = render_text(path.read_text(), cfg)
            if relative.startswith('.github/workflows/'):
                # Blueprints only: never activate workflows in a copied lab bundle.
                target = output / 'examples' / Path(relative).name
                text = '# Inactive blueprint: review target repo/host and enable explicitly.\n' + text
                text = text.replace('ghcr.io/${{ github.repository }}', 'ghcr.io/' + cfg['repository'])
                text = text.replace('bash -n deploy/*.sh', 'for script in deploy/*.sh; do bash -n \"$script\"; done')
                text = text.replace('          VPS_USER: ${{ vars.VPS_USER }}', "          VPS_USER: ${{ vars.VPS_USER }}\n          VPS_PORT: ${{ vars.VPS_PORT || '22' }}")
                text = text.replace('ssh "$VPS_USER@$VPS_HOST"', 'ssh -p "$VPS_PORT" "$VPS_USER@$VPS_HOST"')
                text = text.replace('rsync -az --relative', 'rsync -az --relative -e "ssh -p $VPS_PORT"')
                text = text.replace('          ssh -p "$VPS_PORT"', '          [[ "$VPS_PORT" =~ ^[0-9]{1,5}$ ]] && (( 10#$VPS_PORT >= 1 && 10#$VPS_PORT <= 65535 )) || exit 1\n          ssh -p "$VPS_PORT"', 1)
                text = text.replace('          printf \'%s\\n\' "$GHCR_TOKEN" |', '          [[ "$VPS_PORT" =~ ^[0-9]{1,5}$ ]] && (( 10#$VPS_PORT >= 1 && 10#$VPS_PORT <= 65535 )) || exit 1\n          printf \'%s\\n\' "$GHCR_TOKEN" |', 1)
                text = '\n'.join(line for line in text.split('\n') if '-f compose.dev.yaml config --quiet' not in line)
            if relative == 'compose.yaml':
                # Build contexts are deliberately excluded: bundle uses immutable app images.
                text = text.replace('    build: ./backend\n', '')
                text = text.replace('    build:\n      context: ./portal\n      args:\n        NEXT_DEPLOYMENT_ID: ${NEXT_DEPLOYMENT_ID:-local}\n', '')
                text = text.replace('    restart: unless-stopped\n', '    restart: unless-stopped\n    logging:\n      driver: local\n      options: {max-size: "10m", max-file: "3"}\n')
            if relative == 'deploy/starter-deploy-root.sh':
                text = extend_release(text, app)
            if relative == 'deploy/monitoring/install-netdata.sh':
                probe = 'curl --fail --silent --show-error --max-time 10 http://127.0.0.1:19999/api/v1/info'
                require(text.count(probe) == 1, 'Netdata readiness adapter no longer matches its source.')
                ready = ('curl --fail --silent --show-error --max-time 10 '
                         '--retry 15 --retry-all-errors --retry-delay 2 --retry-max-time 45 ')
                text = text.replace(probe, ready + 'http://127.0.0.1:19999/api/v1/info >/dev/null\n' +
                                    ready + "'http://127.0.0.1:19999/api/v1/data?chart=system.cpu&after=-60&points=2&format=json'")
            atomic(target, text, 0o755 if path.suffix == '.sh' else 0o644)
        for name in ('template.py', 'bootstrap.sh', 'init.sh', 'deploy.sh', 'ops.sh', 'host.sh', 'README.mn.md'):
            shutil.copyfile(BASE / name, output / name)
            (output / name).chmod(0o644 if name.endswith('.md') else 0o755)
        # Build the original monitoring UI into the export, never in the source tree.
        compiler = next((path for path in (source / 'backend/node_modules/typescript/bin/tsc',
                                           source / 'node_modules/typescript/bin/tsc') if path.is_file()), None)
        require(compiler is not None, 'Install the locked TypeScript toolchain before exporting.')
        run(['node', compiler, '-p', output / 'deploy/monitoring/tsconfig.json'])
        web = output / 'deploy/monitoring/build/web'
        for path in (output / 'deploy/monitoring/web').iterdir():
            if path.suffix in ('.html', '.css'):
                shutil.copyfile(path, web / path.name)
        atomic(output / 'project.json', json.dumps(cfg, indent=2) + '\n', 0o644)
        hashes = {str(p.relative_to(output)): hashlib.sha256(p.read_bytes()).hexdigest()
                  for p in sorted(output.rglob('*')) if p.is_file()}
        atomic(output / 'manifest.json', json.dumps(hashes, indent=2) + '\n', 0o644)
        # Python's explicit allowlist avoids macOS tar's AppleDouble/._ sidecars.
        fd, stage = tempfile.mkstemp(dir=output.parent)
        os.close(fd)
        try:
            with tarfile.open(stage, 'w:gz') as archive:
                for name in [*hashes, 'manifest.json']:
                    archive.add(output / name, arcname=name, recursive=False)
            os.link(stage, archive_path)  # Never overwrite an existing archive.
        finally:
            os.unlink(stage)
    except Exception:
        shutil.rmtree(output)
        raise
    return cfg


def extend_release(text, app):
    # API health covers PostgreSQL, not object storage. A resumed backend can be
    # healthy while SeaweedFS is still starting; wait before declaring recovery.
    old = '"$PUBLIC_ORIGIN/" >/dev/null; then'
    require(text.count(old) == 1, 'Release health adapter no longer matches its source.')
    text = text.replace(old, '"$PUBLIC_ORIGIN/" >/dev/null \\\n      && docker exec ' + app + '-backend-1 node --input-type=module -e ' + shlex.quote(STORAGE_PROBE) + ' >/dev/null 2>&1; then')
    text = text.replace('"$image_tag" != --backup', '"$image_tag" != --restore && "$image_tag" != --backup')
    text = text.replace('load_release\nif ', 'load_release\nif [[ "$image_tag" == --restore ]]; then\n  rollback\n  exit 0\nfi\nif ', 1)
    start = text.index('IFS= read -r ghcr_token')
    end = text.index('\nhealth\nsnapshot ', start)
    original = text[start:end]
    local = '''if [[ "${TEMPLATE_LOCAL_IMAGES:-0}" == 1 ]]; then
  docker image inspect "$image_repository-backend:$image_tag" >/dev/null
  docker image inspect "$image_repository-portal:$image_tag" >/dev/null
else
''' + original + '\nfi'
    return text[:start] + local + text[end:]


def load_bundle(bundle):
    require(bundle.is_dir(), 'Bundle directory not found.')
    hashes = json.loads((bundle / 'manifest.json').read_text())
    members = list(bundle.rglob('*'))
    require(not any(path.is_symlink() for path in members), 'Bundle may not contain symbolic links.')
    require({str(path.relative_to(bundle)) for path in members if path.is_file()} == set(hashes) | {'manifest.json'},
            'Bundle contains missing or unlisted files; use an archive without macOS metadata.')
    for name, digest in hashes.items():
        path = bundle / name
        require(not Path(name).is_absolute() and '..' not in Path(name).parts and not path.is_symlink(),
                'Unsafe bundle member.')
        require(path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == digest,
                'Bundle integrity check failed: ' + name)
    cfg = json.loads((bundle / 'project.json').read_text())
    validate_project(cfg['app'], cfg['domain'], cfg['repository'])
    return cfg


def host_guard():
    require(sys.platform == 'linux' and os.geteuid() == 0, 'Run host actions through sudo inside Ubuntu.')
    # Existing production is explicitly out of scope for these first lab scripts.
    require(not Path('/etc/starter/production.config').exists(),
            'Existing Starter production host: use an isolated VM; host provisioning is refused.')
    os_release = Path('/etc/os-release').read_text()
    require('ID=ubuntu\n' in os_release and any('VERSION_ID="' + v + '"' in os_release for v in ('22.04', '24.04')),
            'Supported hosts: Ubuntu 22.04 and 24.04.')


@contextlib.contextmanager
def lock(app):
    with Path('/var/lock/' + app + '-deploy.lock').open('a') as stream:
        fcntl.flock(stream, fcntl.LOCK_EX)
        yield


def config_values(cfg, access):
    app, domain = cfg['app'], cfg['domain']
    prefix = app.upper()
    values = {prefix + '_DB_PASSWORD': secrets.token_hex(32), prefix + '_SESSION_SECRET': secrets.token_hex(48),
              prefix + '_S3_USER': secrets.token_hex(16), prefix + '_S3_PASSWORD': secrets.token_hex(32),
              'PRIMARY_DOMAIN': 'www.' + domain, 'APEX_DOMAIN': domain,
              'PUBLIC_ORIGIN': 'https://www.' + domain, 'APEX_ORIGIN': 'https://' + domain,
              'HTTP_BIND_PORT': '80', 'COOKIE_SECURE': 'true',
              'SMTP_HOST': 'mailpit', 'SMTP_PORT': '1025', 'SMTP_SECURE': 'false',
              'SMTP_USER': '', 'SMTP_PASSWORD': '', 'MAIL_FROM': app + ' <noreply@' + domain + '>',
              'TLS_EMAIL': access.get('TLS_EMAIL') or 'admin@' + domain}
    for number in (1, 2):
        values['SEED_ADMIN_' + str(number) + '_EMAIL'] = access.get('SEED_ADMIN_' + str(number) + '_EMAIL') or 'admin' + str(number) + '@' + domain
        values['SEED_ADMIN_' + str(number) + '_PASSWORD'] = secrets.token_hex(24)
    if access.get('SMTP_PASSWORD'):
        require(bool(access.get('MAIL_FROM')), 'Resend requires MAIL_FROM with a verified sending domain.')
        values.update(SMTP_HOST='smtp.resend.com', SMTP_PORT='465', SMTP_SECURE='true', SMTP_USER='resend',
                      SMTP_PASSWORD=access['SMTP_PASSWORD'], MAIL_FROM=access['MAIL_FROM'])
    return values


def ensure_config(path, cfg, access):
    if path.exists():
        require(path.is_file() and not path.is_symlink() and path.stat().st_mode & 0o077 == 0,
                'Existing production.config must be a private regular file.')
        # Existing credentials always win; reruns do not rotate passwords or SMTP.
        return
    atomic(path, dotenv(config_values(cfg, access)))


def compose(app, *args, bootstrap=False, env=None):
    root = Path('/srv') / app / 'app'
    return run(['docker', 'compose', '--project-name', app, '--env-file', '/etc/' + app + '/production.config',
                '-f', root / 'compose.yaml', '-f', root / ('compose.prod.bootstrap.yaml' if bootstrap else 'compose.prod.yaml'),
                *args], env=env)


def health(cfg):
    host = 'www.' + cfg['domain']
    for attempt in range(30):
        try:
            for path in ('/', '/api/v1/health'):
                run(['curl', '--fail', '--silent', '--noproxy', '*', '--connect-timeout', '3', '--max-time', '8',
                     '--resolve', host + ':443:127.0.0.1', 'https://' + host + path])
            run(['docker', 'exec', cfg['app'] + '-backend-1', 'node', '--input-type=module', '-e', STORAGE_PROBE], timeout=10)
            return
        except (TemplateError, subprocess.TimeoutExpired):
            if attempt == 29:
                raise
            time.sleep(2)


def install_runtime(bundle, cfg):
    app = cfg['app']
    target = Path('/srv') / app / 'app'
    for name in ('compose.yaml', 'compose.prod.yaml', 'compose.prod.bootstrap.yaml'):
        atomic(target / name, (bundle / name).read_text(), 0o644)
    shutil.copytree(bundle / 'deploy', target / 'deploy', dirs_exist_ok=True)
    helper = target / 'deploy' / (app + '-deploy-root.sh')
    atomic('/usr/local/sbin/' + app + '-deploy', helper.read_text(), 0o700)
    for path in ('/etc/' + app + '/tls', '/etc/' + app + '/monitoring/nginx',
                 '/etc/' + app + '/monitoring/letsencrypt', '/var/lib/' + app, '/var/backups/' + app):
        Path(path).mkdir(parents=True, mode=0o700, exist_ok=True)
    Path('/run/' + app + '-monitoring').mkdir(mode=0o755, exist_ok=True)
    return target


def lab_tls(cfg):
    app, domain = cfg['app'], cfg['domain']
    directory = Path('/etc') / app / 'tls'
    cert, key = directory / 'fullchain.pem', directory / 'privkey.pem'
    require(cert.exists() == key.exists(), 'Incomplete TLS state; inspect before retrying.')
    if not cert.exists():
        with tempfile.TemporaryDirectory(dir=directory) as stage:
            run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365',
                 '-subj', '/CN=' + domain, '-addext', 'subjectAltName=DNS:' + domain + ',DNS:www.' + domain + ',DNS:monitoring.' + domain,
                 '-keyout', Path(stage) / 'key', '-out', Path(stage) / 'cert'])
            atomic(key, (Path(stage) / 'key').read_text())
            atomic(cert, (Path(stage) / 'cert').read_text(), 0o644)
    shutil.copyfile(cert, '/usr/local/share/ca-certificates/' + app + '-lab.crt')
    run(['update-ca-certificates'])
    marker = '# deploy-template:' + app
    hosts = Path('/etc/hosts').read_text()
    if marker not in hosts:
        with Path('/etc/hosts').open('a') as stream:
            stream.write('\n127.0.0.1 ' + domain + ' www.' + domain + ' monitoring.' + domain + ' ' + marker + '\n')


def public_tls(cfg, access, env):
    """First issuance through the existing HTTP-01 bootstrap Compose overlay."""
    require(bool(access.get('TLS_EMAIL')), 'Public ACME needs TLS_EMAIL in the protected access file.')
    app = cfg['app']
    directory = Path('/etc') / app / 'tls'
    cert, key = directory / 'fullchain.pem', directory / 'privkey.pem'
    require(cert.exists() == key.exists(), 'Incomplete TLS state; inspect before retrying.')
    if cert.exists():
        run(['openssl', 'x509', '-in', cert, '-noout', '-checkend', '86400'])
        return
    compose(app, 'up', '-d', '--force-recreate', 'nginx', bootstrap=True, env=env)
    compose(app, 'run', '--rm', '--no-deps', '-T', 'certbot', 'certonly', '--non-interactive',
            '--webroot', '--webroot-path', '/var/www/certbot', '--cert-name', 'www.' + cfg['domain'],
            '--email', access['TLS_EMAIL'], '--agree-tos', '--keep-until-expiring',
            '-d', 'www.' + cfg['domain'], '-d', cfg['domain'], bootstrap=True, env=env)
    with tempfile.TemporaryDirectory(dir=directory) as stage:
        compose(app, 'run', '--rm', '--no-deps', '-T', '--entrypoint', 'sh', '--volume', stage + ':/export',
                'certbot', '-eu', '-c',
                'cp "/etc/letsencrypt/live/$1/fullchain.pem" /export/fullchain.pem; '
                'cp "/etc/letsencrypt/live/$1/privkey.pem" /export/privkey.pem',
                'sh', 'www.' + cfg['domain'], bootstrap=True, env=env)
        run(['openssl', 'x509', '-in', Path(stage) / 'fullchain.pem', '-noout', '-checkend', '86400'])
        for hostname in (cfg['domain'], 'www.' + cfg['domain']):
            run(['openssl', 'verify', '-CAfile', '/etc/ssl/certs/ca-certificates.crt',
                 '-untrusted', Path(stage) / 'fullchain.pem', '-verify_hostname', hostname,
                 Path(stage) / 'fullchain.pem'])
        certificate_key = run(['openssl', 'x509', '-in', Path(stage) / 'fullchain.pem', '-pubkey', '-noout'])
        private_key = run(['openssl', 'pkey', '-in', Path(stage) / 'privkey.pem', '-pubout'])
        require(certificate_key == private_key, 'Issued certificate/key mismatch.')
        atomic(key, (Path(stage) / 'privkey.pem').read_text())
        atomic(cert, (Path(stage) / 'fullchain.pem').read_text(), 0o644)


def initialize(bundle, cfg, access_path, sha, source, public=False):
    require(public != cfg['domain'].endswith('.test'),
            'Use .test for lab init; pass --public explicitly for a public DNS/ACME deployment.')
    require(bool(re.fullmatch('[a-f0-9]{40}', sha)), 'Use a full lowercase commit SHA.')
    app = cfg['app']
    state = Path('/var/lib') / app
    identity = Path('/etc') / app / 'project.json'
    if identity.exists():
        existing = json.loads(identity.read_text())
        require(all(existing.get(key) == cfg[key] for key in ('version', 'app', 'domain', 'repository')),
                'Existing app identity differs; use a new app name.')
    if (state / 'initialized').exists():
        require((state / 'deployed-sha').read_text().strip() == sha, 'Already initialized; use deploy.sh for a different release.')
        health(cfg)
        print('Already initialized and healthy; existing credentials and data preserved.')
        return
    access = read_access(access_path)
    if public:
        require(bool(access.get('TLS_EMAIL')), 'Public ACME needs TLS_EMAIL in the protected access file.')
    # Validate all external inputs before changing the host.
    config_values(cfg, access)
    images = {name.upper() + '_IMAGE': 'ghcr.io/' + cfg['repository'] + '-' + name + ':' + sha
              for name in ('backend', 'portal')}
    if source:
        for name in ('backend', 'portal'):
            run(['docker', 'build', '--build-arg', 'NEXT_DEPLOYMENT_ID=' + sha, '-t', images[name.upper() + '_IMAGE'], Path(source) / name])
    else:
        for image in images.values():
            run(['docker', 'image', 'inspect', image])
    with lock(app):
        root = install_runtime(bundle, cfg)
        atomic(identity, json.dumps(cfg))
        ensure_config(Path('/etc') / app / 'production.config', cfg, access)
        if not public:
            lab_tls(cfg)
        env = dict(os.environ, **images, NEXT_DEPLOYMENT_ID=sha)
        compose(app, 'config', '--quiet', env=env)
        compose(app, 'up', '-d', '--wait', '--wait-timeout', '180', 'postgres', 's3', 'mailpit', env=env)
        compose(app, 'run', '--rm', '--no-deps', 'backend', 'pnpm', 'db:deploy', env=env)
        if not (state / 'seeded').exists():
            compose(app, 'run', '--rm', '--no-deps', 'backend', 'pnpm', 'db:seed', env=env)
            atomic(state / 'seeded', sha + '\n')
        compose(app, 'up', '-d', '--wait', '--wait-timeout', '180', 'backend', 'portal', env=env)
        if public:
            public_tls(cfg, access, env)
        compose(app, 'run', '--rm', '--no-deps', 'nginx', 'nginx', '-t', env=env)
        compose(app, 'up', '-d', '--force-recreate', 'nginx', env=env)
        health(cfg)
        atomic(state / 'release.config', dotenv(dict(images, NEXT_DEPLOYMENT_ID=sha)))
        atomic(state / 'deployed-sha', sha + '\n')
    run(['/usr/local/sbin/' + app + '-deploy', '--backup'])
    # Lab uses local certificates: check expiry without contacting public ACME.
    for path in (root / 'deploy/systemd').iterdir():
        text = path.read_text()
        if not public and path.name.endswith('certificates.service'):
            text = text.replace('renew-certificates.sh', 'check-certificate.sh')
        atomic(Path('/etc/systemd/system') / path.name, text, 0o644)
    run(['systemctl', 'daemon-reload'])
    run(['systemctl', 'enable', '--now', app + '-backup.timer', app + '-certificates.timer'])
    atomic(state / 'initialized', sha + '\n')
    print('Initialized application; credentials are in /etc/' + app + '/production.config (0600).')


def require_installed_identity(cfg):
    identity = Path('/etc') / cfg['app'] / 'project.json'
    require(identity.is_file(), 'Complete initialization before host operations.')
    installed = json.loads(identity.read_text())
    require(all(installed.get(key) == cfg[key] for key in ('version', 'app', 'domain', 'repository')),
            'Bundle identity differs from the installed application.')


def deploy(bundle, cfg, sha, local):
    require(bool(re.fullmatch('[a-f0-9]{40}', sha)), 'Use a full lowercase commit SHA.')
    app = cfg['app']
    require_installed_identity(cfg)
    require((Path('/var/lib') / app / 'initialized').exists(), 'Complete initialization before releasing.')
    if (Path('/var/lib') / app / 'deployed-sha').read_text().strip() == sha:
        health(cfg)
        print('Requested SHA is already deployed and healthy.')
        return
    destination = Path('/srv') / app / 'releases' / sha
    with lock(app + '-stage'):
        if destination.exists():
            for path in destination.rglob('*'):
                require(not path.is_symlink(), 'Unsafe staged release.')
                if path.is_file():
                    source = bundle / path.relative_to(destination)
                    require(source.is_file() and source.read_bytes() == path.read_bytes(),
                            'Staged release differs; do not reuse a SHA for different runtime files.')
        else:
            destination.mkdir(parents=True)
        for name in ('compose.yaml', 'compose.prod.yaml'):
            shutil.copyfile(bundle / name, destination / name)
        shutil.copytree(bundle / 'deploy', destination / 'deploy', dirs_exist_ok=True)
        env = dict(os.environ, TEMPLATE_LOCAL_IMAGES='1' if local else '0')
        if local:
            run(['/usr/local/sbin/' + app + '-deploy', sha], env=env)
        else:
            # Existing authenticated Docker credentials are not copied into the bundle.
            token = sys.stdin.buffer.readline(16384)
            require(bool(token.strip()), 'Supply a registry token through stdin for private GHCR images.')
            run(['/usr/local/sbin/' + app + '-deploy', sha], env=env, input=token)
    print('Release health and paired checkpoint verified.')


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    boot = commands.add_parser('bootstrap')
    boot.add_argument('--source', type=Path, default=BASE.parents[1])
    boot.add_argument('--output', type=Path)
    boot.add_argument('--app', default='labdemo')
    boot.add_argument('--domain')
    boot.add_argument('--repository', default='local/labdemo')
    boot.add_argument('--host', action='store_true')
    boot.add_argument('--ssh-port', type=int, default=22)
    for name in ('init', 'deploy', 'ops'):
        cmd = commands.add_parser(name)
        cmd.add_argument('--bundle', type=Path, default=BASE)
        if name in ('init', 'deploy'):
            cmd.add_argument('--sha', required=True)
        if name == 'init':
            cmd.add_argument('--access', type=Path)
            cmd.add_argument('--source', type=Path)
            cmd.add_argument('--public', action='store_true')
        if name == 'deploy':
            cmd.add_argument('--local-images', action='store_true')
        if name == 'ops':
            cmd.add_argument('action', choices=('check', 'backup', 'restore', 'install', 'collect', 'test-notification'))
            cmd.add_argument('--access', type=Path)
            cmd.add_argument('--confirm-restore', action='store_true')
            cmd.add_argument('--send-test', action='store_true')
    args = parser.parse_args()
    if args.command == 'bootstrap':
        if args.host:
            host_guard()
            require(1 <= args.ssh_port <= 65535, 'SSH port must be between 1 and 65535.')
            run(['bash', BASE / 'host.sh', str(args.ssh_port)])
            print('Ubuntu host dependencies ready.')
        else:
            require(args.output is not None, 'Pass --output for a portable bundle, or --host inside Ubuntu.')
            export_bundle(args.source.resolve(), args.output.resolve(), args.app,
                          args.domain or args.app + '.test', args.repository)
            print('Portable bundle and .tar.gz exported to ' + str(args.output) + '; no credentials included.')
        return
    cfg = load_bundle(args.bundle)
    if args.command == 'ops' and args.action == 'check':
        print('Bundle integrity and project namespace verified; no host changes.')
        return
    host_guard()
    if args.command == 'init':
        initialize(args.bundle, cfg, args.access, args.sha, args.source, args.public)
    elif args.command == 'deploy':
        deploy(args.bundle, cfg, args.sha, args.local_images)
    else:
        operations(args, cfg)


def operations(args, cfg):
    require_installed_identity(cfg)
    app = cfg['app']
    library = Path('/usr/local/lib') / (app + '-monitoring')
    if args.action in ('backup', 'restore'):
        require(args.action != 'restore' or args.confirm_restore, 'Restore replaces lab data; pass --confirm-restore explicitly.')
        run(['/usr/local/sbin/' + app + '-deploy', '--' + args.action])
    elif args.action == 'install':
        install_monitoring(args.bundle, cfg, read_access(args.access))
    elif args.action == 'collect':
        run(['systemctl', 'start', app + '-monitoring-collect.service'])
    elif args.action == 'test-notification':
        require(args.send_test, 'Pass --send-test to deliver labelled Slack test messages.')
        run(['python3', '-B', library / 'test-notification.py', '--send-test'])
    print('Operations command completed: ' + args.action)


def install_monitoring(bundle, cfg, access):
    app, domain = cfg['app'], cfg['domain']
    lab = domain.endswith('.test')
    require(lab or bool(access.get('TLS_EMAIL')), 'Public monitoring ACME requires TLS_EMAIL in the access file.')
    require((Path('/var/lib') / app / 'initialized').exists(), 'Initialize the lab application before monitoring.')
    source = bundle / 'deploy/monitoring'
    # Preserve the original dashboard/auth/collector; only namespace was rendered.
    run(['bash', source / 'install-netdata.sh'])
    run(['python3', '-B', source / 'install.py'])
    library = Path('/usr/local/lib') / (app + '-monitoring')
    config = Path('/etc') / (app + '-monitoring')
    notifications = {name: access.get('STARTER_SLACK_' + name.upper(), '') for name in ('primary', 'secondary')}
    # Generate the separate dashboard account without passwords in argv or logs.
    sys.path.insert(0, str(library))
    from auth_store import initialize_accounts, password_digest
    import pwd
    account = config / 'accounts.sqlite3'
    if not account.exists():
        password, salt = secrets.token_hex(24), secrets.token_bytes(32)
        username = access.get('TLS_EMAIL') or 'admin@' + domain
        initialize_accounts(account, username, salt, password_digest(password, salt))
        user = pwd.getpwnam(app + '-monitoring')
        account.chmod(0o640)
        os.chown(account, 0, user.pw_gid)
        atomic(Path('/etc') / app / 'monitoring-login.json', json.dumps({'email': username, 'password': password}))
    run(['systemctl', 'enable', '--now', app + '-monitoring-ui.service'])
    if not lab:
        run(['python3', '-B', library / 'publish.py', '--publish', '--email', access['TLS_EMAIL']])
        if any(notifications.values()):
            atomic(config / 'notifications.json', json.dumps(notifications))
        run(['systemctl', 'start', app + '-monitoring-collect.service'])
        return
    spec = importlib.util.spec_from_file_location('template_publish', library / 'publish.py')
    publish = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(publish)
    host = 'monitoring.' + domain
    nginx = publish.nginx_config(host, True).replace('/etc/nginx/monitoring-tls/live/' + host, '/etc/nginx/tls')
    with lock(app):
        destination = Path('/etc') / app / 'monitoring/nginx/dashboard.conf'
        previous = destination.read_text() if destination.exists() else None
        try:
            atomic(destination, nginx, 0o644)
            run(['docker', 'exec', app + '-nginx-1', 'nginx', '-t'])
            run(['docker', 'exec', app + '-nginx-1', 'nginx', '-s', 'reload'])
            publish.verify_https('https://' + host, host)
        except Exception:
            if previous is None:
                destination.unlink(missing_ok=True)
            else:
                atomic(destination, previous, 0o644)
            run(['docker', 'exec', app + '-nginx-1', 'nginx', '-s', 'reload'])
            raise
    unit = Path('/etc/systemd/system') / (app + '-monitoring-tls.service')
    atomic(unit, '[Service]\nType=oneshot\nExecStart=/bin/bash /srv/' + app + '/app/deploy/check-certificate.sh\n', 0o644)
    run(['systemctl', 'daemon-reload'])
    run(['systemctl', 'enable', '--now', app + '-monitoring-tls.timer'])
    if any(notifications.values()):
        atomic(config / 'notifications.json', json.dumps(notifications))
    run(['systemctl', 'start', app + '-monitoring-collect.service'])


if __name__ == '__main__':
    try:
        main()
    except TemplateError as error:
        raise SystemExit(str(error)) from None
    except Exception as error:
        # Do not stringify arbitrary exceptions: they can contain credential URLs.
        raise SystemExit('Template failed: ' + type(error).__name__ + '. Inspect the current stage locally.') from None
