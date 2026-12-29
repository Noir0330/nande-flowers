#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

config="deploy/.local.config"
dev_volumes="
starter-backend-dev-node-modules
starter-backend-contracts-dev-node-modules
starter-backend-contracts-dev-dist
starter-backend-prisma-dev-generated
starter-portal-dev-node-modules
starter-portal-dev-next
"

compose() {
  docker compose --env-file "$config" -f compose.yaml -f compose.dev.yaml "$@"
}

create_config() {
  if [ -f "$config" ]; then
    return
  fi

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
}

usage() {
  echo "Usage: sh deploy/dev.sh {up|down|clean}"
}

command="${1:-}"

case "$command" in
  up)
    create_config
    HTTP_BIND_PORT="${HTTP_BIND_PORT:-3100}"
    PUBLIC_ORIGIN="${PUBLIC_ORIGIN:-http://localhost:$HTTP_BIND_PORT}"
    export HTTP_BIND_PORT PUBLIC_ORIGIN

    compose up --build -d --wait
    # Keep local platform roles, branches, and configured admin accounts available.
    compose run --rm --no-deps backend pnpm db:seed
    # Refresh service-name DNS after portal/backend containers are recreated.
    compose restart nginx
    compose ps
    echo "Admin Starter dev: $PUBLIC_ORIGIN"
    echo "Mailpit: http://localhost:8126"
    ;;
  down)
    if [ ! -f "$config" ]; then
      echo "The dev stack is not configured. Nothing to stop."
      exit 0
    fi
    compose down
    ;;
  clean)
    if [ -f "$config" ]; then
      compose down --rmi local
    fi

    for volume in $dev_volumes; do
      if docker volume inspect "$volume" >/dev/null 2>&1; then
        docker volume rm "$volume"
      fi
    done
    echo "Removed dev containers, images, and caches. Local database and uploads were preserved."
    ;;
  *)
    usage
    exit 1
    ;;
esac
