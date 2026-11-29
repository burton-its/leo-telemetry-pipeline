"""Command-line entry point: python -m decode [NORAD_ID]

Reads every frame in the raw_frames table of data/leo.db that hasn't been
decoded yet (decoded_at IS NULL), decodes it through the registry, saves the
result to the frames table, then marks the raw frame as decoded. Every pending
frame produces one row in frames; filter on ok = 1 for clean rows.

Safe to re-run or interrupt: frames are only marked decoded after their
results are saved, and saving the same frame twice adds nothing.
"""

import logging
import sqlite3
import sys
from collections import Counter

from decode.registry import decode_frame, get_spec
from ingest import db as ingest_db
from store import db as store_db

ISS_NORAD_ID = 25544
BATCH_SIZE = 1000

logger = logging.getLogger(__name__)


def connect(path=store_db.DB_PATH) -> sqlite3.Connection:
    """Open leo.db with both the raw_frames (ingest) and frames (store) tables."""
    conn = ingest_db.connect(path)
    conn.executescript(store_db.SCHEMA)
    return conn


def run(conn: sqlite3.Connection, norad_id: int, batch_size: int = BATCH_SIZE) -> dict:
    """Decode all pending frames for one satellite. Returns a summary."""
    summary = {"total": 0, "ok": 0, "inserted": 0, "errors": Counter(), "types": Counter()}
    while True:
        pending = ingest_db.get_pending_frames(conn, norad_id, limit=batch_size)
        if not pending:
            break
        decoded = [decode_frame(frame) for _, frame in pending]
        inserted, _ = store_db.insert_decoded(conn, [d.to_dict() for d in decoded])
        ingest_db.mark_decoded(conn, [frame_id for frame_id, _ in pending])

        summary["total"] += len(decoded)
        summary["ok"] += sum(d.ok for d in decoded)
        summary["inserted"] += inserted
        summary["errors"].update(d.error for d in decoded if not d.ok)
        summary["types"].update(d.fields.get("packet_type") for d in decoded if d.ok)
    return summary


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    argv = sys.argv[1:] if argv is None else argv
    norad_id = int(argv[0]) if argv else ISS_NORAD_ID

    if get_spec(norad_id) is None:
        print(f"No decoder registered for NORAD {norad_id}. Add one in decode/registry.py.", file=sys.stderr)
        return 1

    conn = connect()
    try:
        s = run(conn, norad_id)
    finally:
        conn.close()

    if s["total"] == 0:
        print(f"No new frames to decode for NORAD {norad_id}.")
        return 0
    print(f"Decoded {s['ok']}/{s['total']} pending frames into {store_db.DB_PATH} "
          f"({s['inserted']} new rows)")
    for reason, count in s["errors"].most_common():
        print(f"  rejected x{count}: {reason}")
    for kind, count in s["types"].most_common():
        print(f"  {kind}: {count}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
