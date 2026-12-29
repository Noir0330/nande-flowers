#!/bin/sh
# Standalone expiry check; automatic renewal is handled by renew-certificates.sh.
set -eu
openssl x509 -in /etc/starter/tls/fullchain.pem -noout -checkend 2592000
echo "Active certificate is valid for at least 30 more days."
