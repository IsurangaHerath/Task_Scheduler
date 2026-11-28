#!/bin/sh
set -e

PGDATA="${PGDATA:-/var/lib/postgresql/data}"
POSTGRES_USER="${POSTGRES_USER:-taskscheduler}"
POSTGRES_DB="${POSTGRES_DB:-taskscheduler}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-taskpass}"
export POSTGRES_USER POSTGRES_DB POSTGRES_PASSWORD

mkdir -p "$PGDATA" /run/postgresql
chown -R postgres:postgres "$PGDATA" /run/postgresql
chmod 700 "$PGDATA"

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "[entrypoint] Initializing PostgreSQL cluster in $PGDATA"
  PWFILE=/tmp/pgpass
  printf '%s' "$POSTGRES_PASSWORD" > "$PWFILE"
  chown postgres "$PWFILE"
  su-exec postgres initdb -D "$PGDATA" --username="$POSTGRES_USER" --pwfile="$PWFILE" \
    --auth-local=trust --auth-host=scram-sha-256 >/dev/null
  rm -f "$PWFILE"

  # Temporary start (unix socket only) to create the application database.
  su-exec postgres pg_ctl -D "$PGDATA" -w -o "-c listen_addresses='' -k /run/postgresql" start >/dev/null
  su-exec postgres createdb -h /run/postgresql -U "$POSTGRES_USER" "$POSTGRES_DB"
  su-exec postgres pg_ctl -D "$PGDATA" -w stop >/dev/null
  echo "[entrypoint] Database '$POSTGRES_DB' created"
fi

# Allow TCP connections from the Docker network (host port mapping) with password auth.
if ! grep -q "^host all all 0.0.0.0/0" "$PGDATA/pg_hba.conf"; then
  echo "host all all 0.0.0.0/0 scram-sha-256" >> "$PGDATA/pg_hba.conf"
fi

exec /usr/bin/supervisord -c /app/docker/supervisord.conf
