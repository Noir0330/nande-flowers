interface Session { username: string; csrf: string; }
interface Chart { labels: string[]; data: Array<Array<number | null>>; }
interface Status {
  timestamp: number; stale: boolean; maintenance?: boolean; homepage?: boolean; api?: boolean; release?: string; database_connections?: number | null;
  host?: { cpus: number; memory_total: number; disk_free: number; disk_total: number };
  containers: Array<{ name: string; healthy: boolean; state: string; health: string; restarts: number | null; cpu_percent?: number | null; memory_bytes?: number | null }>;
  timers?: Array<{ name: string; state: string; result: string }>;
  checkpoint_age?: number | null; tls_days?: number | null;
  failures: string[]; active_alerts?: string[]; notifications_configured?: boolean; notifications?: Record<string, string>;
}
type Row = Record<string, number | null>;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const format = (n: number) => Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 1 }) : '—';
let busy = false;
let lastGood = 0;

async function get<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (response.status === 401) location.replace('/login?reason=expired');
  if (!response.ok) throw new Error('Unavailable');
  return response.json();
}
function cell(tag: string, text: string, className = '') {
  const element = document.createElement(tag); element.textContent = text; element.className = className; return element;
}
function state(id: string, ok?: boolean, label?: string) {
  $(id).textContent = label || (ok === undefined ? 'Unavailable' : ok ? 'Healthy' : 'Needs attention');
  $(id).className = ok === undefined ? 'unknown' : ok ? 'healthy' : 'unhealthy';
}
function detail(id: string, label: string, value: string, ok?: boolean) {
  const row = cell('div', ''); row.append(cell('strong', label), cell('span', value, ok === false ? 'unhealthy' : '')); $(id).append(row);
}
function latest(chart?: Chart): Row | undefined {
  const first = chart?.data[0];
  if (!first || first[0] === null || Date.now() / 1000 - first[0] > 180 || first[0] > Date.now() / 1000 + 30) return;
  return Object.fromEntries(chart!.labels.map((label, i) => [label, first[i]]));
}
function total(row: Row) { return Object.entries(row).reduce((sum, [key, n]) => sum + (key !== 'time' && key !== 'idle' && n !== null && Number.isFinite(n) ? n : 0), 0); }
function draw(id: string, chart: Chart | undefined, value: (row: Row) => number) {
  const svg = document.getElementById(id)!; svg.replaceChildren();
  if (!chart || !latest(chart)) return;
  const values = chart.data.slice().reverse().map(row => value(Object.fromEntries(chart.labels.map((label, i) => [label, row[i]]))));
  const valid = values.filter(Number.isFinite); if (valid.length < 2) return;
  const ceiling = Math.max(1, ...valid) * 1.15;
  const points = values.map((v, i) => Number.isFinite(v) ? `${i / Math.max(1, values.length - 1) * 600},${120 - Math.max(0, v) / ceiling * 110}` : null);
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  let gap = true; let d = '';
  for (const point of points) { if (point === null) { gap = true; continue; } d += `${gap ? 'M' : 'L'}${point} `; gap = false; }
  line.setAttribute('d', d); line.setAttribute('class', 'plot-line'); svg.append(line);
}
function unavailable() {
  for (const id of ['health-home', 'health-api', 'health-alert']) state(id);
  for (const id of ['cpu-value', 'ram-value', 'disk-value', 'network-in', 'network-out', 'release', 'cpu-capacity', 'ram-capacity']) $(id).textContent = '—';
  for (const id of ['cpu-chart', 'ram-chart', 'network-chart']) document.getElementById(id)!.replaceChildren();
  $<HTMLProgressElement>('disk-bar').value = 0; $('disk-detail').textContent = 'Measurements unavailable';
  for (const id of ['services', 'maintenance', 'alerts']) $(id).replaceChildren();
  detail('maintenance', 'Status', 'Unavailable'); detail('alerts', 'Collector', 'Status unavailable', false);
}
function paint(data: Status) {
  if (data.stale) { unavailable(); throw new Error('Stale'); }
  state('health-home', data.homepage); state('health-api', data.api);
  if (data.maintenance) { state('health-home', undefined, 'Maintenance'); state('health-api', undefined, 'Maintenance'); }
  const deliveryFailed = Object.values(data.notifications || {}).includes('delivery_failed');
  state('health-alert', data.notifications_configured ? !deliveryFailed : undefined, !data.notifications_configured ? 'Not configured' : deliveryFailed ? 'Delivery failed' : 'Configured');
  $('release').textContent = data.release?.slice(0, 10) || 'Unavailable';
  $('cpu-capacity').textContent = data.host ? `${data.host.cpus} vCPU` : 'Unavailable';
  $('ram-capacity').textContent = data.host ? `${format(data.host.memory_total / 2 ** 30)} GiB total` : 'Unavailable';
  $('disk-value').textContent = data.host ? format(data.host.disk_free / 2 ** 30) : '—';
  $<HTMLProgressElement>('disk-bar').value = data.host ? (1 - data.host.disk_free / data.host.disk_total) * 100 : 0;
  $('disk-detail').textContent = data.host ? `${format(data.host.disk_total / 2 ** 30)} GiB total` : 'Unavailable';
  $('services').replaceChildren();
  for (const item of data.containers) {
    const row = cell('tr', ''); row.append(cell('td', item.name), cell('td', item.healthy ? 'Healthy' : item.state, item.healthy ? 'healthy' : 'unhealthy'), cell('td', item.health === 'none' ? 'Running only' : item.health), cell('td', item.cpu_percent == null ? '—' : format(item.cpu_percent) + '%'), cell('td', item.memory_bytes == null ? '—' : format(item.memory_bytes / 2 ** 20) + ' MiB'), cell('td', String(item.restarts ?? '—'))); $('services').append(row);
  }
  $('maintenance').replaceChildren();
  detail('maintenance', 'Website certificate', data.tls_days == null ? 'Unavailable' : `${data.tls_days} days remaining`, data.tls_days != null && data.tls_days >= 30);
  detail('maintenance', 'Database connections', data.database_connections == null ? 'Unavailable' : String(data.database_connections));
  detail('maintenance', 'Local checkpoint', data.checkpoint_age == null ? 'Unavailable' : `${format(data.checkpoint_age / 3600)} hours old`, data.checkpoint_age != null && data.checkpoint_age >= 0 && data.checkpoint_age <= 26 * 3600);
  for (const timer of data.timers || []) detail('maintenance', `${timer.name} timer`, `${timer.state} · ${timer.result}`, timer.state === 'active' && timer.result === 'success');
  $('alerts').replaceChildren();
  const failures = new Set([...(data.failures || []), ...(data.active_alerts || [])]);
  for (const name of failures) detail('alerts', name.replaceAll('-', ' '), data.active_alerts?.includes(name) ? 'Confirmed' : 'Checking', false);
  if (!failures.size) detail('alerts', 'All configured checks', 'Healthy', true);
  if (deliveryFailed) detail('alerts', 'Notification delivery', 'Retry pending', false);
  if (!data.notifications_configured) detail('alerts', 'Notifications', 'Not configured');
}
async function refresh() {
  if (busy || document.hidden) return;
  busy = true; $<HTMLButtonElement>('refresh').disabled = true;
  try {
    const session = await get<Session>('/auth/session'); $('account-name').textContent = session.username;
    const [status, ...metrics] = await Promise.allSettled([get<Status>('/auth/operations'), ...['cpu', 'ram', 'network'].map(name => get<Chart>('/metrics/' + name))]);
    if (status.status !== 'fulfilled') throw new Error('Unavailable');
    paint(status.value as Status);
    const charts = metrics.map(result => result.status === 'fulfilled' ? result.value as Chart : undefined);
    const [cpu, ram, network] = charts.map(latest);
    $('cpu-value').textContent = cpu ? format(total(cpu)) : '—';
    $('ram-value').textContent = ram?.used != null ? format(ram.used / 1024) : '—';
    $('network-in').textContent = network?.received != null ? `${format(network.received / 1000)} Mbit/s` : '—';
    $('network-out').textContent = network?.sent != null ? `${format(Math.abs(network.sent) / 1000)} Mbit/s` : '—';
    draw('cpu-chart', charts[0], total); draw('ram-chart', charts[1], row => row.used == null ? NaN : row.used / 1024); draw('network-chart', charts[2], row => row.received == null ? NaN : row.received / 1000);
    const complete = !!cpu && !!ram && !!network;
    $('data-error').hidden = complete; $('data-error').textContent = 'Some resource metrics are unavailable. Service checks are shown separately.';
    lastGood = Date.now(); $('updated').textContent = 'Checked ' + new Date((status.value as Status).timestamp * 1000).toLocaleTimeString('en-GB');
  } catch {
    unavailable(); $('data-error').hidden = false; $('data-error').textContent = 'Monitoring is unavailable or outdated. Check the collector or your connection.'; $('updated').textContent = 'Unavailable';
  } finally { busy = false; $<HTMLButtonElement>('refresh').disabled = false; }
}
$('refresh').addEventListener('click', () => void refresh());
$('sign-out').addEventListener('click', async () => {
  $<HTMLButtonElement>('sign-out').disabled = true;
  try {
    const session = await get<Session>('/auth/session');
    const result = await fetch('/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf }, body: '{}' });
    if (!result.ok) throw new Error();
    location.replace('/login?reason=signed-out');
  } catch { $('data-error').hidden = false; $('data-error').textContent = 'Sign out failed. Try again.'; $<HTMLButtonElement>('sign-out').disabled = false; }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (Date.now() - lastGood > 180000) unavailable(); void refresh(); } });
addEventListener('pageshow', () => void refresh());
setInterval(() => void refresh(), 15000); void refresh();
export {};
