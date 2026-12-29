#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

config="deploy/.local.config"
migration_name="${1:-}"

if [ -z "$migration_name" ] || [ "$#" -ne 1 ]; then
  echo "Usage: sh deploy/dev-migrate.sh <migration-name>"
  exit 1
fi

case "$migration_name" in
  *[!a-zA-Z0-9_-]*)
    echo "Migration names may contain only letters, numbers, hyphens, and underscores."
    exit 1
    ;;
esac

if [ ! -f "$config" ]; then
  echo "Missing deploy/.local.config. Start dev mode first: sh deploy/dev.sh up"
  exit 1
fi

compose() {
  docker compose --env-file "$config" -f compose.yaml -f compose.dev.yaml "$@"
}

if [ "$(compose ps --status running --services backend)" != "backend" ]; then
  echo "The dev backend is not running. Start it first: sh deploy/dev.sh up"
  exit 1
fi

compose exec backend pnpm exec prisma migrate dev --name "$migration_name"
compose exec -T backend pnpm exec prisma generate

echo "Migration '$migration_name' was created and applied to the local database."
