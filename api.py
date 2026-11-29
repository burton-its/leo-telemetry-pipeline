import logging
import json

import sqlite3
from contextlib import closing
from datetime import datetime, timezone

from store.db import DB_PATH

from fastapi import FastAPI, Query, HTTPException
from track.map_tle_telemetry import _tle_cache, map_tle_telemetry
from track.czml import generate_czml


logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(title="LEO Telemetry API")


@app.get("/api/get-tle-telemetry")
def get_tle_telemetry(ids: list[int] = Query(default=[25544])):
    """
    Get raw TLE data + current telemetry for a list of NORAD IDs.
    """

    results = []
    for norad_id in ids:
        telemetry = map_tle_telemetry(_tle_cache(norad_id))
        if telemetry is not None:
            row = telemetry._asdict()
            try:
                row["period_minutes"] = 1440 / float(row["line2"][52:63])
            except (ValueError, ZeroDivisionError):
                row["period_minutes"] = None
            results.append(row)
    return results


@app.get("/api/get-czml")
def get_czml(ids: list[int] = Query(default=[25544])):
    """
    Get CZML for a list of NORAD IDs.
    """

    return generate_czml(ids)


@app.get("/api/dashboard")
def get_dashboard(hours: int = 168):
    """ISS reception statistics and recent stored frames, not orbital predictions."""
    if hours not in (6, 24, 168, 720):
        raise HTTPException(status_code=422, detail="Unsupported reception range")
    now = datetime.now(timezone.utc)
    end = int(now.timestamp()) + 1
    start = end - hours * 3600
    bucket_size = {6: 1800, 24: 3600, 168: 86400, 720: 86400}[hours]
    counts = [0] * ((end - start) // bucket_size)
    positions, packet_types = [], []
    diagnostics = {}
    observations = []
    health = {"total": 0, "decoded": 0, "rejected": 0, "stations": 0, "lastSeen": None}
    ready = False
    if DB_PATH.exists():
        try:
            with closing(sqlite3.connect(f"{DB_PATH.resolve().as_uri()}?mode=ro", uri=True, timeout=5)) as conn:
                conn.row_factory = sqlite3.Row
                conn.execute("BEGIN")
                ready = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='frames'").fetchone() is not None
                tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master")}
                if "raw_frames" in tables:
                    diagnostics["rawFrames"] = conn.execute("SELECT COUNT(*) FROM raw_frames WHERE norad_id=25544").fetchone()[0]
                if "ingest_runs" in tables:
                    diagnostics["lastRun"] = next((dict(r) for r in conn.execute("SELECT * FROM ingest_runs WHERE norad_id=25544 ORDER BY started_unix DESC, id DESC LIMIT 1")), None)
                if ready:
                    row = conn.execute("""SELECT COUNT(*) AS total, COALESCE(SUM(ok), 0) AS decoded,
                        COUNT(*) - COALESCE(SUM(ok), 0) AS rejected,
                        COUNT(DISTINCT station_id) AS stations, MAX(ts) AS lastSeen
                        FROM frames WHERE norad_id = 25544""").fetchone()
                    health = dict(row)
                    for row in conn.execute("""SELECT id, norad_id, ts, observer, station_id, raw_hex, ok, error, crc_ok, packet_type, fields
                        FROM frames WHERE norad_id = 25544 ORDER BY ts_unix DESC, id DESC LIMIT 30"""):
                        observations.append({"id": str(row["id"]), "noradId": row["norad_id"],
                            "satellite": "ISS", "timestamp": row["ts"], "station": row["observer"] or "Unknown",
                            "stationId": row["station_id"], "frameHex": row["raw_hex"],
                            "parseStatus": "parsed" if row["ok"] else "error", "error": row["error"],
                            "crcOk": None if row["crc_ok"] is None else bool(row["crc_ok"]),
                            "packetType": row["packet_type"], "fields": json.loads(row["fields"])})
                    positions = [dict(r) for r in conn.execute("SELECT * FROM v_sender_positions WHERE norad_id=25544 AND longitude IS NOT NULL ORDER BY ts_unix DESC LIMIT 100")]
                    packet_types = [dict(r) for r in conn.execute("SELECT packet_type, n FROM v_packet_type_counts WHERE norad_id=25544 ORDER BY n DESC")]
                    for row in conn.execute("""SELECT (ts_unix - ?) / ? AS bucket, COUNT(*) AS n
                        FROM frames WHERE norad_id = 25544 AND ts_unix >= ? AND ts_unix < ? GROUP BY bucket""", (start, bucket_size, start, end)):
                        counts[row["bucket"]] = row["n"]
        except sqlite3.Error as exc:
            logging.exception("Dashboard database read failed")
            raise HTTPException(status_code=503, detail="Database temporarily unavailable") from exc
    return {"updatedAt": now.isoformat(), "databaseReady": ready, "health": health,
            "observations": observations, "positions": positions, "packetTypes": packet_types, "diagnostics": diagnostics, "reception": [
                {"end": datetime.fromtimestamp(start + (i + 1) * bucket_size, timezone.utc).isoformat(), "count": n}
                for i, n in enumerate(counts)]}
