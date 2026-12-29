# Starter monitoring ажиллуулах заавар

**Төлөв (2026-12-10):** Production Ubuntu 22.04 дээр colored alert, 24 цагийн
reboot сануулга, conditional 04:00 Asia/Ulaanbaatar reboot timer суулгасан.
45 тест Linux/Python 3.12 болон VPS/Python 3.10 дээр pass; systemd calendar validation
pass; live collector failure/active
alert хоосон. Энэ өөрчлөлтийн хүрээнд production reboot, Slack-д гараар test message,
offsite backup/restore хийгээгүй. Дараагийн required reboot дээр бодит startup/recovery
acceptance-ийг нэмж баталгаажуулна. Өмнөх source rollback copy:
`/var/lib/starter-monitoring-private/rollbacks/20261210-reboot`.
VPS source нь workspace-тай hash-аар таарсан. GitHub Actions external notification
нь repository-ийн `alerts.py` хувилбарын өнгө/форматыг ашиглана.

WinU `2364823`-ийн тусдаа monitoring auth/session болон alert зохион байгуулалтаас
Starter-д тохируулсан. Application database/account-оос тусдаа байна.

## Бүтэц

```text
Browser → HTTPS monitoring.example.com
        → existing Docker Nginx → Unix socket → unprivileged dashboard service
                                             ├─ separate account/session SQLite
                                             ├─ sanitized status.json
                                             └─ allowlisted Netdata chart API (loopback)

root collector (minute timer)
  → fixed Docker inspect/stats, PostgreSQL connection count
  → homepage/API health, host memory/disk/inodes, TLS, systemd timers
  → existing local checkpoint timestamp (metadata only)
  → status receipt + confirmed failure/recovery → Slack

GitHub Actions (outside VPS, ten-minute schedule)
  → public homepage/API, dashboard/auth boundary, TLS → Slack
```

Netdata нь host дээр loopback `127.0.0.1:19999`; dashboard нь `/run/starter-monitoring/ui.sock`.
Public нэмэлт port байхгүй. Dashboard process Docker socket, production config,
DB credential эсвэл Slack webhook унших эрхгүй. Root collector нь fixed command-аар
сонгосон metadata уншина; `docker inspect` бүтэн Config/health-log output авахгүй.
DB query нь зөвхөн `pg_stat_activity` connection count; customer records уншихгүй.

UI нь CPU/RAM/network 15 минутын график, disk, container health/restarts/CPU/RAM,
release SHA, DB connection count, website TLS, timer, local checkpoint freshness,
alert төлөв харуулна. S3/Nginx-д Compose healthcheck байхгүй тул `Running only` гэж
ялгана; homepage/API probe нь Nginx/backend/PostgreSQL-ийг давхар шалгана. S3 data
write/read synthetic test хийгдэхгүй. HTTP rate/latency collector болон Netdata-ийн
бүх native dashboard view энэ эхний багцад ороогүй.

Status 180 секундээс хуучирвал unavailable; request fail үед өмнөх ногоон төлөвийг
үлдээхгүй. Login нь scrypt password hash, server-side session, Secure/HttpOnly/Strict
cookie, origin/CSRF check, login rate limit, 8 цагийн absolute/30 минутын idle expiry-тай.

Local alert: 2 дараалсан failure/recovery sample; үргэлжилсэн алдаа 15 минут тутам
давтагдана. Update-ийн reboot-required warning л 24 цаг тутам сануулна. Per-check
clock нь шинэ outage/escalation-ийг хойшлуулахгүй, өөр alert давтагдахад reboot
сануулгыг дагуулж явуулахгүй. Хуучин delivery state-ийн clock хадгалагдана.
Slack: 🔴 critical/outage, 🟠 warning (reboot required, container restart, Netdata
WARNING), 🟢 recovery, 🔵 planned maintenance. Netdata CRITICAL нь улаан хэвээр;
mixed alert-ийн хамгийн өндөр severity-г хэрэглэнэ. Өнгийн хажуугийн зурвас,
тэмдэг, text fallback хамт байна. Notification provider fail үед өөр сувгийг
орхихгүй, дараа нь retry хийнэ.
Deploy/backup maintenance lock авсан үед service-down/restart notification-ийг түр
дарана; host disk/memory/TLS alert хэвээр. Resource threshold нь эхний жишиг:
disk/inode free <20%, available RAM <15%; бусад CPU/resource alarm-ийг Netdata-аас авна.
72 цагийн бодит хэмжилтийн дараа threshold-ийг тохируулна.

### Шаардлагатай reboot-ийг 04:00-д хийх (opt-in)

```bash
sudo python3 -B install.py --enable-reboot
sudo python3 -B /usr/local/lib/starter-monitoring/reboot.py --check
sudo systemctl list-timers starter-monitoring-reboot.timer
```

`--enable-reboot` нь шаардлагатай reboot-ийг **04:00 Asia/Ulaanbaatar**-т хийх timer
идэвхжүүлнэ. Security update-ийн existing policy-г өөрчлөхгүй; APT automatic reboot-ийг
`/etc/apt/apt.conf.d/99-starter-reboot`-оор унтрааж зөвхөн энэ timer цагийг удирдана.
Timer нь persistent биш: VPS 04:00-д унтарсан бол дараа асмагц нөхөж reboot хийхгүй.
Энгийн `install.py` суулгалт reboot timer-ийг шинээр идэвхжүүлэхгүй, өмнөх opt-in-ийг
унтраахгүй. Шууд `systemctl start ...reboot.service` нь цаг хүлээлгүй apply хийх тул
туршилтад зөвхөн `reboot.py --check` ашиглана.

`/run/reboot-required` байхгүй бол юу ч хийхгүй. Reboot хийхийн өмнө 180 секундээс
шинэ website/API/all-container healthy төлөв, 26 цагийн доторх local checkpoint,
бусад failure байхгүйг шалгана. Deploy/backup/TLS shared lock эсвэл APT/dpkg package
lock эзэлсэн бол warning явуулаад дараагийн 04:00 хүртэл алгасана. Энэ нь local
checkpoint gate; offsite restore баталгаа биш. Health/backup gate fail бол warning
явуулаад дараагийн window-д дахин шалгана; deferral нь failed unit болж үлдэхгүй.
Харин script/reboot command өөрөө fail бол failed systemd unit monitoring-д харагдана.

Арчилгаа эхлэхэд цэнхэр notification явуулна. Root-only persistent reboot marker
нь boot ID өөрчлөгдсөнийг баталж, website/API/all-container хоёр дараалсан healthy
sample дээр recovery-г нэгтгэж явуулна; channel failure үед recovery дахин оролдоно.
Төлөвлөсөн reboot-ийн service-down/container-restart noise-г хүсэлтээс хойш дээд тал
нь 10 минут дарна; Netdata recent-reboot event-ийг зөвхөн тухайн boot-ийн эхний
sample-аас 10 минут дарна. Disk/memory/TLS/backup болон бусад Netdata alert хэвээр.
10 минутанд reboot болоогүй эсвэл service сэргэхгүй бол suppression дуусаж
`planned-reboot-recovery-failed` critical alert үүснэ. Unexpected reboot нь ердийн
alert хэвээр. Нэг VPS тул reboot-ийн хугацаанд public service түр тасарна; гаднах
monitor энэ үед бодит unavailability-г мэдэгдэж болно.

Унтраах: `sudo systemctl disable --now starter-monitoring-reboot.timer`.
Ингэхэд security update хэвээр, reboot гараар хийх горимд шилжинэ.

## 1. Repository validation ба build

Repository root дээр:

```bash
python3 -B deploy/monitoring/build.py
python3 -B deploy/monitoring/package.py
PYTHONPATH=deploy/monitoring python3 -B -m unittest discover -s deploy/monitoring/tests -v
docker compose --env-file deploy/production.config.example -f compose.yaml -f compose.prod.yaml config --quiet
```

Build нь backend-ийн locked TypeScript compiler ашиглана; `backend` dependencies
суусан байх ёстой. Шинэ npm/Python runtime dependency нэмээгүй. Mac system Python-д
`scrypt` байхгүй бол Python 3.12 Linux container ашиглана; tests нь temporary fixture,
fake account, local HTTP server ашигладаг. Production secret хэрэггүй.

## 2. Суулгахын өмнө

- Public dashboard hostname: `monitoring.example.com`; iTools A record
  `monitoring` → одоогийн Starter VPS public IP. IP-г owner-ийн VPS inventory-оос авна.
  Хуучин WWW/mail/SMTP DNS record-уудыг өөрчлөхгүй.
- Updated `compose.prod.yaml` ба `production.conf.template` production release-д
  ороод Nginx-ийн гурван нэмэлт read-only mount үүссэн байх. Empty directory үед
  monitoring vhost идэвхжихгүй; application deploy нь account provision хийхгүй.
- Тусдаа monitoring account email/password, TLS account email, Slack primary
  болон шаардлагатай secondary destination-ийг owner сонгоно.
- Ubuntu 22.04/24.04, root/sudo access, Docker болон outbound HTTPS хэрэгтэй.
- Root script-ийг code review/validation хийсэн хувилбараас ажиллуулна. WinU-ийн
  credential/config/database-ийг хуулж болохгүй.

Энэ repository-д commit/push автоматаар хийгдэхгүй. Private VPS access байхгүй
бол дараах командуудыг owner VPS terminal дээр ажиллуулна. Repo-ийн
`deploy/monitoring/` directory болон build output-ийг non-secret source хэлбэрээр
VPS-ийн staging folder руу хүргэнэ; source, `build/web`, `systemd` хамт байх ёстой.
`package.py`-ийн `build/starter-monitoring.tar.gz` ба `.sha256` файлыг ашиглаж болно:
зөвхөн explicit non-secret allowlist ордог. VPS дээр staging folder дотор
`sha256sum -c starter-monitoring.tar.gz.sha256`, дараа нь
`tar -xzf starter-monitoring.tar.gz` ажиллуулаад `monitoring/` дотор орно.

## 3. Host service суулгах

VPS дээр staged `deploy/monitoring/` directory дотор:

```bash
sudo bash install-netdata.sh
sudo python3 -B install.py
sudo python3 -B /usr/local/lib/starter-monitoring/provision-account.py
sudo systemctl enable --now starter-monitoring-ui.service
sudo systemctl start starter-monitoring-collect.service
```

Account password terminal-ийн hidden prompt-оор орно; argv/чат/log-д оруулахгүй.
`install.py` дахин ажиллахад account/password болон notifications/settings-ийг
дарж бичихгүй. `provision-account.py`-г дахин ажиллуулах нь owner-ийн password
rotation бөгөөд хуучин session-уудыг revoke хийнэ.

`install-netdata.sh` OS codename-д таарсан official stable package repository,
signing-key fingerprint шалгалт ашиглана. Pre-existing unmanaged Netdata config-ийг
дарж бичихээс татгалзана. Cap: 512 MiB RAM, CPUQuota 50%, 1 GiB/7 хоногийн metric
retention; энэ нь хэмжсэн consumption биш. Суулгасан package version ба бодит
RAM/CPU-г live acceptance дээр тэмдэглэнэ.

## 4. Domain ба HTTPS нээх

DNS зөв VPS рүү зааж, public 80/443 reachable болсны дараа:

```bash
sudo python3 -B /usr/local/lib/starter-monitoring/publish.py --publish --email OWNER_TLS_EMAIL
```

`OWNER_TLS_EMAIL`-ийг өөрийн TLS account email-ээр солино. Script нь shared deployment
lock авна, Compose mount болон UI socket health-ийг шалгана, тусдаа HTTP-01 vhost
үүсгээд Certbot certificate авна. Дараа нь HTTPS config-ийг `nginx -t` → reload →
local verified HTTPS `/login` шалгалтаар нээнэ. Application certificate-ийг солихгүй.

Certificate state: `/etc/starter/monitoring/letsencrypt`; ingress:
`/etc/starter/monitoring/nginx/dashboard.conf`. Monitoring-ийн тусдаа renewal timer
өдөрт хоёр удаа ажиллана. Failure үед өмнөх ingress config-ийг сэргээнэ; шинээр
гарсан Certbot state үлдэж болно. DNS/ACME failure-ийн үед main site config өөрчлөгдөхгүй.

## 5. Slack ба external checks

Owner VPS дээр `sudoedit /etc/starter-monitoring/notifications.json` ашиглан
`primary`, optional `secondary` утгад Slack incoming webhook URL-аа тавина.
Файл root-only `0600`; agent/chat/Git-д утгыг дамжуулахгүй.

Recipient-ийг тохирсны дараа owner-ийн explicit delivery test:

```bash
sudo python3 -B /usr/local/lib/starter-monitoring/test-notification.py --send-test
```

Test нь labelled failure/recovery message явуулна, application-ийг зогсоохгүй.
Local collector timer нь notification config тохирсон үед confirmed бодит алдаанд
мэдэгдэл явуулж эхэлнэ. Secondary хоосон бол ганц суваг ажиллана; хоёр сувгийн
acceptance-ийг хийсэн гэж тэмдэглэхгүй.

GitHub repository secrets: `STARTER_SLACK_PRIMARY`, optional `STARTER_SLACK_SECONDARY`.
Public dashboard ажиллаж, recipient бэлэн болсны дараа repository variable
`MONITORING_ENABLED=true` болгож `Starter external monitoring` workflow-г manual run хийнэ.
Variable байхгүй үед job ажиллахгүй. Scheduled Actions default `main` branch дээр
10 минут тутам; scheduling delay боломжтой, шуурхай SLA биш, runner allowance хэрэглэнэ.

External script нь 10 секундийн зайтай хоёр probe хийж persistent failure мэдэгдэнэ.
Дараагийн хоёр probe healthy бөгөөд өмнөх completed workflow failed байсан бол
recovery мэдэгдэнэ. External alert нь per-check persistent state биш, workflow
conclusion-д тулгуурласан overall recovery; local alert-ийн per-channel retry state-ээс ялгаатай.
Workflow/API өөрөө ажиллахгүй үед Slack delivery баталгаатай биш тул Actions failure
notification-ийг мөн хариуцагч хянана.

## 6. Acceptance ба өдөр тутмын команд

```bash
sudo systemctl status netdata starter-monitoring-ui.service starter-monitoring-collect.timer starter-monitoring-tls.timer
sudo journalctl -u starter-monitoring-collect.service -n 20 --no-pager
sudo journalctl -u starter-monitoring-tls.service -n 20 --no-pager
```

Acceptance:

1. Public `/login` 200, session-гүй `/auth/operations` ба `/metrics/cpu` 401.
2. Бодит login, live status/chart, logout, хуучин cookie 401; desktop/mobile харагдац.
3. Expected 5 container болон unavailable/stale төлөв; actual host resource usage.
4. Local primary/secondary test message, simulated failure/recovery test, external
   workflow failure/recovery delivery. Production service зориуд унагаахгүй.
5. Nginx/host дээр public 19999/DB/dashboard TCP port нээгдээгүйг шалгах.
6. Timer startup/reboot болон 72 цагийн observation-ийг progress дээр хөтлөх.

Dashboard ажиллахгүй бол main site-ийг өөрчлөхөөс өмнө UI service/socket, collector
receipt timestamp болон Netdata loopback health-ийг шалгана. Password reset нь
`provision-account.py`-ийн interactive rotation. Slack failure үед protected URL-ийг
хэвлэхгүй, local delivery test-ийн sanitized үр дүнг ашиглана.

Dashboard-ийг түр хаахдаа shared deploy lock дор зөвхөн root-managed `dashboard.conf`-ийг
`.disabled` extension рүү шилжүүлж `docker exec starter-nginx-1 nginx -t`, дараа нь
`docker exec starter-nginx-1 nginx -s reload` хийнэ. Энэ нь Slack collector-ийг унтраахгүй;
түдгэлзүүлэх шаардлагатай бол collector timer-ийг тусад нь зогсоож, GitHub
`MONITORING_ENABLED=false` болгоно. Account/data устгахгүй.

## Эх сурвалж

- [Netdata native packages](https://learn.netdata.cloud/docs/netdata-agent/installation/linux/native-linux-distribution-packages)
- [Netdata daemon configuration](https://learn.netdata.cloud/docs/netdata-agent/configuration/daemon)
- [Starter operations төлөвлөгөө](../../docs/deploy/operations-implementation.mn.md)

Бүрэн operations checklist нь progress-д хэвээр. HTTP detailed collectors зэрэг
үлдсэн хэмжилт эсвэл live acceptance хийгдээгүйг энэ UI бий болсноор дууссан гэж үзэхгүй.
