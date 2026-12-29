import unittest
from alerts import REBOOT_REQUIRED, advance, slack_payload


class AlertTests(unittest.TestCase):
    def setUp(self):
        self.messages = []

    def send(self, channel, message):
        self.messages.append((channel, message))

    def test_transient_does_not_alert(self):
        state, _, _ = advance({}, ['api-down'], ['primary'], self.send, 1000)
        state, active, _ = advance(state, [], ['primary'], self.send, 1060)
        self.assertEqual(active, [])
        self.assertEqual(self.messages, [])

    def test_confirm_repeat_partial_and_full_recovery(self):
        state = {}
        for now in (1000, 1060):
            state, _, _ = advance(state, ['api-down', 'disk-low'], ['primary'], self.send, now)
        self.assertEqual(len(self.messages), 1)
        state, _, _ = advance(state, ['api-down', 'disk-low'], ['primary'], self.send, 1120)
        self.assertEqual(len(self.messages), 1)
        state, _, _ = advance(state, ['api-down', 'disk-low'], ['primary'], self.send, 2000)
        self.assertEqual(len(self.messages), 2)
        for now in (2060, 2120):
            state, _, _ = advance(state, ['disk-low'], ['primary'], self.send, now)
        self.assertIn('Recovered: api-down', self.messages[-1][1])
        for now in (2180, 2240):
            state, active, _ = advance(state, [], ['primary'], self.send, now)
        self.assertEqual(active, [])
        self.assertIn('RECOVERY', self.messages[-1][1])

    def test_provider_failure_does_not_block_other_channel_or_lose_retry(self):
        def flaky(channel, message):
            if channel == 'primary':
                raise ValueError('SECRET_URL_MUST_NOT_ENTER_STATE')
            self.send(channel, message)
        state, _, _ = advance({}, ['api-down'], ['primary', 'secondary'], flaky, 1000)
        state, active, result = advance(state, ['api-down'], ['primary', 'secondary'], flaky, 1060)
        self.assertEqual(active, ['api-down'])
        self.assertEqual(result, {'primary': 'delivery_failed', 'secondary': 'delivered'})
        self.assertNotIn('SECRET_URL', str(state))
        state, _, result = advance(state, ['api-down'], ['primary', 'secondary'], self.send, 1120)
        self.assertEqual(result['primary'], 'delivered')
        self.assertEqual(result['secondary'], 'idle')

    def test_failed_recovery_is_retried(self):
        state = {}
        for now in (1000, 1060):
            state, _, _ = advance(state, ['api-down'], ['primary'], self.send, now)
        def fail(*args):
            raise OSError()
        for now in (1120, 1180):
            state, _, _ = advance(state, [], ['primary'], fail, now)
        self.assertEqual(state['delivery']['primary']['active'], ['api-down'])
        state, _, result = advance(state, [], ['primary'], self.send, 1240)
        self.assertEqual(result['primary'], 'delivered')
        self.assertEqual(state['delivery']['primary']['active'], [])

    def test_reboot_reminder_daily_and_outage_independent(self):
        state = {}
        for now in (1000, 1060):
            state, _, _ = advance(state, [REBOOT_REQUIRED], ['primary'], self.send, now)
        self.assertIn('[Starter WARNING]', self.messages[-1][1])
        state, _, result = advance(state, [REBOOT_REQUIRED], ['primary'], self.send, 2060)
        self.assertEqual(result['primary'], 'idle')
        for now in (2120, 2180):
            state, _, _ = advance(state, [REBOOT_REQUIRED, 'api-down'], ['primary'], self.send, now)
        self.assertIn('[Starter ALERT]', self.messages[-1][1])
        self.assertNotIn('reboot', self.messages[-1][1].lower())
        state, _, _ = advance(state, [REBOOT_REQUIRED, 'api-down'], ['primary'], self.send, 3080)
        self.assertIn('api-down', self.messages[-1][1])
        self.assertNotIn('reboot', self.messages[-1][1].lower())
        state, _, _ = advance(state, [REBOOT_REQUIRED, 'api-down'], ['primary'], self.send, 87460)
        self.assertIn('reboot required', self.messages[-1][1])

    def test_old_state_preserves_reboot_reminder_clock(self):
        old = {'checks': {REBOOT_REQUIRED: {'active': True, 'bad': 2, 'good': 0}},
               'delivery': {'primary': {'active': [REBOOT_REQUIRED], 'sent': 1000}}}
        state, _, result = advance(old, [REBOOT_REQUIRED], ['primary'], self.send, 2000)
        self.assertEqual(result['primary'], 'idle')
        _, _, result = advance(state, [REBOOT_REQUIRED], ['primary'], self.send, 87400)
        self.assertEqual(result['primary'], 'delivered')

    def test_netdata_escalation_is_immediate_and_recovery_keeps_severity(self):
        name = 'netdata-cpu'
        state = {}
        for now in (1000, 1060):
            state, _, _ = advance(state, [name], ['primary'], self.send, now, levels={name: 'WARNING'})
        self.assertIn('WARNING]', self.messages[-1][1])
        state, _, result = advance(state, [], ['primary'], self.send, 1120)
        self.assertEqual(result['primary'], 'idle')
        state, _, _ = advance(state, [name], ['primary'], self.send, 1180, levels={name: 'CRITICAL'})
        self.assertIn('ALERT]', self.messages[-1][1])

    def test_partial_recovery_never_claims_all_healthy(self):
        state = {}
        for now in (1000, 1060):
            state, _, _ = advance(state, [REBOOT_REQUIRED, 'api-down'], ['primary'], self.send, now)
        for now in (1120, 1180):
            state, _, _ = advance(state, [REBOOT_REQUIRED], ['primary'], self.send, now)
        self.assertIn('WARNING]', self.messages[-1][1])
        self.assertIn('Recovered: api-down', self.messages[-1][1])
        self.assertNotIn('All confirmed checks recovered', self.messages[-1][1])
        self.assertEqual(state['delivery']['primary']['sent_at'][REBOOT_REQUIRED], 1060)

    def test_reboot_completion_combines_recovery_and_retries_per_channel(self):
        notice = {'id': 'boot:recovered', 'text': 'Scheduled reboot complete.'}
        state = {}
        for now in (1000, 1060):
            state, _, _ = advance(state, [REBOOT_REQUIRED], ['primary', 'secondary'], self.send, now)
        state, _, _ = advance(state, [], ['primary', 'secondary'], self.send, 1120)
        def flaky(channel, message):
            if channel == 'secondary':
                raise OSError()
            self.send(channel, message)
        state, _, result = advance(state, [], ['primary', 'secondary'], flaky, 1180, notice=notice)
        self.assertEqual(result, {'primary': 'delivered', 'secondary': 'delivery_failed'})
        self.assertIn('RECOVERY]', self.messages[-1][1])
        self.assertIn(notice['text'], self.messages[-1][1])
        state, _, result = advance(state, [], ['primary', 'secondary'], self.send, 1240, notice=notice)
        self.assertEqual(result, {'primary': 'idle', 'secondary': 'delivered'})

    def test_slack_colors_labels_and_mobile_fallback(self):
        for label, icon, color in [('ALERT', '🔴', '#E01E5A'), ('WARNING', '🟠', '#E8912D'),
                                   ('RECOVERY', '🟢', '#2EB67D'), ('MAINTENANCE', '🔵', '#36A3EB'),
                                   ('EXTERNAL ALERT', '🔴', '#E01E5A'), ('EXTERNAL RECOVERY', '🟢', '#2EB67D')]:
            with self.subTest(label=label):
                payload = slack_payload('[Starter ' + label + ']\nCheck detail\nhttps://monitoring.example.test')
                self.assertTrue(payload['text'].startswith(icon))
                self.assertEqual(payload['attachments'][0]['color'], color)
                self.assertIn('Check detail', payload['attachments'][0]['blocks'][0]['text']['text'])

    def test_existing_external_message_keeps_detail_out_of_heading(self):
        payload = slack_payload('[Starter EXTERNAL ALERT] website, api')
        self.assertEqual(payload['blocks'][0]['text']['text'], '🔴 [Starter EXTERNAL ALERT]')
        self.assertEqual(payload['attachments'][0]['blocks'][0]['text']['text'], 'website, api')
