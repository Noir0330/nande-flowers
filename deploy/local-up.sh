#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
config="deploy/.local.config"
if [ ! -f "$config" ]; then
  umask 077
  cat > "$config" <<EOF
STARTER_DB_PASSWORD=$(openssl rand -hex 24)
STARTER_SESSION_SECRET=$(openssl rand -hex 48)
STARTER_S3_USER=starter$(openssl rand -hex 6)
STARTER_S3_PASSWORD=$(openssl rand -hex 24)
SEED_ADMIN_1_EMAIL=admin1@localhost.test
SEED_ADMIN_1_PASSWORD=$(openssl rand -hex 16)
SEED_ADMIN_2_EMAIL=admin2@localhost.test
SEED_ADMIN_2_PASSWORD=$(openssl rand -hex 16)
PUBLIC_ORIGIN=http://localhost:3100
COOKIE_SECURE=false
HTTP_BIND_PORT=3100
EOF
  echo "Created deploy/.local.config with private local credentials."
fi
HTTP_BIND_PORT="${HTTP_BIND_PORT:-3100}"
PUBLIC_ORIGIN="${PUBLIC_ORIGIN:-http://localhost:$HTTP_BIND_PORT}"
export HTTP_BIND_PORT PUBLIC_ORIGIN
export NEXT_DEPLOYMENT_ID="local-$(date +%Y%m%d%H%M%S)"
docker compose --env-file "$config" build backend portal
docker compose --env-file "$config" up -d --wait postgres s3 mailpit
docker compose --env-file "$config" run --rm --no-deps backend pnpm db:deploy
# Keep local platform roles, branches, and configured admin accounts available.
docker compose --env-file "$config" run --rm --no-deps backend pnpm db:seed
docker compose --env-file "$config" up -d --wait backend portal nginx
# Refresh service-name DNS after portal/backend containers are recreated.
docker compose --env-file "$config" restart nginx
docker compose --env-file "$config" ps
echo "Admin Starter: $PUBLIC_ORIGIN"
echo "Mailpit: http://localhost:8126"
