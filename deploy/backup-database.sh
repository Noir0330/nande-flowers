#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
config="deploy/.production.config"
backup_dir="${STARTER_BACKUP_DIR:-/var/backups/starter}"
umask 077
mkdir -p "$backup_dir"
file="$backup_dir/starter-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
docker compose --env-file "$config" -f compose.yaml -f compose.prod.yaml exec -T postgres pg_dump --no-owner --no-acl -U starter starter | gzip > "$file"
echo "Database backup created: $file"
