# Reusable deployment — lab хувилбар

Энэ directory нь Starter-ийн одоогийн production script-үүдийг өөрчлөхгүйгээр
тусдаа app namespace-тай portable bundle гаргана. Эхний adapter нь одоогийн
backend/portal, PostgreSQL, SeaweedFS, Nginx болон monitoring-ийн contract-ыг
ашигладаг. Өөр stack эсвэл өөр migration/health contract-тай repo-д adapter-ийг
тааруулах шаардлагатай; зөвхөн нэр солих нь бүх төрлийн app-д хангалтгүй.

Энэ starter дээр production deployment хараахан баталгаажаагүй. Өөрийн тусдаа
host/domain дээр deployment, TLS, backup/restore болон monitoring-ийг шалгана.
Эх project-ийн deployment түүхийг starter-ийн баталгаа гэж тооцохгүй.
[Validation notes](ACCEPTANCE.md).

Public initial issuance-ийн code path нь `init --public`-аар тусдаа нээгдэнэ;
энэ замыг live domain дээр одоогоор батлаагүй. Default lab init нь public ACME
дуудахгүй. Public monitoring нь existing `publish.py`-г ашиглана.

## Дөрвөн үндсэн команд

| Команд | Үүрэг |
|---|---|
| `bootstrap.sh` | Mac дээр portable bundle гаргах; Ubuntu дотор `--host` нь Docker/Compose, firewall, host tools бэлдэх |
| `init.sh` | Шинэ app-ийн protected config/secret, local TLS, DB/storage/app, migration/seed, анхны paired backup, timer |
| `deploy.sh` | SHA-tagged image release, migration, health check, paired checkpoint, failure recovery |
| `ops.sh` | Bundle check, monitoring install/collect, paired backup, explicit restore, Slack test |

`template.py`, `host.sh` нь дотоод helper. Export нь reviewed deployment болон
monitoring кодыг allowlist-аар авч namespace/domain/repository-г render хийнэ.
Monitoring login/session/CSRF, collector, alert retry болон UI-г шинээр зохиохгүй.
Manifest нь export дундаас өөрчлөгдсөн эсэхийг шалгана; cryptographic signature биш.

## Эхний bundle

Repo root дээр ажиллуулна. Backend-ийн locked dependencies суусан байх хэрэгтэй. Export хийхээс өмнө
`cd backend && pnpm install --frozen-lockfile` ажиллуулна:

```bash
bash deploy/template/bootstrap.sh \
  --output /tmp/deploy-lab-bundle \
  --app labdemo \
  --repository local/labdemo
bash deploy/template/ops.sh --bundle /tmp/deploy-lab-bundle check
```

Default domain `labdemo.test`. App identifier 3–20 lowercase үсэг/тоо байна.
`starter` app identifier болон Starter-ийн existing production hostname-уудыг export
болгохоос татгалзана. `lab.example.com` нь тусдаа host-д зориулж export хийж
болох цорын ганц Starter subdomain exception; production host guard хэвээр.
Энэ нь DNS record үүсгэх эсвэл existing VPS дээр суулгах үйлдэл биш.
Existing output-ийг overwrite хийхгүй; шинэ хувилбарыг шинэ directory руу гаргана.
Зэрэгцээ `<output>.tar.gz` архивыг manifest allowlist-аар автоматаар үүсгэнэ;
Mac-ийн `._` metadata файл оруулахгүй. VM рүү энэ архивыг хүргэж задлана.
Source `.env`, production config, certificate, key, data, Git auth-ийг bundle-д
оруулахгүй. UI assets-ийг bundle дотор TypeScript compiler-аар build хийнэ.

## Ubuntu lab

22.04 эсвэл 24.04 dedicated VM хэрэгтэй. Mac дээр Lima/VZ ашиглаж болно:

```bash
limactl start --name deploylab --cpus 2 --memory 4 --disk 30 \
  --vm-type vz --mount-none --containerd none \
  --port-forward 18080:80 --port-forward 18443:443 \
  --tty=false template:ubuntu-24.04
```

Home directory эсвэл production files-ийг VM рүү mount хийхгүй. Bundle болон
secret-гүй app image/source-ийг тусад нь хүргэнэ. VM дотор:

```bash
sudo bash /path/to/bundle/bootstrap.sh --host --ssh-port 22
sudo bash /path/to/bundle/init.sh --sha FULL_COMMIT_SHA
sudo bash /path/to/bundle/ops.sh install
```

`init`-ийн өмнө `ghcr.io/local/labdemo-backend:FULL_COMMIT_SHA` болон
`ghcr.io/local/labdemo-portal:FULL_COMMIT_SHA` images VM Docker-д байх ёстой.
Эсвэл `init --source /path/to/non-secret/source` нь тухайн repo-ийн Dockerfile-уудаар
build хийнэ. Build-д runtime-оос илүү memory/disk шаардагдаж болно.

`/etc/labdemo/production.config` нь `0600`, DB/storage/session болон admin password
автоматаар үүснэ. Admin email default `admin1@labdemo.test`, `admin2@labdemo.test`.
Monitoring нь тусдаа generated account; owner handoff нь
`/etc/labdemo/monitoring-login.json` (`0600`). Rerun нь эдгээрийг rotate хийхгүй.
Local certificate VM-ийн trust store-д орно; Mac-ийн trust store-г өөрчлөхгүй.
VM дотор `https://www.labdemo.test`, `https://monitoring.labdemo.test` ажиллана.
Mac-ийн forwarded port дээр browser login хийх origin/hostname setup тусдаа;
port-forward дангаараа full browser acceptance биш.

Host bootstrap нь Ubuntu-ийн Docker official apt repository ашигладаг:
https://docs.docker.com/engine/install/ubuntu/
`--ssh-port`-д бодит SSH портоо өгнө (default 22); тэр port болон 80/443 firewall rule нэмнэ. Docker public port нь UFW-г тойрдог тул database,
storage, Netdata public port нээхгүй. Existing Docker-г uninstall/reconfigure хийхгүй.
`/etc/starter/production.config` байгаа host дээр бүх host mutation татгалзана.
Тиймээс одоогийн Starter VPS дээр эцсийн trial хийхийн өмнө тусдаа VM эсвэл
өөрөөр бүрэн тусгаарласан trial хэрэгжилт, resource/port review шаардлагатай.

## External access — одоогоор optional

Owner өөрөө `backend/.env.deploy` үүсгэж болно. Үүнийг Git ignore хийдэг.
Файлын утгыг чат эсвэл command-line аргумент руу хуулж болохгүй.

```dotenv
GITHUB_TOKEN=
SMTP_PASSWORD=
MAIL_FROM=
TLS_EMAIL=
STARTER_SLACK_PRIMARY=
STARTER_SLACK_SECONDARY=
SEED_ADMIN_1_EMAIL=
SEED_ADMIN_2_EMAIL=

# Agent provisioning input; never copied into app runtime config
VPS_HOST=
VPS_USER=
VPS_PORT=22
VPS_SSH_PASSWORD=
VPS_SSH_KEY_PATH=
VPS_SSH_ALIAS=
VPS_SUDO_PASSWORD=
DEPLOY_DOMAIN=
DNS_PROVIDER=
DATA_ACCESS_EMAIL=
DATA_ACCESS_PASSWORD=
```

VPS/SSH/domain мэдээллийг мөн энэ файлд хадгална. `VPS_HOST` нь IP/hostname,
`VPS_USER` нь SSH user, `VPS_PORT` нь SSH port (хоосон бол provisioning үед 22).
`VPS_SSH_KEY_PATH` нь энэ Mac дээрх private key-ийн absolute path; key-ийн агуулгыг
бичихгүй. Existing SSH alias ашиглавал `VPS_SSH_ALIAS`-д нэрийг нь бичиж болно;
Password login зөвшөөрсөн VPS-д `VPS_SSH_PASSWORD`-д SSH user-ийн password бичээд
key path/alias-ийг хоосон үлдээж болно. Password, key, alias гурван аргын нэгийг
сонгоно. Password дахь `$`, `#`, quote нь shell code биш, literal data хэвээр уншигдана.
`VPS_SUDO_PASSWORD` зөвхөн sudo password
шаарддаг үед; passwordless sudo бол хоосон. `DEPLOY_DOMAIN` нь тусгаарласан trial-ийн
суурь domain (`https://`, path, `www.` нэмэхгүй); одоогийн adapter нь үүнээс
`www.<domain>` болон `monitoring.<domain>` үүсгэнэ. `DNS_PROVIDER` нь DNS удирддаг
үйлчилгээний нэр; API token/zone эрхийг provider тодорхой болсны дараа тохируулна.
`DATA_ACCESS_EMAIL`, `DATA_ACCESS_PASSWORD` нь owner-ийн өгсөн Datacom account-ийн
setup-only access. App/monitoring config болон GitHub secrets рүү хуулдаггүй;
эдгээрийг бөглөх нь DNS record өөрчлөх автомат үйлдэл үүсгэхгүй.

Эдгээр шинэ мөр нь агент provisioning хийхэд ашиглах input. Parser хүлээж авна,
харин init/ops нь SSH холбогдохгүй, key файлыг нээхгүй, bundle domain-ийг өөрчлөхгүй,
app runtime эсвэл notification config руу хуулдаггүй. Bundle-ийг гаргахдаа агент
`DEPLOY_DOMAIN`-ийг existing `--domain` аргументад тааруулна; existing Starter host
хамгаалалт хэвээр. Access файл бөглөх нь VPS дээр trial суулгасан гэсэн үг биш.

`SMTP_PASSWORD` хоосон бол Mailpit. Resend сонговол verified sender бүхий
`MAIL_FROM` мөн хэрэгтэй. Slack утга нь incoming webhook URL; bot token биш.
`STARTER_SLACK_*` гэдэг нь existing input convention бөгөөд destination namespace-г
Starter production руу заахгүй. `ops install --access /protected/input` үед тусдаа
`/etc/<app>-monitoring/notifications.json` (`0600`) руу орно. Collector timer
тохируулсан сувгаар confirmed failure/recovery мэдэгдэл явуулж эхэлнэ.

`GITHUB_TOKEN` нь GitHub setup-д зориулсан external access. Parser нэг access file-д
үүнийг зөвшөөрнө, харин init/ops нь app-ийн production.config болон monitoring
notifications руу хуулдаггүй. GitHub provisioning холболтыг дараагийн шатанд
тусад нь тохируулна; token хадгалсан нь CI setup дууссан гэсэн үг биш.

Одоо init/ops-д **нэг access file** өгч болно. Init нь SMTP/admin email-ийг,
ops нь Slack/monitoring email-ийг авна. Existing production.config-ийг init
дахин бөглөхгүй; credential rotation тусдаа ажиллагаа. GitHub token, SSH private
key-г backend runtime config-д хийхгүй. CI setup үед dedicated deploy identity
болон GitHub secrets-ийг тусад нь холбоно; энэ lab bundle CI-г идэвхжүүлэхгүй.

Bundle-ийн `examples/ci-cd.yml`, `examples/monitoring-availability.yml` нь одоогийн
reviewed workflow-ийн project namespace-тай, **идэвхгүй** хувилбарууд. Эдгээр нь
backend/portal/contracts гэсэн одоогийн repo contract-тай project-д зориулагдсан.
Target repo-д runtime файлуудыг ижил layout-аар байрлуулж, `--repository owner/name`
нь тухайн GitHub repo-тай таарсныг шалгасны дараа `.github/workflows/` руу оруулна.
`VPS_HOST`, `VPS_USER`, dedicated restricted SSH key/known_hosts, root helper-ийн
sudo permission болон `DEPLOY_ENABLED`/`MONITORING_ENABLED` gate-ийг access бэлэн
болох үед агент тохируулна. Standalone template repo дээр verification workflow ажилладаг; application deploy
workflow нь target project/host-ийг тохируулах хүртэл inactive example хэвээр.
Generated CI нь lowercase image repository болон optional `VPS_PORT` (default 22)-ийг
ашигладаг. Custom SSH port хэрэглэвэл GitHub variable болон host bootstrap-д ижил өгнө.

## Release ба recovery

Шинэ bundle болон шинэ SHA-tagged images-ийг бэлдээд:

```bash
sudo bash /path/to/new-bundle/deploy.sh --sha NEW_FULL_SHA --local-images
sudo bash /path/to/bundle/ops.sh backup
sudo bash /path/to/bundle/ops.sh restore --confirm-restore
sudo bash /path/to/bundle/ops.sh collect
sudo bash /path/to/bundle/ops.sh test-notification --send-test
```

Registry mode нь stdin-ээр GHCR token авч pull хийнэ; local mode нь өмнө load/build
хийсэн immutable SHA tags-ийг хэрэглэнэ. Deploy нь seed дахин ажиллуулахгүй.
Ганц `last-success` checkpoint нь DB, storage, config, runtime болон pinned app
images-ийг хамарна. Restore нь checkpoint-оос хойших lab бичилтийг орлоно.
Local image pins нь offsite backup биш; шинэ host restore/offsite багц тусдаа үлдсэн.
Website/API health дээр нэмээд authenticated S3 bucket readiness шалгана. Backup
resume-ийн дараа API түрүүлж ассан ч storage бэлэн болоогүй бол healthy гэж үзэхгүй.

Deploy/ops нь installed app identity (app/domain/repository/version)-тай таарахгүй
bundle-ийг ямар ч host command ажиллуулахаас өмнө хориглоно. Manual collection нь
systemd service-ээр timer-тэй зэрэгцэхгүй ажиллана.

Existing Starter release failure tests-ийг rendered namespace дээр дахин ажиллуулдаг.
Энэ нь VM дээрх бодит failure injection-ийг орлохгүй. Generated infrastructure image-үүд multi-platform registry digest-ээр pin хийгдсэн.
Host apt packages нь OS/vendor repository-ийн хувилбараар сууна; OS patch/version
review нь тусдаа operation. `template.py`-ийн `IMAGE_PINS`-ийг шинэчлэхдээ full lab
acceptance давтана. Digest pin нь security audit хийсэн гэсэн баталгаа биш.

## Дараагийн application repo-д хэрэглэх дараалал

1. Application repo-оос шинэ project гаргаж, хэрэггүй business module-уудтай нь
   холбоотой schema/migration, permission, API contract, navigation-ийг цэгцэлнэ.
   Backend/portal build, tests, migrations ногоон болсны дараа deployment-д орно.
2. Standalone template repo-оос шинэ app/domain/repository-тай bundle export хийнэ.
   Bundle нь app source агуулахгүй; Compose/deploy файлуудыг шинэ application
   repo-д review хийж нэгтгэнэ. Existing development Compose overlay-ийг тусад нь
   тааруулна. `examples/ci-cd.yml` нь application repo-д зориулсан workflow;
   template tooling repo дээр идэвхжүүлэхгүй.
3. Dedicated шинэ Ubuntu VPS-д host bootstrap (`--ssh-port` бодит port), initial
   images, protected access file, init-ийг бэлдэнэ. Init нь local image cache эсвэл
   `--source`-оор build хийсэн SHA-tagged image ашиглана. Private GHCR-аас анхны
   image-ийг init-ийн өмнө татна; token нь source/runtime config-д орохгүй.
4. Public init-ийн өмнө domain, `www.<domain>`, `monitoring.<domain>` DNS record,
   80/443 reachability, `TLS_EMAIL`-ийг шалгана. Website-д `init --public`, дараа нь
   `ops install` ашиглаж monitoring HTTPS-ийг батална. Resend сонговол verified
   sender ба key-ийг **анхны init-ээс өмнө** өгнө; existing config-ийг rerun rotate хийхгүй.
5. Initial setup-д owner SSH password ашиглаж болно. GitHub release-д тусдаа
   deployment SSH key/user, verified known_hosts, root-owned helper/sudo rule
   тохируулна. Тухайн application repo-д л `VPS_HOST`, `VPS_USER`, `VPS_PORT`,
   `VPS_SSH_PRIVATE_KEY`, `VPS_SSH_KNOWN_HOSTS` холбоно. Initial SHA, health,
   backup шалгасны дараа application workflow ба `DEPLOY_ENABLED`-ийг идэвхжүүлнэ.
6. GitHub-аас хоёр дахь release, HTTPS/auth/upload, monitoring alert/recovery,
   certificate renewal dry-run-ийг тусдаа trial host дээр батална. Production
   дээр зориудын failure/restore rehearsal хийхгүй.

## Validation

```bash
python3 -B -m unittest discover -s deploy/template/tests -v
python3 -B -m unittest discover -s deploy/tests -v
```

Exported `deploy/monitoring/tests`-ийг Linux Python дээр ажиллуулна. macOS system
Python 3.9-ийн `hashlib.scrypt` байхгүй нь known environment limitation.
Compose render tests нь Docker Compose CLI шаарддаг; daemon шаардлагагүй.

Dedicated lab дээр бодит data recovery rehearsal:

```bash
sudo python3 -B /path/to/lab_acceptance.py --bundle /path/to/bundle
```

`tests/lab_acceptance.py` нь generated admin login/refresh/logout, Prisma drift,
туршилтын DB row ба S3 object backup/restore, эвдэрсэн migration image-ийн recovery,
хоёр дахь release болон real SHA руу буцахыг шалгана. `b…b`, `c…c` SHA tags нь
зөвхөн rehearsal fixtures; Git commit биш. Зөвхөн isolated `.test` app дээр ажиллана.
`tests/monitoring_acceptance.py` нь app/systemd health, monitoring login/origin/logout,
live metrics болон Mailpit дахь password-reset delivery-г шалгана. Reboot хийсний
дараа дахин ажиллуулж startup acceptance-ийг батална. Existing collector-ийн
`container-restarted-*` event нь reboot-ийн дараа 10 минут хадгалагддаг.
