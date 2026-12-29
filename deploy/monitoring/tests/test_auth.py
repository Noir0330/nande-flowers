import hashlib
import http.client
import importlib.util
import json
import pathlib
import sqlite3
import tempfile
import threading
import unittest
from auth_store import Store, initialize_accounts, password_digest, IDLE_SECONDS, SESSION_SECONDS


class AccountTests(unittest.TestCase):
    def setUp(self):
        self.directory=tempfile.TemporaryDirectory();self.addCleanup(self.directory.cleanup)
        self.base=pathlib.Path(self.directory.name);self.now=100000
        self.accounts=self.base/'accounts.sqlite3';salt=b'test-salt-not-used-in-production'
        initialize_accounts(self.accounts,'admin@example.test',salt,password_digest('test-only-password',salt))
        self.store=Store(self.accounts,self.base/'sessions.sqlite3',lambda:self.now)

    def login(self):
        token,error=self.store.login('admin@example.test','test-only-password','test-client');self.assertIsNone(error);return token

    def test_separate_hashed_credentials_and_sessions(self):
        token=self.login()
        self.assertNotIn(b'test-only-password',self.accounts.read_bytes())
        self.assertNotIn(token.encode(),(self.base/'sessions.sqlite3').read_bytes())
        self.assertEqual(self.store.session(token)['username'],'admin@example.test')

    def test_logout_revokes_session_and_rejects_wrong_csrf(self):
        token=self.login();session=self.store.session(token)
        self.assertFalse(self.store.logout(token,'incorrect'))
        self.assertIsNotNone(self.store.session(token))
        self.assertTrue(self.store.logout(token,session['csrf']))
        self.assertIsNone(self.store.session(token))

    def test_idle_and_absolute_expiry(self):
        token=self.login();self.now+=IDLE_SECONDS+1;self.assertIsNone(self.store.session(token))
        token=self.login()
        for _ in range(SESSION_SECONDS//60+1):self.now+=60;self.store.session(token)
        self.assertIsNone(self.store.session(token))

    def test_login_rotates_old_session(self):
        old=self.login();new,error=self.store.login('admin@example.test','test-only-password','test-client',old)
        self.assertIsNone(error);self.assertIsNone(self.store.session(old));self.assertIsNotNone(self.store.session(new))

    def test_rate_limit_then_expiry(self):
        for _ in range(8):self.assertEqual(self.store.login('admin@example.test','wrong','test-client')[1],'invalid')
        self.assertEqual(self.store.login('admin@example.test','test-only-password','test-client')[1],'rate_limit')
        self.now+=901;self.login()

    def test_disabled_account_loses_access(self):
        token=self.login()
        with sqlite3.connect(self.accounts) as c:c.execute('UPDATE accounts SET enabled=0')
        self.assertIsNone(self.store.session(token))

    def test_unknown_user_does_not_create_account(self):
        self.assertEqual(self.store.login('someone@example.test','test-only-password','test-client')[1],'invalid')
        with sqlite3.connect(self.accounts) as c:self.assertEqual(c.execute('SELECT COUNT(*) FROM accounts').fetchone()[0],1)

    def test_http_origin_cookie_and_logout(self):
        spec=importlib.util.spec_from_file_location('monitor_server',pathlib.Path(__file__).parents[1]/'server.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        server=module.Server(('127.0.0.1',0),module.handler_for(self.store));thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        self.addCleanup(server.server_close);self.addCleanup(server.shutdown)
        def call(method,path,body=None,headers=None):
            c=http.client.HTTPConnection('127.0.0.1',server.server_port,timeout=5);c.request(method,path,body,headers or {});r=c.getresponse();result=(r.status,dict(r.getheaders()),r.read());c.close();return result
        body=json.dumps({'username':'admin@example.test','password':'test-only-password'})
        self.assertEqual(call('GET','/auth/check')[0],401)
        self.assertEqual(call('GET','/auth/operations')[0],401)
        self.assertEqual(call('GET','/metrics/cpu')[0],401)
        self.assertEqual(call('POST','/auth/login',body,{'Origin':'https://other.example','Content-Type':'application/json'})[0],403)
        status,headers,_=call('POST','/auth/login',body,{'Origin':module.ORIGIN,'Content-Type':'application/json'});self.assertEqual(status,200)
        cookie=headers['Set-Cookie'];self.assertIn('Secure;',cookie);self.assertIn('HttpOnly;',cookie);self.assertIn('SameSite=Strict',cookie)
        cookie=cookie.split(';')[0];self.assertEqual(call('GET','/auth/check',headers={'Cookie':cookie})[0],204)
        self.assertEqual(call('GET','/metrics/cpu?chart=other',headers={'Cookie':cookie})[0],404)
        self.assertEqual(call('GET','/metrics/../netdata.conf',headers={'Cookie':cookie})[0],404)
        _,_,payload=call('GET','/auth/session',headers={'Cookie':cookie});csrf=json.loads(payload)['csrf']
        self.assertEqual(call('POST','/auth/logout','{}',{'Origin':module.ORIGIN,'Content-Type':'application/json','Cookie':cookie,'X-CSRF-Token':csrf})[0],200)
        self.assertEqual(call('GET','/auth/check',headers={'Cookie':cookie})[0],401)
        self.assertEqual(call('GET','/monitor-assets/../auth_store.py')[0],404)

if __name__=='__main__':unittest.main()
