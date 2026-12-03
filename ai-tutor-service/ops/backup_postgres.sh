#!/usr/bin/env sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/educolink_ai_tutor_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"
echo "[postgres-backup] Starting pg_dump to ${OUT_FILE}..."
pg_dump -Fc --no-owner --no-privileges -f "${OUT_FILE}" "${DATABASE_URL}"

if [ -s "${OUT_FILE}" ]; then
  sha256sum "${OUT_FILE}" > "${OUT_FILE}.sha256"
  echo "[postgres-backup] Backup verified: ${OUT_FILE}"
else
  echo "[postgres-backup] ERROR: Backup file empty!" >&2
  exit 1
fi

find "${BACKUP_DIR}" -name "educolink_ai_tutor_*.dump*" -mtime +"${RETENTION_DAYS}" -delete
echo "[postgres-backup] Cleanup completed (retention: ${RETENTION_DAYS} days)."
