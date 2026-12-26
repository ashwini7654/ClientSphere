#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

OUT_FILE="${BACKUP_DIR}/clientsphere_${TIMESTAMP}.sql.gz"
echo "Creating PostgreSQL backup at ${OUT_FILE}..."
docker exec clientsphere-postgres pg_dump -U "${POSTGRES_USER:-clientsphere}" "${POSTGRES_DB:-clientsphere}" | gzip > "$OUT_FILE"
echo "Backup complete: ${OUT_FILE}"
