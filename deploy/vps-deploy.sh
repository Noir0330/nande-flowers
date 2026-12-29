#!/bin/sh
set -eu
if [ -f /var/lib/starter/deployed-sha ]; then
  echo "This VPS uses CI images. Deploy through GitHub Actions; do not rebuild local source." >&2
  exit 1
fi
cd "$(dirname "$0")/.."
config="deploy/.production.config"
export NEXT_DEPLOYMENT_ID="vps-$(date -u +%Y%m%d%H%M%S)"
if [ ! -f "$config" ]; then echo "Missing $config" >&2; exit 1; fi

compose() {
  docker compose --env-file "$config" -f compose.yaml -f compose.prod.yaml "$@"
}

wait_for_health() {
  attempts=0
  until curl --fail --silent --show-error "$PUBLIC_ORIGIN/api/v1/health"; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 30 ]; then
      echo "Production health check did not become ready: $PUBLIC_ORIGIN/api/v1/health" >&2
      return 1
    fi
    sleep 2
  done
}

set -a
. "./$config"
set +a
: "${PUBLIC_ORIGIN:?Set PUBLIC_ORIGIN in deploy/.production.config}"

compose build --pull backend portal
compose up -d --wait postgres s3
compose run --rm --no-deps backend pnpm db:deploy
compose up -d --wait backend portal
compose run --rm --no-deps nginx nginx -t
# Recreate Nginx so rendered templates and upstream container addresses are refreshed.
compose up -d --force-recreate nginx
compose exec -T nginx nginx -t
wait_for_health
