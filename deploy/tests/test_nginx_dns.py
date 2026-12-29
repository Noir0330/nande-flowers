"""Exercise production proxy routes across Docker IP changes without reloading Nginx."""
import ipaddress
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import unittest
import uuid

SOURCE = Path(__file__).resolve().parents[1] / 'nginx/production.conf.template'
IMAGE = 'nginx:1.27-alpine'


class NginxDnsTests(unittest.TestCase):
    def docker(self, *args, check=True):
        return subprocess.run(['docker', *args], text=True, capture_output=True,
                              check=check, timeout=60)

    def setUp(self):
        if not shutil.which('docker') or not shutil.which('openssl'):
            self.skipTest('Docker and OpenSSL are required for the DNS regression test')
        if self.docker('info', check=False).returncode:
            self.skipTest('Docker daemon is unavailable')
        if self.docker('image', 'inspect', IMAGE, check=False).returncode:
            self.docker('pull', IMAGE)
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        prefix = 'starter-dns-test-' + uuid.uuid4().hex[:10]
        self.network, self.proxy, self.origin = prefix, prefix + '-proxy', prefix + '-origin'
        self.docker('network', 'create', '--internal', self.network)
        self.addCleanup(self.docker, 'network', 'rm', self.network, check=False)
        self.addCleanup(self.docker, 'rm', '-f', self.origin, self.proxy, check=False)
        network = json.loads(self.docker('network', 'inspect', self.network).stdout)[0]
        self.subnet = ipaddress.ip_network(network['IPAM']['Config'][0]['Subnet'])
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                        '-keyout', str(self.root / 'privkey.pem'),
                        '-out', str(self.root / 'fullchain.pem'), '-days', '1',
                        '-subj', '/CN=www.example.test'], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
        template = SOURCE.read_text().replace('${PRIMARY_DOMAIN}', 'www.example.test')
        template = template.replace('${APEX_DOMAIN}', 'example.test')
        template = template.replace('/etc/nginx/tls/', '/fixture/')
        (self.root / 'proxy.conf').write_text('events {}\nhttp {\n' + template + '\n}\n')
        (self.root / 'origin.conf').write_text('''events {}
http {
    access_log off;
    server {
        listen 4100;
        listen 8333;
        listen 3000;
        location / { return 200 "$hostname|$server_port|$request_uri"; }
    }
}
''')

    def start_origin(self, offset, hostname):
        self.docker('run', '-d', '--name', self.origin, '--hostname', hostname,
                    '--network', self.network, '--ip', str(self.subnet[offset]),
                    '--network-alias', 'backend', '--network-alias', 's3',
                    '--network-alias', 'portal',
                    '--mount', f'type=bind,source={self.root},target=/fixture,readonly',
                    '--entrypoint', 'nginx', IMAGE, '-c', '/fixture/origin.conf',
                    '-g', 'daemon off;')

    def assert_routes(self, hostname):
        routes = (('4100', '/api/v1/health?probe=a%2Fb&value=one%20two'),
                  ('8333', '/starter/folder/test%20file.txt?probe=a%2Fb'),
                  ('3000', '/about?probe=a%2Fb&value=one%20two'))
        for port, uri in routes:
            expected = hostname + '|' + port + '|' + uri
            deadline = time.monotonic() + 20
            while True:
                result = self.docker('exec', self.proxy, 'wget', '-q', '-O', '-',
                                     '--no-check-certificate', '-T', '2',
                                     '--header', 'Host: www.example.test',
                                     'https://127.0.0.1' + uri, check=False)
                if result.returncode == 0 and result.stdout == expected:
                    break
                if time.monotonic() >= deadline:
                    self.fail(f'{uri}: expected {expected!r}, got {result.stdout!r}; '
                              f'{result.stderr}')
                time.sleep(.5)

    def test_routes_follow_new_container_ip_and_preserve_uri_without_reload(self):
        self.start_origin(10, 'dns-before')
        self.docker('run', '-d', '--name', self.proxy, '--network', self.network,
                    '--mount', f'type=bind,source={self.root},target=/fixture,readonly',
                    '--entrypoint', 'nginx', IMAGE, '-c', '/fixture/proxy.conf',
                    '-g', 'daemon off;')
        self.assert_routes('dns-before')
        workers = [row for row in self.docker('top', self.proxy, '-eo', 'pid,args').stdout.splitlines()
                   if 'nginx:' in row]
        self.docker('rm', '-f', self.origin)
        self.start_origin(11, 'dns-after')
        self.assert_routes('dns-after')
        after = [row for row in self.docker('top', self.proxy, '-eo', 'pid,args').stdout.splitlines()
                 if 'nginx:' in row]
        self.assertEqual(after, workers, 'Nginx processes changed during DNS recovery')


if __name__ == '__main__':
    unittest.main()
