#!/usr/bin/env python3
"""Owner runs interactively on VPS; password never enters argv or logs."""
import getpass
import os
from pathlib import Path
import pwd
import secrets
import sqlite3
from auth_store import initialize_accounts, password_digest

if os.geteuid() != 0:
    raise SystemExit('Run as root.')
os.umask(0o077)
username = input('Monitoring email: ').strip().lower()
if '@' not in username or len(username) > 254:
    raise SystemExit('Invalid email.')
password = getpass.getpass('New monitoring password (16+ characters): ')
if len(password) < 16 or len(password) > 256 or password != getpass.getpass('Repeat password: '):
    raise SystemExit('Password length or confirmation invalid.')
account = Path('/etc/starter-monitoring/accounts.sqlite3')
if account.exists():
    with sqlite3.connect(account) as connection:
        names = [row[0] for row in connection.execute('SELECT username FROM accounts')]
        if names and names != [username]:
            raise SystemExit('Use the existing monitoring email to rotate its password.')
salt = secrets.token_bytes(32)
initialize_accounts(account, username, salt, password_digest(password, salt))
del password
user = pwd.getpwnam('starter-monitoring')
account.chmod(0o640)
os.chown(account, 0, user.pw_gid)
sessions = Path('/var/lib/starter-monitoring-auth/sessions.sqlite3')
if sessions.exists():
    with sqlite3.connect(sessions) as connection:
        connection.execute('DELETE FROM sessions')
print('Monitoring account saved; old sessions revoked. Application accounts unchanged.')
