#!/bin/bash
# Database backup helper
#
# Production uses Neon (managed backups + PITR on paid plans).
# This script runs pg_dump from the production Compose backup service, so the
# host only needs Docker and never has to source the dotenv file in a shell.
#
# Local (self-hosted Postgres container, legacy):
#   POSTGRES_MODE=docker ./scripts/backup-db.sh
#
# Neon / any remote Postgres (reads .env.production by default):
#   ENV_FILE=/path/to/.env.production ./scripts/backup-db.sh
#
# Cron example (Neon dump):
#   0 3 * * * ENV_FILE=/path/to/mergeecho/.env.production /path/to/mergeecho/scripts/backup-db.sh

set -euo pipefail
umask 077

SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
PROJECT_ROOT=$(cd -- "$SCRIPT_DIR/.." && pwd)
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"
DATE=$(date +%F_%H-%M-%S)
MODE="${POSTGRES_MODE:-url}"
BACKUP_FILE="backup_$DATE.sql"

mkdir -p "$BACKUP_DIR"
OUT="$BACKUP_DIR/$BACKUP_FILE"

echo "[$(date)] Starting backup (mode=$MODE)..."

if [ "$MODE" = "docker" ]; then
  DB_CONTAINER="${DB_CONTAINER:-mergeecho-db-prod}"
  DB_USER="${POSTGRES_USER:-mergeecho}"
  DB_NAME="${POSTGRES_DB:-mergeecho}"
  trap 'rm -f "$OUT"' EXIT
  docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" > "$OUT"
  gzip "$OUT"
  trap - EXIT
else
  ENV_FILE="${ENV_FILE:-$PROJECT_ROOT/.env.production}"
  COMPOSE_FILE="${COMPOSE_FILE:-$PROJECT_ROOT/docker-compose.prod.yml}"

  if [ ! -f "$ENV_FILE" ]; then
    echo "ERROR: Production environment file not found: $ENV_FILE" >&2
    exit 1
  fi

  export PRODUCTION_ENV_FILE="$ENV_FILE"
  export BACKUP_DIR BACKUP_FILE
  export BACKUP_UID="${BACKUP_UID:-$(id -u)}"
  export BACKUP_GID="${BACKUP_GID:-$(id -g)}"

  docker compose \
    -f "$COMPOSE_FILE" \
    --env-file "$ENV_FILE" \
    --profile ops \
    run --rm backup
fi

if [ ! -s "$OUT.gz" ]; then
  echo "ERROR: Backup did not produce a non-empty file: $OUT.gz" >&2
  exit 1
fi

# Keep last 14 days
find "$BACKUP_DIR" -name "backup_*.sql.gz" -mtime +14 -delete

echo "[$(date)] Backup completed: backup_$DATE.sql.gz"

# Optional: upload offsite
# aws s3 cp "$BACKUP_DIR/backup_$DATE.sql.gz" s3://your-bucket/backups/
