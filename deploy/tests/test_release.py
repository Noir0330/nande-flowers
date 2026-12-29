"""Deployment fault tests with an isolated filesystem and fake Docker/HTTP endpoints."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[1] / 'starter-deploy-root.sh'
SHA = 'a' * 40

MOCK = r'''#!/usr/bin/env python3
import json, os, pathlib, shutil, signal, sys
command=pathlib.Path(sys.argv[0]).name
args=sys.argv[1:]
root=pathlib.Path(os.environ['FIXTURE'])
with (root/'calls').open('a') as f: f.write(json.dumps([command]+args)+'\n')
failure=os.environ.get('FAILURE','')
failed=root/'failed'
def fail_once(stage):
    if failure==stage and not failed.exists():
        failed.touch()
        sys.exit(1)
if command=='docker':
    if 'login' in args:
        pathlib.Path(os.environ['DOCKER_CONFIG'],'config.json').write_text('private')
    if args[:1]==['pull']: fail_once('pull')
    if args[:1]==['inspect']: print('sha256:'+'1'*64)
    if 'ps' in args: print('container-id')
    if 'pg_dump' in args:
        count=root/'dumps'
        n=int(count.read_text())+1 if count.exists() else 1
        count.write_text(str(n))
        fail_once('dump' if n==1 else 'post-backup')
        print('fixture-database-'+str(n))
    if 'config' in args: fail_once('config')
    if 'db:deploy' in args:
        fail_once('migration')
        if failure=='signal' and not failed.exists():
            failed.touch()
            os.kill(os.getppid(),signal.SIGTERM)
    if 'up' in args and 'portal' in args: fail_once('startup')
    if args[:1]==['run'] and 'tar' in args:
        fail_once('storage')
        for arg in args:
            if arg.startswith('type=bind,source='):
                directory=arg.split('source=',1)[1].split(',')[0]
                pathlib.Path(directory,'storage.tar.gz').write_text('fixture-storage')
elif command=='install':
    if '-d' in args:
        for item in args[args.index('-m')+2:]: pathlib.Path(item).mkdir(parents=True,exist_ok=True)
    else: shutil.copyfile(args[-2],args[-1])
elif command=='readlink': print(pathlib.Path(args[-1]).resolve())
elif command=='mv': os.replace(args[-2],args[-1])
elif command=='rsync': shutil.copytree(args[-2],args[-1],dirs_exist_ok=True)
elif command=='sleep': pass
elif command=='curl':
    # Only fail candidate health after it has reached migration; rollback then recovers.
    if failure=='health' and (root/'candidate').exists() and not failed.exists():
        count=root/'health-failures'
        n=int(count.read_text())+1 if count.exists() else 1
        count.write_text(str(n))
        if n==30: failed.touch()
        sys.exit(1)
if command=='docker' and 'db:deploy' in args: (root/'candidate').touch()
'''


class ReleaseTests(unittest.TestCase):
    def execute(self, failure='', argument=SHA, repeats=1):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory).resolve()
            for name in ('app/deploy','etc','lock','run','bin','incoming/'+SHA+'/deploy/nginx'):
                (root/name).mkdir(parents=True,exist_ok=True)
            (root/'etc/production.config').write_text('PRIMARY_DOMAIN=example.test\nPUBLIC_ORIGIN=https://example.test\n')
            for path in ('app/compose.yaml','app/compose.prod.yaml','incoming/'+SHA+'/compose.yaml','incoming/'+SHA+'/compose.prod.yaml','incoming/'+SHA+'/deploy/nginx/production.conf.template'):
                (root/path).write_text('fixture-runtime')
            source=SOURCE.read_text().replace('"$EUID"','"0"')
            for old,new in (('/srv/starter/app','app'),('/etc/starter','etc'),('/var/lock','lock'),('/var/lib/starter','state'),('/var/backups/starter','backups'),('/run/starter-docker','run/starter-docker'),('/srv/starter/releases','incoming')):
                source=source.replace(old,str(root/new))
            (root/'release.sh').write_text(source)
            for command in ('docker','install','readlink','mv','rsync','curl','sleep','flock','sha256sum'):
                p=root/'bin'/command
                p.write_text(MOCK)
                p.chmod(0o755)
            env=dict(os.environ,PATH=str(root/'bin')+':'+os.environ['PATH'],FIXTURE=str(root),FAILURE=failure)
            result=None
            for _ in range(repeats):
                result=subprocess.run(['bash',str(root/'release.sh'),argument],input='test-token\n',text=True,capture_output=True,env=env)
            calls=[json.loads(x) for x in (root/'calls').read_text().splitlines()] if (root/'calls').exists() else []
            state=(root/'state/deployed-sha').read_text().strip() if (root/'state/deployed-sha').exists() else None
            checkpoint=root/'backups/last-success'
            saved=(checkpoint/'release-sha').read_text().strip() if checkpoint.exists() else None
            generations=list((root/'backups').glob('.snapshot-*'))
            self.assertEqual(list((root/'run').iterdir()),[], 'registry token left behind')
            self.assertLessEqual(len(generations),1,'more than one retained backup')
            if checkpoint.exists():
                self.assertTrue((checkpoint/'database.dump').is_file())
                self.assertTrue((checkpoint/'storage.tar.gz').is_file())
                self.assertTrue((checkpoint/'runtime.tar.gz').is_file())
                self.assertIn('starter-checkpoint-backend:',(checkpoint/'release.config').read_text())
            return result,calls,state,saved

    def test_invalid_sha_has_no_side_effects(self):
        r,calls,_,saved=self.execute(argument='invalid')
        self.assertNotEqual(r.returncode,0)
        self.assertEqual(calls,[])
        self.assertIsNone(saved)

    def test_pull_failure_preserves_running_application(self):
        r,calls,_,saved=self.execute('pull')
        self.assertNotEqual(r.returncode,0)
        self.assertFalse(any('stop' in c for c in calls))
        self.assertIsNone(saved)

    def test_predeployment_backup_failure_resumes_without_migration(self):
        for failure in ('dump','storage'):
            with self.subTest(failure=failure):
                r,calls,_,_=self.execute(failure)
                self.assertNotEqual(r.returncode,0)
                self.assertFalse(any('db:deploy' in c for c in calls))
                self.assertTrue(any(c[-3:]==['start','s3','backend'] for c in calls))

    def test_candidate_failures_restore_database_storage_and_runtime(self):
        for failure in ('config','migration','startup','health','post-backup','signal'):
            with self.subTest(failure=failure):
                r,calls,state,saved=self.execute(failure)
                self.assertNotEqual(r.returncode,0)
                self.assertIn('Rollback verified',r.stdout,r.stderr)
                self.assertTrue(any('pg_restore' in c and '--exit-on-error' in c for c in calls))
                self.assertTrue(any('sh' in c and any('tar -xzf /backup/storage.tar.gz' in s for s in c) for c in calls))
                self.assertEqual(state,'bootstrap')
                self.assertEqual(saved,'bootstrap')

    def test_success_replaces_previous_checkpoint(self):
        r,calls,state,saved=self.execute()
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertEqual(state,SHA)
        self.assertEqual(saved,SHA)
        freeze=next(i for i,c in enumerate(calls) if c[-3:]==['stop','backend','s3'])
        dump=next(i for i,c in enumerate(calls) if 'pg_dump' in c)
        migration=next(i for i,c in enumerate(calls) if 'db:deploy' in c)
        self.assertLess(freeze,dump)
        self.assertLess(dump,migration)

    def test_daily_backup_replaces_instead_of_accumulating(self):
        r,calls,_,saved=self.execute(argument='--backup',repeats=2)
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertEqual(saved,'bootstrap')
        self.assertFalse(any('db:deploy' in c for c in calls))


if __name__=='__main__':
    unittest.main()
