"""Command-line entry point: python -m store [NORAD_ID]

Writes the dashboard JSON files for one satellite to data/export/ from the
frames table in data/leo.db. Decode fills that table (`python -m decode`).
"""

import logging
import sys

from store.db import DB_PATH, connect
from store.export import export_all

ISS_NORAD_ID = 25544


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    argv = sys.argv[1:] if argv is None else argv
    norad_id = int(argv[0]) if argv else ISS_NORAD_ID

    conn = connect()
    try:
        total = conn.execute("SELECT COUNT(*) FROM frames WHERE norad_id = ?", (norad_id,)).fetchone()[0]
        print(f"{total} decoded frames for NORAD {norad_id} in {DB_PATH}")
        for path in export_all(conn, norad_id):
            print(f"  wrote {path}")
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
