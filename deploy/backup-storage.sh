#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
config="deploy/.production.config"
if [ ! -f "$config" ]; then echo "Missing $config" >&2; exit 1; fi
backup_dir="${STARTER_BACKUP_DIR:-/var/backups/starter}"
umask 077
mkdir -p "$backup_dir"
file="starter-images-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
docker run --rm \
  --mount type=volume,source=starter_s3-data,target=/data,readonly \
  --mount "type=bind,source=$backup_dir,target=/backup" \
  alpine:3.21 tar -czf "/backup/$file" -C /data .
echo "Object storage backup created: $backup_dir/$file"
