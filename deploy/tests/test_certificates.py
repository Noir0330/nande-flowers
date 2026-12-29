"""TLS renewal tests use a private test CA and mock only Docker/the live network."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[1] / 'renew-certificates.sh'
MOCK = r'''#!/usr/bin/env python3
import json, os, pathlib, shutil, sys
root=pathlib.Path(os.environ['FIXTURE'])
command=pathlib.Path(sys.argv[0]).name
args=sys.argv[1:]
with (root/'calls').open('a') as f: f.write(json.dumps([command]+args)+'\n')
failure=os.environ.get('FAILURE','')
if command=='docker':
    if 'certonly' in args and failure=='renewal': sys.exit(1)
    if '--volume' in args:
        stage=pathlib.Path(args[args.index('--volume')+1].split(':')[0])
        for name in ('cert','chain','fullchain','privkey'):
            shutil.copyfile(root/'candidate'/f'{name}.pem',stage/f'{name}.pem')
    fail_reload=failure=='reload' and args[-3:]==['nginx','-s','reload']
    fail_config=failure=='config' and args[-2:]==['nginx','-t']
    if (fail_reload or fail_config) and not (root/'failed').exists():
        (root/'failed').touch()
        sys.exit(1)
elif command=='timeout':
    source=root/'original.pem' if failure=='fingerprint' else root/'etc/tls/fullchain.pem'
    sys.stdout.write(source.read_text())
elif command=='curl' and failure=='health': sys.exit(1)
'''


class CertificateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture=tempfile.TemporaryDirectory()
        cls.certs=Path(cls.fixture.name).resolve()
        def openssl(*args):
            subprocess.run(['openssl',*args],cwd=cls.certs,check=True,
                           stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        openssl('req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key',
                '-out','ca.pem','-subj','/CN=Starter test CA','-days','365')
        for name,days,host in (('current',14,'www.example.test'),('renewed',90,'www.example.test'),
                               ('wrong-host',90,'wrong.test'),('short',1,'www.example.test'),
                               ('older',8,'www.example.test')):
            openssl('req','-new','-newkey','rsa:2048','-nodes','-keyout',name+'.key',
                    '-out',name+'.csr','-subj','/CN='+host)
            (cls.certs/'extensions').write_text('subjectAltName=DNS:'+host+',DNS:example.test\n'
                                                'basicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n')
            openssl('x509','-req','-in',name+'.csr','-CA','ca.pem','-CAkey','ca.key',
                    '-CAcreateserial','-out',name+'.pem','-days',str(days),'-extfile','extensions')

    @classmethod
    def tearDownClass(cls):
        cls.fixture.cleanup()

    def execute(self,failure='',mode='--renew',candidate='renewed',current='current'):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory).resolve()
            for name in ('app','etc/tls','lock','state','bin','candidate'):
                (root/name).mkdir(parents=True,exist_ok=True)
            (root/'etc/production.config').write_text(
                'PRIMARY_DOMAIN=www.example.test\nAPEX_DOMAIN=example.test\n'
                'PUBLIC_ORIGIN=https://www.example.test\nTLS_EMAIL=ops@example.test\n')
            (root/'ca.pem').write_bytes((self.certs/'ca.pem').read_bytes())
            original=(self.certs/(current+'.pem')).read_bytes()+(self.certs/'ca.pem').read_bytes()
            original_key=(self.certs/(current+'.key')).read_bytes()
            (root/'etc/tls/fullchain.pem').write_bytes(original)
            (root/'etc/tls/privkey.pem').write_bytes(original_key)
            (root/'original.pem').write_bytes(original)
            cert=(self.certs/(candidate+'.pem')).read_bytes()
            key=(self.certs/('current.key' if failure=='key' else candidate+'.key')).read_bytes()
            for name,data in (('cert',cert),('chain',(self.certs/'ca.pem').read_bytes()),
                              ('fullchain',cert+(self.certs/'ca.pem').read_bytes()),('privkey',key)):
                (root/'candidate'/f'{name}.pem').write_bytes(data)
            source=SOURCE.read_text().replace('"$EUID"','"0"')
            for old,new in (('/srv/starter/app','app'),('/etc/starter','etc'),('/var/lock','lock'),
                            ('/var/lib/starter','state'),('/etc/ssl/certs/ca-certificates.crt','ca.pem')):
                source=source.replace(old,str(root/new))
            (root/'renew.sh').write_text(source)
            for command in ('docker','flock','timeout','curl','sleep'):
                p=root/'bin'/command
                p.write_text(MOCK)
                p.chmod(0o755)
            env=dict(os.environ,PATH=str(root/'bin')+':'+os.environ['PATH'],FIXTURE=str(root),FAILURE=failure)
            result=subprocess.run(['bash',str(root/'renew.sh'),mode],capture_output=True,text=True,env=env)
            calls=[json.loads(x) for x in (root/'calls').read_text().splitlines()] if (root/'calls').exists() else []
            active=(root/'etc/tls/fullchain.pem').read_bytes()
            active_key=(root/'etc/tls/privkey.pem').read_bytes()
            self.assertEqual(list((root/'etc/tls').glob('.renew-*')),[],'temporary key/certificate left behind')
            if result.returncode or mode=='--dry-run' or current=='renewed':
                self.assertEqual(active,original,'active certificate changed on failure/no-op')
                self.assertEqual(active_key,original_key,'active key changed on failure/no-op')
            return result,calls,active,cert+(self.certs/'ca.pem').read_bytes()

    def test_not_due_keeps_imported_certificate_without_contacting_acme(self):
        result,calls,_,_=self.execute(current='renewed')
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertFalse(any(c[0]=='docker' for c in calls))

    def test_dry_run_never_exports_or_installs_staging_certificate(self):
        result,calls,_,_=self.execute(mode='--dry-run')
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertTrue(any('--dry-run' in c and '--webroot' in c for c in calls))
        self.assertFalse(any('--volume' in c for c in calls))

    def test_valid_renewal_installs_and_verifies_served_certificate(self):
        result,calls,active,expected=self.execute()
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertEqual(active,expected)
        self.assertTrue(any(c[-3:]==['nginx','-s','reload'] for c in calls))
        self.assertTrue(any(c[0]=='timeout' for c in calls))
        self.assertTrue(any(c[0]=='curl' for c in calls))

    def test_invalid_candidate_or_failed_acme_preserves_active_pair(self):
        for failure,candidate in (('renewal','renewed'),('key','renewed'),('', 'wrong-host'),('', 'short'),('', 'older')):
            with self.subTest(failure=failure,candidate=candidate):
                result,calls,_,_=self.execute(failure=failure,candidate=candidate)
                self.assertNotEqual(result.returncode,0)
                self.assertFalse(any(c[-3:]==['nginx','-s','reload'] for c in calls))

    def test_nginx_and_live_check_failures_restore_previous_pair(self):
        for failure in ('config','reload','fingerprint','health'):
            with self.subTest(failure=failure):
                result,calls,_,_=self.execute(failure=failure)
                self.assertNotEqual(result.returncode,0)
                self.assertIn('Restored the previous TLS certificate',result.stderr)
                self.assertTrue(any(c[-3:]==['nginx','-s','reload'] for c in calls))


if __name__=='__main__':
    unittest.main()
