#!/usr/bin/env bash
# Explicit host provisioning, not run during application releases.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }
. /etc/os-release
[[ $ID == ubuntu && ( $VERSION_CODENAME == jammy || $VERSION_CODENAME == noble ) ]] || {
  echo 'Supported: Ubuntu 22.04 or 24.04.' >&2; exit 1;
}
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends ca-certificates curl gnupg
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
curl --fail --silent --show-error --max-time 30 https://repository.netdata.cloud/netdatabot.gpg.key -o "$stage/key.asc"
fingerprint=$(gpg --show-keys --with-colons "$stage/key.asc" | awk -F: '$1 == "fpr" { print $10; exit }')
[[ $fingerprint == 6E155DC153906B73765A74A99DD4A74CECFA8F4F ]] || { echo 'Unexpected signing key.' >&2; exit 1; }
gpg --batch --yes --dearmor -o /usr/share/keyrings/starter-netdata.gpg "$stage/key.asc"
chmod 644 /usr/share/keyrings/starter-netdata.gpg
cat > /etc/apt/sources.list.d/starter-netdata.sources <<EOF
Types: deb
URIs: https://repository.netdata.cloud/repos/stable/ubuntu/
Suites: $VERSION_CODENAME/
Signed-By: /usr/share/keyrings/starter-netdata.gpg
Enabled: Yes
EOF
install -d -m 0755 /etc/netdata /etc/systemd/system/netdata.service.d
# Preserve pre-existing agent configuration; this installer owns only fresh Starter installations.
if [[ -s /etc/netdata/netdata.conf && ! -f /etc/netdata/.starter-managed ]]; then
  echo 'Existing Netdata configuration requires review before replacement.' >&2; exit 1
fi
cat > /etc/netdata/netdata.conf <<'EOF'
[global]
    update every = 5
[web]
    bind to = 127.0.0.1
    allow connections from = localhost 127.0.0.1 ::1
[db]
    mode = dbengine
    storage tiers = 1
    dbengine tier 0 retention size = 1024MiB
    dbengine tier 0 retention time = 7d
[ml]
    enabled = no
EOF
cat > /etc/netdata/cloud.conf <<'EOF'
[global]
    enabled = no
EOF
touch /etc/netdata/.starter-managed /etc/netdata/.opt-out-from-anonymous-statistics
cat > /etc/systemd/system/netdata.service.d/starter-budget.conf <<'EOF'
[Service]
MemoryHigh=448M
MemoryMax=512M
CPUQuota=50%
EOF
apt-get update -qq
apt-get install -y --no-install-recommends -o Dpkg::Options::=--force-confold netdata
systemctl daemon-reload
systemctl enable --now netdata
systemctl restart netdata
curl --fail --silent --show-error --max-time 10 http://127.0.0.1:19999/api/v1/info >/dev/null
echo 'Netdata installed; loopback only, 512 MiB memory cap.'
