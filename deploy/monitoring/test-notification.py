#!/usr/bin/env python3
"""Explicit owner-invoked delivery test; no application interruption."""
import argparse
from alerts import slack
from common import read_json

parser = argparse.ArgumentParser()
parser.add_argument('--send-test', action='store_true', required=True)
parser.parse_args()
channels = read_json('/etc/starter-monitoring/notifications.json', {})
configured = {name: url for name, url in channels.items() if name in ('primary', 'secondary') and url}
if not configured:
    raise SystemExit('No notification destinations configured.')
failed = False
for name, url in configured.items():
    try:
        slack(url, '[Starter TEST] Simulated monitoring failure. No service was interrupted.')
        slack(url, '[Starter TEST RECOVERY] Notification delivery check complete.')
        print(name + ': delivered')
    except Exception:
        failed = True
        print(name + ': delivery_failed')
raise SystemExit(int(failed))
