#!/bin/sh
# Start the container as root only to prepare the data directory, then run the
# command as the unprivileged "app" user. Hosts such as Railway mount volumes as
# root, which the app user can't write to without this step.
set -e

DATA_DIR=/app/data
SEED_DIR=/app/seed-data

# Tracked seed files (encyclopedia, Khmer fonts, KaTeX) are kept outside the data
# directory. Copy them in only when they are missing, so a mounted volume starts
# with them and existing user data is never overwritten.
if [ -d "$SEED_DIR" ]; then
  mkdir -p "$DATA_DIR"
  cp -rn "$SEED_DIR"/. "$DATA_DIR"/ 2>/dev/null || true
fi

if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown -R app:app "$DATA_DIR"
  exec setpriv --reuid=app --regid=app --init-groups "$@"
fi

exec "$@"
