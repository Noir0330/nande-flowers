#!/usr/bin/env python3
"""Independent monitoring login over a Unix socket; bounded, read-only metrics API."""
import argparse
import json
import mimetypes
import os
import pathlib
import threading
import urllib.parse
import socket
import socketserver
import time
from http.cookies import SimpleCookie, CookieError
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from auth_store import Store, SESSION_SECONDS
from common import STATUS, http_json, settings

COOKIE = '__Host-starter_monitor'
ORIGIN = 'https://monitoring.example.com'
STATIC = pathlib.Path(__file__).parent / 'web'
AUTH_SLOTS = threading.BoundedSemaphore(2)


CHARTS = {'cpu': 'system.cpu', 'ram': 'system.ram', 'disk': 'disk_space./', 'network': 'system.net'}


def handler_for(store, origin=ORIGIN, status_path=STATUS):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def setup(self):
            super().setup()
            self.connection.settimeout(10)

        def token(self):
            try:
                cookies = SimpleCookie(self.headers.get('Cookie', ''))
                return cookies[COOKIE].value if COOKIE in cookies else None
            except CookieError:
                return None

        def reply(self, status, value=None, headers=None):
            body = b'' if value is None else json.dumps(value).encode()
            self.send_response(status)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            for name, content in (headers or {}).items():
                self.send_header(name, content)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)

        def file(self, name):
            path = STATIC / name
            if not path.is_file():
                self.reply(404, {'error': 'Not found'})
                return
            body = path.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', mimetypes.guess_type(path.name)[0] or 'application/octet-stream')
            self.send_header('Cache-Control', 'no-store' if name.endswith('.html') else 'private, max-age=3600')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'")
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)

        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            path = urllib.parse.urlsplit(self.path).path
            session = store.session(self.token())
            if path == '/healthz':
                self.reply(200, {'ok': True})
            elif path == '/auth/check':
                self.reply(204 if session else 401)
            elif path == '/auth/session':
                self.reply(200, session) if session else self.reply(401, {'error': 'Sign in required'})
            elif path == '/login':
                self.reply(303, headers={'Location': '/'}) if session else self.file('login.html')
            elif path == '/':
                self.file('dashboard.html') if session else self.reply(303, headers={'Location': '/login'})
            elif path.startswith('/monitor-assets/'):
                name = path.removeprefix('/monitor-assets/')
                if name in {'styles.css', 'login.js', 'dashboard.js'}:
                    self.file(name)
                else:
                    self.reply(404, {'error': 'Not found'})
            elif path == '/auth/operations':
                if not session:
                    self.reply(401, {'error': 'Sign in required'})
                else:
                    try:
                        data = json.loads(pathlib.Path(status_path).read_text())
                        data['stale'] = not 0 <= time.time() - data.get('timestamp', 0) <= 180
                        self.reply(200, data)
                    except (OSError, ValueError):
                        self.reply(503, {'error': 'Operational status is not available yet'})
            elif path.startswith('/metrics/'):
                if not session:
                    self.reply(401, {'error': 'Sign in required'})
                elif path.removeprefix('/metrics/') not in CHARTS or urllib.parse.urlsplit(self.path).query:
                    self.reply(404, {'error': 'Not found'})
                else:
                    query = urllib.parse.urlencode({'chart': CHARTS[path.removeprefix('/metrics/')], 'after': '-900', 'before': '0', 'points': '60', 'format': 'json'})
                    try:
                        self.reply(200, http_json('http://127.0.0.1:19999/api/v1/data?' + query))
                    except Exception:
                        self.reply(503, {'error': 'Metrics temporarily unavailable'})
            else:
                self.reply(404, {'error': 'Not found'})

        def do_POST(self):
            if self.headers.get('Origin') != origin or self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
                self.reply(403, {'error': 'Request origin rejected'})
                return
            if self.headers.get('Transfer-Encoding'):
                self.reply(400, {'error': 'Invalid request'})
                return
            try:
                length = int(self.headers.get('Content-Length', '0'))
                if not 0 < length <= 2048:
                    self.reply(413, {'error': 'Request too large'})
                    return
                body = json.loads(self.rfile.read(length))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, OSError):
                self.reply(400, {'error': 'Invalid request'})
                return
            if self.path == '/auth/login':
                username, password = body.get('username', ''), body.get('password', '')
                if not isinstance(username, str) or not isinstance(password, str) or not 0 < len(username) <= 254 or not 0 < len(password) <= 256:
                    self.reply(401, {'error': 'Check your email and password.'})
                    return
                if not AUTH_SLOTS.acquire(blocking=False):
                    self.reply(429, {'error': 'Please wait a moment and try again.'}, {'Retry-After': '10'})
                    return
                try:
                    token, error = store.login(username.strip(), password, self.headers.get('X-Real-IP', 'local'), self.token())
                finally:
                    AUTH_SLOTS.release()
                if error:
                    status = 429 if error == 'rate_limit' else 401
                    self.reply(status, {'error': 'Too many attempts. Try again in 15 minutes.' if status == 429 else 'Check your email and password.'})
                    return
                self.reply(200, {'ok': True}, {'Set-Cookie': f'{COOKIE}={token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age={SESSION_SECONDS}'})
            elif self.path == '/auth/logout':
                csrf = self.headers.get('X-CSRF-Token', '')
                if not store.logout(self.token(), csrf):
                    self.reply(403, {'error': 'Session expired. Sign in again.'})
                    return
                self.reply(200, {'ok': True}, {'Set-Cookie': f'{COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'})
            else:
                self.reply(404, {'error': 'Not found'})
    return Handler


class Server(ThreadingHTTPServer):
    daemon_threads = True
    slots = threading.BoundedSemaphore(12)

    def process_request(self, request, address):
        if not self.slots.acquire(blocking=False):
            request.close()
            return
        try:
            super().process_request(request, address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()


class UnixServer(Server):
    address_family = socket.AF_UNIX

    def server_bind(self):
        # HTTPServer.server_bind expects a TCP (host, port) tuple.
        socketserver.TCPServer.server_bind(self)
        self.server_name = 'monitoring'
        self.server_port = 0


if __name__ == '__main__':
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument('--accounts', default='/etc/starter-monitoring/accounts.sqlite3')
    parser.add_argument('--sessions', default='/var/lib/starter-monitoring-auth/sessions.sqlite3')
    parser.add_argument('--socket', default='/run/starter-monitoring/ui.sock')
    args = parser.parse_args()
    store = Store(args.accounts, args.sessions)
    cfg = settings()
    path = pathlib.Path(args.socket)
    if path.exists():
        if not path.is_socket():
            raise SystemExit('Refusing to replace a non-socket path')
        path.unlink()
    server = UnixServer(str(path), handler_for(store, cfg['origin']))
    # Container nginx has a different numeric uid; the directory is owned by this
    # service and not writable by nginx. Every data endpoint still requires auth.
    path.chmod(0o666)
    server.serve_forever()
