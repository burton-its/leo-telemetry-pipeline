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

ISS_NORAD_ID = 25544

app = FastAPI(title="LEO Telemetry API")


@app.get("/api/get-tle-telemetry")
def get_tle_telemetry(ids: list[int] = Query(default=[ISS_NORAD_ID])):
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
def get_czml(ids: list[int] = Query(default=[ISS_NORAD_ID])):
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
            database_uri = f"{DB_PATH.resolve().as_uri()}?mode=ro"
            with closing(sqlite3.connect(database_uri, uri=True, timeout=5)) as conn:
                conn.row_factory = sqlite3.Row
                conn.execute("BEGIN")
                ready = conn.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name='frames'"
                ).fetchone() is not None
                tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master")}
                diagnostics = get_pipeline_diagnostics(conn, tables)
                if ready:
                    health = get_frame_statistics(conn)
                    observations = get_observations(conn)
                    positions = get_sender_positions(conn)
                    packet_types = get_packet_types(conn)
                    counts = get_reception_history(conn, start, end, bucket_size, counts)
        except sqlite3.Error as exc:
            logging.exception("Dashboard database read failed")
            raise HTTPException(status_code=503, detail="Database temporarily unavailable") from exc
    reception = []
    for index, count in enumerate(counts):
        bucket_end = start + (index + 1) * bucket_size
        reception.append({
            "start": datetime.fromtimestamp(bucket_end - bucket_size, timezone.utc).isoformat(),
            "end": datetime.fromtimestamp(bucket_end, timezone.utc).isoformat(),
            "count": count,
        })

    return {
        "updatedAt": now.isoformat(),
        "databaseReady": ready,
        "health": health,
        "observations": observations,
        "positions": positions,
        "packetTypes": packet_types,
        "diagnostics": diagnostics,
        "reception": reception,
        "historyHours": hours,
    }


def get_pipeline_diagnostics(conn, tables):
    diagnostics = {}
    if "raw_frames" in tables:
        diagnostics["rawFrames"] = conn.execute(
            "SELECT COUNT(*) FROM raw_frames WHERE norad_id = ?", (ISS_NORAD_ID,)
        ).fetchone()[0]
        diagnostics["pendingFrames"] = conn.execute(
            "SELECT COUNT(*) FROM raw_frames WHERE norad_id = ? AND decoded_at IS NULL",
            (ISS_NORAD_ID,)
        ).fetchone()[0]
    if "ingest_runs" in tables:
        latest_run = conn.execute("""
            SELECT * FROM ingest_runs
            WHERE norad_id = ?
            ORDER BY started_unix DESC, id DESC
            LIMIT 1
        """, (ISS_NORAD_ID,)).fetchone()
        diagnostics["lastRun"] = dict(latest_run) if latest_run else None
    return diagnostics


def get_frame_statistics(conn):
    row = conn.execute("""SELECT COUNT(*) AS total, COALESCE(SUM(ok), 0) AS decoded,
        COUNT(*) - COALESCE(SUM(ok), 0) AS rejected,
        COUNT(DISTINCT station_id) AS stations, MAX(ts) AS lastSeen
        FROM frames WHERE norad_id = ?""", (ISS_NORAD_ID,)).fetchone()
    health = dict(row)
    return health


def get_observations(conn):
    observations = []
    for row in conn.execute("""SELECT id, norad_id, ts, observer, station_id, raw_hex,
               ok, error, crc_ok, packet_type, fields
        FROM frames WHERE norad_id = ? ORDER BY ts_unix DESC, id DESC""", (ISS_NORAD_ID,)):
        crc_ok = row["crc_ok"]
        if crc_ok is not None:
            crc_ok = bool(crc_ok)

        observations.append({
            "id": str(row["id"]),
            "noradId": row["norad_id"],
            "satellite": "ISS",
            "timestamp": row["ts"],
            "station": row["observer"] or "Unknown",
            "stationId": row["station_id"],
            "frameHex": row["raw_hex"],
            "parseStatus": "parsed" if row["ok"] else "error",
            "error": row["error"],
            "crcOk": crc_ok,
            "packetType": row["packet_type"],
            "fields": json.loads(row["fields"]),
        })
    return observations


def get_sender_positions(conn):
    rows = conn.execute("""
        SELECT * FROM v_sender_positions
        WHERE norad_id = ? AND longitude IS NOT NULL
        ORDER BY ts_unix DESC
    """, (ISS_NORAD_ID,))
    return [dict(row) for row in rows]


def get_packet_types(conn):
    rows = conn.execute("""
        SELECT packet_type, n FROM v_packet_type_counts
        WHERE norad_id = ?
        ORDER BY n DESC
    """, (ISS_NORAD_ID,))
    return [dict(row) for row in rows]


def get_reception_history(conn, start, end, bucket_size, counts):
    query = """
        SELECT (ts_unix - ?) / ? AS bucket, COUNT(*) AS n
        FROM frames
        WHERE norad_id = ? AND ts_unix >= ? AND ts_unix < ?
        GROUP BY bucket
    """
    for row in conn.execute(query, (start, bucket_size, ISS_NORAD_ID, start, end)):
        counts[row["bucket"]] = row["n"]
    return counts
