#!/usr/bin/env bash
# Keep the imported iTools certificate until renewal is needed, then use VPS HTTP-01.
set -Eeuo pipefail
umask 077
exec 3>&1 4>&2

[[ "$EUID" -eq 0 ]] || { echo "Run certificate maintenance as root." >&2; exit 1; }
mode="${1:---renew}"
case "$mode" in --renew|--dry-run) ;; *) echo "Usage: renew-certificates.sh [--dry-run]" >&2; exit 1 ;; esac
app_dir=/srv/starter/app
config=/etc/starter/production.config
tls_dir=/etc/starter/tls
cd "$app_dir"
exec 9>/var/lock/starter-deploy.lock
flock -w 300 9 || { echo "Starter maintenance lock timed out." >&2; exit 1; }
set -a
# shellcheck disable=SC1090
. "$config"
if [[ -f /var/lib/starter/release.config ]]; then . /var/lib/starter/release.config; fi
set +a
: "${PRIMARY_DOMAIN:?Missing PRIMARY_DOMAIN}"
: "${APEX_DOMAIN:?Missing APEX_DOMAIN}"
: "${TLS_EMAIL:?Missing TLS_EMAIL}"
: "${PUBLIC_ORIGIN:?Missing PUBLIC_ORIGIN}"
[[ -s "$tls_dir/fullchain.pem" && -s "$tls_dir/privkey.pem" ]] || {
  echo "Install the initial certificate before enabling renewal." >&2; exit 1;
}
compose() {
  docker compose --env-file "$config" -f compose.yaml -f compose.prod.yaml "$@"
}
certbot_args=(certonly --non-interactive --webroot --webroot-path /var/www/certbot
  --cert-name "$PRIMARY_DOMAIN" --email "$TLS_EMAIL" --agree-tos
  -d "$PRIMARY_DOMAIN" -d "$APEX_DOMAIN")
if [[ "$mode" == --dry-run ]]; then
  # Staging certificates must never be copied into the active TLS directory.
  compose run --rm --no-deps -T certbot "${certbot_args[@]}" --dry-run </dev/null
  echo "ACME dry run passed; active certificate was not changed."
  exit 0
fi
if openssl x509 -in "$tls_dir/fullchain.pem" -noout -checkend 2592000 >/dev/null; then
  echo "Active certificate has more than 30 days remaining; no renewal needed."
  exit 0
fi

# Respect Certbot's renewal window and reuse a newer managed certificate if available.
# Repeating this after a failed install does not repeatedly issue certificates.
compose run --rm --no-deps -T certbot "${certbot_args[@]}" --keep-until-expiring </dev/null
stage=$(mktemp -d "$tls_dir/.renew-XXXXXXXX")
installed=0
cleanup() {
  local status=$?
  trap - EXIT
  exec 1>&3 2>&4
  if [[ "$status" -ne 0 && "$installed" -eq 1 ]]; then
    cp "$stage/previous-fullchain.pem" "$tls_dir/fullchain.pem.restore"
    cp "$stage/previous-privkey.pem" "$tls_dir/privkey.pem.restore"
    mv -f "$tls_dir/fullchain.pem.restore" "$tls_dir/fullchain.pem"
    mv -f "$tls_dir/privkey.pem.restore" "$tls_dir/privkey.pem"
    if compose exec -T nginx nginx -t && compose exec -T nginx nginx -s reload; then
      echo "Restored the previous TLS certificate after a failed installation." >&2
    else
      echo "CRITICAL: previous files restored, but Nginx validation/reload failed." >&2
    fi
  fi
  rm -rf -- "$stage"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' HUP TERM

compose run --rm --no-deps -T --entrypoint sh --volume "$stage:/export" certbot -eu -c '
  umask 077
  for name in cert chain fullchain privkey; do
    cp "/etc/letsencrypt/live/$1/$name.pem" "/export/$name.pem"
  done
' sh "$PRIMARY_DOMAIN" </dev/null

# Validate the chain, names, expiry and matching key before touching active files.
for domain in "$PRIMARY_DOMAIN" "$APEX_DOMAIN"; do
  openssl verify -CAfile /etc/ssl/certs/ca-certificates.crt \
    -untrusted "$stage/chain.pem" -verify_hostname "$domain" "$stage/cert.pem"
done
openssl x509 -in "$stage/cert.pem" -noout -checkend 604800
openssl x509 -in "$stage/cert.pem" -pubkey -noout > "$stage/cert-public.pem"
openssl pkey -in "$stage/privkey.pem" -pubout > "$stage/key-public.pem"
cmp -s "$stage/cert-public.pem" "$stage/key-public.pem" || { echo "Certificate/key mismatch." >&2; exit 1; }
python3 - "$stage/cert.pem" "$tls_dir/fullchain.pem" <<'PY'
import ssl, subprocess, sys
def expires(path):
    value = subprocess.check_output(['openssl', 'x509', '-in', path, '-noout', '-enddate'], text=True)
    return ssl.cert_time_to_seconds(value.strip().split('=', 1)[1])
if expires(sys.argv[1]) < expires(sys.argv[2]):
    raise SystemExit('Refusing to replace the active certificate with an older certificate.')
PY
cat "$stage/cert.pem" "$stage/chain.pem" > "$stage/fullchain.pem"
if cmp -s "$stage/fullchain.pem" "$tls_dir/fullchain.pem" && cmp -s "$stage/privkey.pem" "$tls_dir/privkey.pem"; then
  echo "Certbot's active certificate is unchanged and remains valid."
  exit 0
fi
cp "$tls_dir/fullchain.pem" "$stage/previous-fullchain.pem"
cp "$tls_dir/privkey.pem" "$stage/previous-privkey.pem"
chmod 0600 "$stage/fullchain.pem" "$stage/privkey.pem"
installed=1
# Keep the bind-mounted directory inode stable; replace only the individual files.
mv -f "$stage/fullchain.pem" "$tls_dir/fullchain.pem"
mv -f "$stage/privkey.pem" "$tls_dir/privkey.pem"
compose exec -T nginx nginx -t
compose exec -T nginx nginx -s reload
expected=$(openssl x509 -in "$tls_dir/fullchain.pem" -noout -fingerprint -sha256)
verified=0
for attempt in $(seq 1 10); do
  served=$(timeout 10 openssl s_client -connect 127.0.0.1:443 -servername "$PRIMARY_DOMAIN" </dev/null 2>/dev/null |
    openssl x509 -noout -fingerprint -sha256) || served=''
  if [[ "$served" == "$expected" ]] && curl --fail --silent --show-error --connect-timeout 5 --max-time 10 \
    --resolve "${PRIMARY_DOMAIN}:443:127.0.0.1" "$PUBLIC_ORIGIN/api/v1/health" >/dev/null; then
    verified=1
    break
  fi
  sleep 2
done
[[ "$verified" -eq 1 ]] || { echo "Renewed TLS certificate did not pass the live HTTPS check." >&2; exit 1; }
installed=0
echo "Renewed certificate installed; Nginx reload and HTTPS verified."
