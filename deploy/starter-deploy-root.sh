#!/usr/bin/env bash
# Installed root-owned as /usr/local/sbin/starter-deploy. Never run with bash -x.
set -Eeuo pipefail
umask 077
exec 3>&1 4>&2

[[ "$EUID" -eq 0 ]] || { echo "Run the root-owned starter-deploy helper through sudo." >&2; exit 1; }
app_dir=/srv/starter/app
config=/etc/starter/production.config
state_dir=/var/lib/starter
backup_root=/var/backups/starter
image_repository=ghcr.io/your-org/admin-starter
image_tag="${1:-}"
if [[ "$image_tag" != --backup && ! "$image_tag" =~ ^[a-f0-9]{40}$ ]]; then
  echo "Usage: starter-deploy <full-lowercase-git-sha> | --backup" >&2
  exit 1
fi
[[ -f "$config" ]] || { echo "Missing protected production config." >&2; exit 1; }
exec 9>/var/lock/starter-deploy.lock
flock -w 300 9 || { echo "Starter maintenance lock timed out." >&2; exit 1; }
install -d -m 0700 "$state_dir" "$backup_root"
cd "$app_dir"
set -a
# shellcheck disable=SC1090
. "$config"
set +a
: "${PRIMARY_DOMAIN:?Missing PRIMARY_DOMAIN}"
: "${PUBLIC_ORIGIN:?Missing PUBLIC_ORIGIN}"

compose() {
  docker compose --env-file "$config" -f compose.yaml -f compose.prod.yaml "$@"
}
health() {
  local attempt
  for attempt in $(seq 1 30); do
    if curl --fail --silent --show-error --connect-timeout 5 --max-time 10 \
      --resolve "${PRIMARY_DOMAIN}:443:127.0.0.1" "$PUBLIC_ORIGIN/api/v1/health" >/dev/null \
      && curl --fail --silent --show-error --connect-timeout 5 --max-time 10 \
      --resolve "${PRIMARY_DOMAIN}:443:127.0.0.1" "$PUBLIC_ORIGIN/" >/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}
load_release() {
  if [[ -f "$state_dir/release.config" ]]; then
    set -a
    . "$state_dir/release.config"
    set +a
  fi
}
current_sha() {
  if [[ -f "$state_dir/deployed-sha" ]]; then cat "$state_dir/deployed-sha"; else echo bootstrap; fi
}

writes_stopped=0
release_changed=0
snapshot_dir=''
registry_config=''
rollback() {
  local checkpoint
  checkpoint=$(readlink -f "$backup_root/last-success")
  [[ "$checkpoint" == "$backup_root"/.snapshot-* && -d "$checkpoint" ]] || return 1
  (cd "$checkpoint" && sha256sum --check SHA256SUMS) || return 1
  echo "Restoring the last successful release, database and object storage."
  # Fixed project container names also work if the candidate Compose file is invalid.
  docker stop starter-nginx-1 starter-portal-1 starter-backend-1 starter-s3-1 || return 1
  tar -xzf "$checkpoint/runtime.tar.gz" -C "$app_dir" || return 1
  install -o root -g root -m 0600 "$checkpoint/production.config" "$config" || return 1
  set -a
  . "$config"
  . "$checkpoint/release.config"
  set +a
  compose up -d --wait --wait-timeout 120 --no-build --pull never postgres || return 1
  compose exec -T postgres psql -U starter -d postgres -v ON_ERROR_STOP=1 -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'starter' AND pid <> pg_backend_pid();" >/dev/null || return 1
  compose exec -T postgres dropdb -U starter --if-exists starter || return 1
  compose exec -T postgres createdb -U starter -O starter starter || return 1
  compose exec -T postgres pg_restore --exit-on-error --no-owner --no-acl -U starter -d starter < "$checkpoint/database.dump" || return 1
  docker run --rm --network none \
    --mount type=volume,source=starter_s3-data,target=/data \
    --mount "type=bind,source=$checkpoint,target=/backup,readonly" \
    alpine:3.21 sh -ec 'find /data -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +; tar -xzf /backup/storage.tar.gz -C /data' || return 1
  compose up -d --wait --wait-timeout 120 --force-recreate --no-build --pull never s3 backend portal || return 1
  compose run --rm --no-deps --pull never nginx nginx -t || return 1
  compose up -d --force-recreate --no-build --pull never nginx || return 1
  health || return 1
  cp "$checkpoint/release.config" "$state_dir/release.config" || return 1
  cp "$checkpoint/release-sha" "$state_dir/deployed-sha" || return 1
  writes_stopped=0
  echo "Rollback verified; the failed deployment remains failed in CI."
}
cleanup() {
  local status=$?
  trap - EXIT
  # A failed pg_dump may leave the EXIT trap's stdout redirected into its dump.
  exec 1>&3 2>&4
  if [[ "$status" -ne 0 ]]; then
    if [[ "$release_changed" -eq 1 ]]; then
      if ! rollback; then
        echo "CRITICAL: automatic rollback failed. Preserve last-success and inspect the VPS." >&2
      fi
    elif [[ "$writes_stopped" -eq 1 ]]; then
      compose start s3 backend || echo "CRITICAL: failed to resume application after backup failure." >&2
    fi
  fi
  if [[ -n "$registry_config" ]]; then
    docker logout ghcr.io >/dev/null 2>&1 || true
    rm -f "$registry_config/config.json"
    rmdir "$registry_config" || true
  fi
  # Never remove the published checkpoint, even when a snapshot fails midway.
  if [[ -n "$snapshot_dir" && -d "$snapshot_dir" ]]; then
    if [[ "$(readlink -f "$backup_root/last-success" 2>/dev/null || true)" != "$snapshot_dir" ]]; then
      rm -rf -- "$snapshot_dir"
    fi
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' HUP TERM

snapshot() {
  local sha="$1" resume="${2:-yes}" previous='' service id pin
  snapshot_dir=$(mktemp -d "$backup_root/.snapshot-XXXXXXXX")
  for service in postgres backend s3; do
    [[ -n "$(compose ps --status running -q "$service")" ]] || { echo "Cannot checkpoint: $service is stopped." >&2; return 1; }
  done
  for service in backend portal; do
    id=$(docker inspect --format '{{.Image}}' "starter-$service-1")
    [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
    pin="starter-checkpoint-$service:${id#sha256:}"
    docker image tag "$id" "$pin"
    printf '%s_IMAGE=%s\n' "$(printf '%s' "$service" | tr '[:lower:]' '[:upper:]')" "$pin" >> "$snapshot_dir/release.config"
  done
  printf 'NEXT_DEPLOYMENT_ID=%s\n' "$sha" >> "$snapshot_dir/release.config"
  printf '%s\n' "$sha" > "$snapshot_dir/release-sha"
  cp "$config" "$snapshot_dir/production.config"
  tar -czf "$snapshot_dir/runtime.tar.gz" -C "$app_dir" compose.yaml compose.prod.yaml deploy
  writes_stopped=1
  compose stop backend s3
  compose exec -T postgres pg_dump --no-owner --no-acl -Fc -U starter starter > "$snapshot_dir/database.dump"
  docker run --rm --network none \
    --mount type=volume,source=starter_s3-data,target=/data,readonly \
    --mount "type=bind,source=$snapshot_dir,target=/backup" \
    alpine:3.21 tar -czf /backup/storage.tar.gz -C /data .
  (cd "$snapshot_dir" && sha256sum database.dump storage.tar.gz runtime.tar.gz production.config release.config release-sha > SHA256SUMS)
  # Check the dump's structure before replacing the only recovery point.
  compose exec -T postgres pg_restore --list < "$snapshot_dir/database.dump" >/dev/null
  if [[ "$resume" == yes ]]; then
    compose start s3 backend
    writes_stopped=0
    health
  fi
  if [[ -L "$backup_root/last-success" ]]; then previous=$(readlink -f "$backup_root/last-success"); fi
  ln -s "$(basename "$snapshot_dir")" "$backup_root/.last-success-next"
  mv -Tf "$backup_root/.last-success-next" "$backup_root/last-success"
  snapshot_dir=''
  if [[ "$previous" == "$backup_root"/.snapshot-* && -d "$previous" ]]; then
    rm -rf -- "$previous"
  fi
  echo "Single checkpoint saved for $sha."
}

load_release
if [[ "$image_tag" == --backup ]]; then
  health
  snapshot "$(current_sha)"
  exit 0
fi

incoming="/srv/starter/releases/$image_tag"
for file in compose.yaml compose.prod.yaml deploy/nginx/production.conf.template; do
  [[ -f "$incoming/$file" && ! -L "$incoming/$file" ]] || { echo "Missing staged runtime: $file" >&2; exit 1; }
done
# Pull before interrupting the currently healthy release.
IFS= read -r ghcr_token
[[ -n "$ghcr_token" ]] || { echo "Missing GHCR token on stdin." >&2; exit 1; }
registry_config=$(mktemp -d /run/starter-docker.XXXXXX)
export DOCKER_CONFIG="$registry_config"
printf '%s' "$ghcr_token" | docker login ghcr.io -u your-org --password-stdin >/dev/null
unset ghcr_token
docker pull "$image_repository-backend:$image_tag"
docker pull "$image_repository-portal:$image_tag"
health
snapshot "$(current_sha)" no
release_changed=1
# Incoming files are installed only while holding the same lock as backups.
rsync -a "$incoming/" "$app_dir/"
export BACKEND_IMAGE="$image_repository-backend:$image_tag"
export PORTAL_IMAGE="$image_repository-portal:$image_tag"
export NEXT_DEPLOYMENT_ID="$image_tag"
compose config --quiet
compose start s3
compose run --rm --no-deps --pull never backend pnpm db:deploy
compose up -d --wait --wait-timeout 120 --no-build --pull never postgres s3 backend portal
compose run --rm --no-deps --pull never nginx nginx -t
compose up -d --force-recreate --no-build --pull never nginx
compose exec -T nginx nginx -t
writes_stopped=0
health
# Publish the new recovery point only after application and backup checks succeed.
snapshot "$image_tag"
cp "$backup_root/last-success/release.config" "$state_dir/release.config"
printf '%s\n' "$image_tag" > "$state_dir/deployed-sha"
release_changed=0
echo "Deployed $image_tag; last-success is the only retained checkpoint."
