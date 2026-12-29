#!/usr/bin/env bash
# Dedicated Ubuntu lab/host only. Never remove or replace an existing Docker install.
set -Eeuo pipefail
[[ $EUID == 0 ]] || { echo 'Run through sudo.' >&2; exit 1; }
[[ ! -e /etc/starter/production.config ]] || { echo 'Existing Starter production host: provisioning refused.' >&2; exit 1; }
# Preserve the actual SSH port before enabling UFW, including socket-activated SSH.
ssh_port="${1:-22}"
[[ "$ssh_port" =~ ^[0-9]{1,5}$ ]] && (( 10#$ssh_port >= 1 && 10#$ssh_port <= 65535 )) || {
  echo 'SSH port must be between 1 and 65535.' >&2; exit 1;
}
. /etc/os-release
[[ $ID == ubuntu && ( $VERSION_ID == 22.04 || $VERSION_ID == 24.04 ) ]] || exit 1
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends ca-certificates curl openssl rsync python3 ufw
if ! command -v docker >/dev/null; then
  # https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository
  install -d -m 0755 /etc/apt/keyrings
  curl --fail --silent --show-error https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod 644 /etc/apt/keyrings/docker.asc
  cat > /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $VERSION_CODENAME
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
  apt-get update -qq
  apt-get install -y --no-install-recommends docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
docker compose version >/dev/null
systemctl enable --now docker
# Only these container ports are published by the generated Compose stack.
# Docker published ports bypass UFW; DB/storage remain on the private network.
ufw allow "$ssh_port/tcp"
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
