#!/bin/sh
# Re-runs decode and store for each satellite on a timer.
# Decode reads pending frames directly from SQLite.

set -u

IDS="${NORAD_IDS:-25544}"
INTERVAL="${PIPELINE_INTERVAL_SECONDS:-900}"

while true; do
  for id in $IDS; do
    echo "[pipeline] decode + store for NORAD $id"
    python -m decode "$id" && python -m store "$id" \
      || echo "[pipeline] NORAD $id skipped (see message above)"
  done
  sleep "$INTERVAL"
done
