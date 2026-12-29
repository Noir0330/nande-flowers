"""Independent monitoring accounts and revocable, bounded browser sessions."""
import hashlib
import hmac
import secrets
import sqlite3
import time
from pathlib import Path

SESSION_SECONDS = 8 * 3600
IDLE_SECONDS = 30 * 60
FAILURE_WINDOW = 15 * 60
MAX_FAILURES = 8


def password_digest(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=32)


def initialize_accounts(path, username, salt, digest):
    """Provision offline as root. The live service reads this database read-only."""
    with sqlite3.connect(path) as connection:
        connection.execute('CREATE TABLE IF NOT EXISTS accounts (username TEXT PRIMARY KEY, salt BLOB NOT NULL, digest BLOB NOT NULL, enabled INTEGER NOT NULL)')
        connection.execute('INSERT INTO accounts VALUES (?, ?, ?, 1) ON CONFLICT(username) DO UPDATE SET salt=excluded.salt, digest=excluded.digest, enabled=1', (username.lower(), salt, digest))


class Store:
    def __init__(self, accounts, sessions, clock=time.time):
        self.accounts, self.sessions, self.clock = Path(accounts), Path(sessions), clock
        with self.connect() as connection:
            connection.executescript('''
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, csrf TEXT NOT NULL,
                    created INTEGER NOT NULL, expires INTEGER NOT NULL, seen INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS attempts (source TEXT PRIMARY KEY, started INTEGER NOT NULL, failures INTEGER NOT NULL);
            ''')

    def connect(self):
        return sqlite3.connect(self.sessions, timeout=3)

    def verify_password(self, username, password):
        with sqlite3.connect(self.accounts.as_uri() + '?mode=ro', uri=True) as connection:
            row = connection.execute('SELECT salt, digest, enabled FROM accounts WHERE username=?', (username.lower(),)).fetchone()
        salt, digest, enabled = row if row else (b'0' * 32, b'0' * 32, False)
        calculated = password_digest(password, salt)
        return bool(hmac.compare_digest(calculated, digest) and enabled)

    def login(self, username, password, source, old_token=None):
        now = int(self.clock())
        source = hashlib.sha256(source.encode()).hexdigest()
        with self.connect() as connection:
            connection.execute('DELETE FROM attempts WHERE started < ?', (now - FAILURE_WINDOW,))
            connection.execute('DELETE FROM attempts WHERE source IN (SELECT source FROM attempts ORDER BY started DESC LIMIT -1 OFFSET 4096)')
            row = connection.execute('SELECT failures FROM attempts WHERE source=?', (source,)).fetchone()
            if row and row[0] >= MAX_FAILURES:
                return None, 'rate_limit'
        if not self.verify_password(username, password):
            with self.connect() as connection:
                connection.execute('INSERT INTO attempts VALUES (?, ?, 1) ON CONFLICT(source) DO UPDATE SET failures=failures+1', (source, now))
            return None, 'invalid'
        token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        with self.connect() as connection:
            connection.execute('DELETE FROM attempts WHERE source=?', (source,))
            connection.execute('DELETE FROM sessions WHERE expires <= ? OR seen < ?', (now, now - IDLE_SECONDS))
            if old_token:
                connection.execute('DELETE FROM sessions WHERE token_hash=?', (self.token_hash(old_token),))
            connection.execute('INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)', (self.token_hash(token), username.lower(), csrf, now, now + SESSION_SECONDS, now))
            connection.execute('DELETE FROM sessions WHERE token_hash IN (SELECT token_hash FROM sessions WHERE username=? ORDER BY created DESC, rowid DESC LIMIT -1 OFFSET 10)', (username.lower(),))
        return token, None

    @staticmethod
    def token_hash(token):
        return hashlib.sha256(token.encode()).hexdigest()

    def session(self, token):
        if not token or len(token) > 128:
            return None
        now = int(self.clock())
        with self.connect() as connection:
            row = connection.execute('SELECT username, csrf, expires, seen FROM sessions WHERE token_hash=?', (self.token_hash(token),)).fetchone()
            if not row:
                return None
            username, csrf, expires, seen = row
            if expires <= now or seen < now - IDLE_SECONDS:
                connection.execute('DELETE FROM sessions WHERE token_hash=?', (self.token_hash(token),))
                return None
            with sqlite3.connect(self.accounts.as_uri() + '?mode=ro', uri=True) as accounts:
                enabled = accounts.execute('SELECT enabled FROM accounts WHERE username=?', (username,)).fetchone()
            if not enabled or not enabled[0]:
                return None
            # Frequent chart requests do not cause a SQLite write per request.
            if now - seen >= 60:
                connection.execute('UPDATE sessions SET seen=? WHERE token_hash=?', (now, self.token_hash(token)))
            return {'username': username, 'csrf': csrf, 'expires': expires}

    def logout(self, token, csrf):
        session = self.session(token)
        if not session or not hmac.compare_digest(session['csrf'], csrf):
            return False
        with self.connect() as connection:
            connection.execute('DELETE FROM sessions WHERE token_hash=?', (self.token_hash(token),))
        return True
