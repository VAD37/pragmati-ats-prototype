#!/bin/sh
# SQLite and bootstrap credentials are private to this container's temporary filesystem.
set -eu
umask 077
GF_SECURITY_ADMIN_PASSWORD=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
export GF_SECURITY_ADMIN_PASSWORD
(
  credentials=$(mktemp)
  trap 'rm -f "$credentials"' EXIT
  printf 'machine 127.0.0.1 login admin password %s\n' "$GF_SECURITY_ADMIN_PASSWORD" > "$credentials"
  api=http://127.0.0.1:3000/telemetry/api
  # The read-only dashboard definition may finish provisioning after the HTTP server starts.
  until curl -fsSo /dev/null --netrc-file "$credentials" "$api/dashboards/uid/ats-public" 2>/dev/null; do sleep 2; done
  curl --fail --silent --show-error -o /dev/null --netrc-file "$credentials" \
    -H 'Content-Type: application/json' --data-binary @/etc/ats/share.json "$api/dashboards/uid/ats-public/public-dashboards"
) &
exec /run.sh
