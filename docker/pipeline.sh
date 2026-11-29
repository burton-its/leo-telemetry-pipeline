#!/bin/sh
# Re-runs the one-shot stages (decode -> store) for each satellite on a timer.
# ingest runs as its own service and saves raw frames to data/leo.db; decode
# picks up every frame it hasn't processed yet, so nothing is missed between runs.
#
#   NORAD_IDS                  space-separated satellites (default: ISS)
#   PIPELINE_INTERVAL_SECONDS  pause between passes (default: 900 = 15 min)
set -u

IDS="${NORAD_IDS:-25544}"
INTERVAL="${PIPELINE_INTERVAL_SECONDS:-900}"

while true; do
  delay="$INTERVAL"
  for id in $IDS; do
    if [ ! -s "data/raw/$id.jsonl" ]; then
      echo "[pipeline] waiting for raw frames for NORAD $id"
      delay=15
      continue
    fi
    echo "[pipeline] decode + store for NORAD $id"
    python -m decode "$id" && python -m store "$id" \
      || echo "[pipeline] NORAD $id skipped (see message above)"
  done
  sleep "$delay"
done
