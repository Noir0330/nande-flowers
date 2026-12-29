#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
config="deploy/.production.config"
export NEXT_DEPLOYMENT_ID="vps-$(date -u +%Y%m%d%H%M%S)"
if [ ! -f "$config" ]; then echo "Missing $config" >&2; exit 1; fi

boot() {
  docker compose --env-file "$config" -f compose.yaml -f compose.prod.bootstrap.yaml "$@"
}

prod() {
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
: "${TLS_EMAIL:?Set TLS_EMAIL in deploy/.production.config}"
: "${PRIMARY_DOMAIN:?Set PRIMARY_DOMAIN in deploy/.production.config}"
: "${APEX_DOMAIN:?Set APEX_DOMAIN in deploy/.production.config}"
: "${PUBLIC_ORIGIN:?Set PUBLIC_ORIGIN in deploy/.production.config}"
test -s /etc/starter/tls/fullchain.pem && test -s /etc/starter/tls/privkey.pem || {
  echo "Install the verified iTools certificate, chain and private key in /etc/starter/tls first." >&2
  exit 1
}

boot build --pull backend portal
boot up -d --wait postgres s3
boot run --rm --no-deps backend pnpm db:deploy
# Initial provisioning only. Later releases use vps-deploy.sh and never rerun the seed.
boot run --rm --no-deps backend pnpm db:seed
boot up -d --wait backend portal nginx
prod run --rm --no-deps nginx nginx -t
prod up -d --force-recreate nginx
prod exec -T nginx nginx -t
wait_for_health
