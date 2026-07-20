#!/bin/bash
# Simple Postgres backup script for production VPS
# Run via cron: 0 3 * * * /path/to/scripts/backup-db.sh

set -e

BACKUP_DIR="/var/backups/mergeecho"
DATE=$(date +%F_%H-%M-%S)
DB_CONTAINER="mergeecho-db-prod"
DB_USER="${POSTGRES_USER:-mergeecho}"
DB_NAME="${POSTGRES_DB:-mergeecho}"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Starting backup..."

docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_DIR/backup_$DATE.sql"

# Compress
gzip "$BACKUP_DIR/backup_$DATE.sql"

# Keep last 14 days
find "$BACKUP_DIR" -name "backup_*.sql.gz" -mtime +14 -delete

echo "[$(date)] Backup completed: backup_$DATE.sql.gz"

# Optional: Upload to S3 / external (uncomment and configure)
# aws s3 cp "$BACKUP_DIR/backup_$DATE.sql.gz" s3://your-bucket/backups/
