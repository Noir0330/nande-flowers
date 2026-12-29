#!/usr/bin/env python3
"""Destructive recovery rehearsal for an isolated generated .test lab only."""
import argparse
import http.cookiejar
import importlib.util
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import time
import urllib.request


def cleanup_rehearsal_releases(template, cfg, original_sha):
    template.host_guard()
    template.require_installed_identity(cfg)
    app = cfg['app']
    template.require(cfg['domain'].endswith('.test'), 'Only a dedicated .test lab may be cleaned.')
    template.require(original_sha not in ('b' * 40, 'c' * 40), 'Return to a real release before cleanup.')
    template.require((Path('/var/lib') / app / 'deployed-sha').read_text().strip() == original_sha,
                     'The original release must be deployed before cleanup.')
    template.health(cfg)
    repository = 'ghcr.io/' + cfg['repository']
    images = set(template.run(['docker', 'image', 'ls', '--format', '{{.Repository}}:{{.Tag}}']).decode().splitlines())
    # Only the two explicitly owned rehearsal releases are removed, after the real
    # release and its checkpoint are healthy. Preserve evidence on a failed run.
    for candidate in ('b' * 40, 'c' * 40):
        for service in ('backend', 'portal'):
            image = repository + '-' + service + ':' + candidate
            if image in images:
                template.run(['docker', 'image', 'rm', image])
        staged = Path('/srv') / app / 'releases' / candidate
        template.require(not staged.is_symlink(), 'Refusing unsafe rehearsal cleanup.')
        if staged.is_dir():
            shutil.rmtree(staged)


def return_to_original_release(template, cfg, bundle, sha):
    template.host_guard()
    template.require_installed_identity(cfg)
    template.require(cfg['domain'].endswith('.test') and sha not in ('b' * 40, 'c' * 40),
                     'Return only to a real release in an isolated lab.')
    original = Path('/srv') / cfg['app'] / 'releases' / sha
    if original.exists():
        template.require(original.is_dir() and not original.is_symlink()
                         and not any(p.is_symlink() for p in original.rglob('*')),
                         'Unsafe original staged runtime.')
        # A new template bundle can differ from this earlier release. Keep its
        # immutable runtime and use the same registered release/recovery helper.
        template.run(['/usr/local/sbin/' + cfg['app'] + '-deploy', sha],
                     env=dict(os.environ, TEMPLATE_LOCAL_IMAGES='1'))
    else:
        # Fresh init has no staged release yet; it used this same lab bundle.
        template.run(['bash', bundle / 'deploy.sh', '--sha', sha, '--local-images'])
    template.require((Path('/var/lib') / cfg['app'] / 'deployed-sha').read_text().strip() == sha,
                     'Returning to the real app release failed.')
    template.health(cfg)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', type=Path, required=True)
    args = parser.parse_args()
    spec = importlib.util.spec_from_file_location('template', args.bundle / 'template.py')
    template = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(template)
    template.host_guard()
    cfg = template.load_bundle(args.bundle)
    app = cfg['app']
    template.require(cfg['domain'].endswith('.test'), 'Only a dedicated .test lab may be rehearsed.')
    state = Path('/var/lib') / app
    template.require((state / 'initialized').exists(), 'Complete init first.')
    sha = (state / 'deployed-sha').read_text().strip()
    template.require(sha not in ('b' * 40, 'c' * 40), 'Begin from a real app release, not a test fixture.')
    # An interrupted earlier run can leave fixture stages from a different bundle.
    # The deployer's immutable-SHA guard correctly refuses them; remove only our
    # owned fixtures while a real, healthy release is still deployed.
    cleanup_rehearsal_releases(template, cfg, sha)
    values = dict(word.split('=', 1) for word in shlex.split((Path('/etc') / app / 'production.config').read_text()))
    origin = values['PUBLIC_ORIGIN']
    template.health(cfg)
    print('PASS: homepage/API over verified local HTTPS', flush=True)

    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def request(path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(origin + path, data=data,
                                     headers={'Content-Type': 'application/json', 'Origin': origin})
        with opener.open(req, timeout=15) as response:
            raw = response.read()
            return json.loads(raw) if raw else None

    pair = request('/api/v1/auth/login', {'email': values['SEED_ADMIN_1_EMAIL'], 'password': values['SEED_ADMIN_1_PASSWORD']})
    request('/api/v1/auth/me')
    request('/api/v1/auth/refresh', {'refreshToken': pair['refreshToken']})
    request('/api/v1/auth/logout', {})
    print('PASS: generated admin login, profile, token refresh and logout', flush=True)
    # A stopped rehearsal can leave only this explicitly owned fixture table.
    template.run(['docker', 'exec', app + '-postgres-1', 'psql', '-U', app, '-d', app,
                  '-v', 'ON_ERROR_STOP=1', '-c', 'DROP TABLE IF EXISTS deployment_template_probe'])
    template.run(['docker', 'exec', app + '-backend-1', 'pnpm', 'exec', 'prisma', 'migrate', 'diff',
                  '--from-config-datasource', '--to-schema', 'prisma/schema.prisma', '--exit-code'])
    print('PASS: Prisma migration drift check', flush=True)

    def sql(statement):
        return template.run(['docker', 'exec', app + '-postgres-1', 'psql', '-U', app, '-d', app,
                             '-v', 'ON_ERROR_STOP=1', '-At', '-c', statement]).decode().strip()

    def storage(action, value=''):
        script = '''import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3';
const e=process.env;
const client=new S3Client({endpoint:e.S3_ENDPOINT,region:e.S3_REGION,forcePathStyle:true,
 credentials:{accessKeyId:e.S3_ACCESS_KEY_ID,secretAccessKey:e.S3_SECRET_ACCESS_KEY}});
const input={Bucket:e.S3_BUCKET,Key:'deployment-template-rehearsal'};
const action=process.argv[1];
if(action==='put') await client.send(new PutObjectCommand({...input,Body:process.argv[2]}));
if(action==='get') process.stdout.write(await (await client.send(new GetObjectCommand(input))).Body.transformToString());
if(action==='delete') await client.send(new DeleteObjectCommand(input));
'''
        return template.run(['docker', 'exec', app + '-backend-1', 'node', '--input-type=module', '-e', script, action, value]).decode()

    def ops(action, *extra):
        template.run(['bash', args.bundle / 'ops.sh', action, *extra])

    def release(candidate):
        return subprocess.run(['bash', str(args.bundle / 'deploy.sh'), '--sha', candidate, '--local-images'], capture_output=True)

    sql('CREATE TABLE IF NOT EXISTS deployment_template_probe (id integer primary key, value text not null)')
    sql("INSERT INTO deployment_template_probe VALUES (1,'baseline') ON CONFLICT (id) DO UPDATE SET value='baseline'")
    storage('put', 'baseline')
    print('CHECK: paired backup', flush=True)
    ops('backup')
    sql("UPDATE deployment_template_probe SET value='changed'")
    print('CHECK: S3 write after backup resume', flush=True)
    storage('put', 'changed')
    print('CHECK: paired restore', flush=True)
    ops('restore', '--confirm-restore')
    template.require(sql('SELECT value FROM deployment_template_probe WHERE id=1') == 'baseline', 'Database recovery failed.')
    template.require(storage('get') == 'baseline', 'S3 object recovery failed.')
    print('PASS: paired backup/restore recovered database row and real S3 object', flush=True)

    repository = 'ghcr.io/' + cfg['repository']
    failed = 'b' * 40
    dockerfile = 'FROM ' + repository + '-backend:' + sha + '\nENTRYPOINT ["/bin/sh", "-c", "exit 42"]\n'
    template.run(['docker', 'build', '-t', repository + '-backend:' + failed, '-'], input=dockerfile.encode())
    template.run(['docker', 'tag', repository + '-portal:' + sha, repository + '-portal:' + failed])
    started = str(time.time() - 1)
    result = release(failed)
    template.require(result.returncode != 0, 'Broken migration image unexpectedly deployed.')
    events = template.run(['docker', 'events', '--since', started, '--until', str(time.time()),
                           '--filter', 'type=container', '--filter', 'event=die',
                           '--filter', 'image=' + repository + '-backend:' + failed,
                           '--format', '{{json .Actor.Attributes}}']).decode().splitlines()
    template.require(any(json.loads(event).get('exitCode') == '42' for event in events),
                     'Failure did not reach the deliberately broken migration container.')
    template.health(cfg)
    template.require((state / 'deployed-sha').read_text().strip() == sha, 'Failed release changed the recorded SHA.')
    template.require(sql('SELECT value FROM deployment_template_probe WHERE id=1') == 'baseline' and storage('get') == 'baseline',
                     'Failed release did not recover both data stores.')
    print('PASS: failed candidate returned failure and recovered the healthy release/data', flush=True)

    success = 'c' * 40
    for service in ('backend', 'portal'):
        template.run(['docker', 'tag', repository + '-' + service + ':' + sha, repository + '-' + service + ':' + success])
    template.require(release(success).returncode == 0, 'Second release failed.')
    template.require((state / 'deployed-sha').read_text().strip() == success, 'Second release SHA was not recorded.')
    return_to_original_release(template, cfg, args.bundle, sha)
    sql('DROP TABLE deployment_template_probe')
    storage('delete')
    ops('backup')
    cleanup_rehearsal_releases(template, cfg, sha)
    print('PASS: second release and return to original SHA; rehearsal data, tags and staging removed', flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        detail = str(error) if type(error).__name__ == 'TemplateError' else type(error).__name__
        raise SystemExit('Lab acceptance failed: ' + detail) from None
