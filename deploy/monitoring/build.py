#!/usr/bin/env python3
"""Build using the existing backend's locked TypeScript compiler; no extra packages."""
from pathlib import Path
import shutil
import subprocess

base = Path(__file__).resolve().parent
compiler = base.parents[1] / 'backend/node_modules/typescript/bin/tsc'
subprocess.run(['node', str(compiler), '-p', str(base / 'tsconfig.json')], check=True)
for path in (base / 'web').iterdir():
    if path.suffix in ('.html', '.css'):
        shutil.copyfile(path, base / 'build/web' / path.name)
print('Monitoring browser assets built.')
