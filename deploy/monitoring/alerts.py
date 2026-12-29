"""Failure/recovery state with independent delivery retries for each destination."""
import copy
import json
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


REBOOT_REQUIRED = 'netdata-system_post_update_reboot_status'


def severity(name, levels=None):
    if name == REBOOT_REQUIRED or name == 'netdata-system_reboot_detection' or name.startswith('container-restarted-'):
        return 'WARNING'
    return (levels or {}).get(name, 'CRITICAL')


def describe(name):
    if name == REBOOT_REQUIRED:
        return 'Update installed; reboot required. Reminder once per day.'
    return name


def slack_payload(message):
    """Keep a text fallback for notifications; color and labels convey severity."""
    heading, _, body = message.partition('\n')
    if not body and '] ' in heading:
        label, _, body = heading.partition('] ')
        heading = label + ']'
    if 'RECOVERY]' in heading:
        icon, color = '🟢', '#2EB67D'
    elif 'WARNING]' in heading:
        icon, color = '🟠', '#E8912D'
    elif 'MAINTENANCE]' in heading:
        icon, color = '🔵', '#36A3EB'
    else:
        icon, color = '🔴', '#E01E5A'
    text = icon + ' ' + message
    body = (body or heading).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    return {'text': text, 'unfurl_links': False, 'unfurl_media': False,
            'blocks': [{'type': 'section', 'text': {'type': 'plain_text', 'text': icon + ' ' + heading}}],
            'attachments': [{'color': color, 'blocks': [
                {'type': 'section', 'text': {'type': 'mrkdwn', 'text': body[i:i + 3000]}}
                for i in range(0, len(body), 3000)]}]}


def slack(url, message):
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or parsed.hostname != 'hooks.slack.com' or not parsed.path.startswith('/services/') or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.port:
        raise ValueError('Invalid Slack destination')
    request = Request(url, data=json.dumps(slack_payload(message)).encode(), headers={'Content-Type': 'application/json'})
    with urlopen(request, timeout=5) as response:
        if response.status != 200 or response.read(16).strip() != b'ok':
            raise ValueError('Notification rejected')


def advance(previous, failures, channels, send, now, threshold=2, repeat=900, levels=None, notice=None):
    """Only successfully delivered states are acknowledged. No webhook enters state."""
    state = copy.deepcopy(previous or {})
    checks = state.setdefault('checks', {})
    for name in set(checks) | set(failures):
        item = checks.setdefault(name, {'bad': 0, 'good': 0, 'active': False})
        bad = name in failures
        if bad:
            item['severity'] = severity(name, levels)
        item['bad'] = min(threshold, item['bad'] + 1) if bad else 0
        item['good'] = 0 if bad else min(threshold, item['good'] + 1)
        if item['bad'] >= threshold:
            item['active'] = True
        elif item['good'] >= threshold:
            item['active'] = False
    active = sorted(name for name, item in checks.items() if item['active'])
    current_levels = {name: checks[name].get('severity', severity(name, levels)) for name in active}
    delivery = state.setdefault('delivery', {})
    results = {}
    for channel in channels:
        last = delivery.get(channel, {'active': [], 'sent': 0})
        sent_at = last.get('sent_at', {name: last['sent'] for name in last['active']})
        last_levels = last.get('levels', {name: severity(name) for name in last['active']})
        report = [name for name in active if name not in last['active']
                  or current_levels[name] != last_levels.get(name)
                  or now - sent_at.get(name, 0) >= (86400 if name == REBOOT_REQUIRED else repeat)]
        recovered = sorted(set(last['active']) - set(active))
        new_notice = notice and notice['id'] != last.get('notice')
        if report or recovered or new_notice:
            label = 'ALERT' if 'CRITICAL' in current_levels.values() else 'WARNING' if active else 'RECOVERY'
            text = '[Starter ' + label + ']'
            if new_notice:
                text += '\n' + notice['text']
            if report:
                text += '\n' + '\n'.join('• ' + describe(name) for name in report)
            if recovered:
                text += '\nRecovered: ' + ', '.join(recovered)
            if active and (recovered or new_notice or label == 'ALERT' and
                           not any(current_levels[name] == 'CRITICAL' for name in report)):
                text += '\nStill active: ' + ', '.join(active)
            if not active:
                text += '\nAll confirmed checks recovered.'
            try:
                send(channel, text)
                delivery[channel] = {'active': active, 'sent': now, 'levels': current_levels,
                                     'notice': notice['id'] if new_notice else last.get('notice'),
                                     'sent_at': {name: now if name in report else sent_at.get(name, now) for name in active}}
                results[channel] = 'delivered'
            except Exception:
                # In particular, do not serialize urllib exceptions containing webhook URLs.
                results[channel] = 'delivery_failed'
        else:
            results[channel] = 'idle'
    state['checks'] = {name: item for name, item in checks.items() if item['active'] or item['bad'] or any(name in d['active'] for d in delivery.values())}
    return state, active, results
