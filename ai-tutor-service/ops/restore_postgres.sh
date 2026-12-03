#!/usr/bin/env sh
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-dump-file> [DATABASE_URL]" >&2
  exit 1
fi

DUMP_FILE="$1"
TARGET_DB="${2:-${DATABASE_URL:-}}"

if [ -z "${TARGET_DB}" ]; then
  echo "ERROR: DATABASE_URL must be provided." >&2
  exit 1
fi

if [ -f "${DUMP_FILE}.sha256" ]; then
  sha256sum -c "${DUMP_FILE}.sha256"
fi

echo "[postgres-restore] Restoring ${DUMP_FILE}..."
pg_restore --clean --if-exists --no-owner --no-privileges -d "${TARGET_DB}" "${DUMP_FILE}"
echo "[postgres-restore] Restore finished successfully."
