# leo-telemetry-pipeline

Pulls satellite telemetry from SatNOGS, decodes it, stores it in SQLite, and
shows satellite positions on a 3D globe. Currently tracking the ISS (NORAD 25544).

## Quick start (Docker)

Prerequisites: Docker Desktop, a SatNOGS DB API token, and a Cesium Ion token.

```bash
git clone https://github.com/burton-its/leo-telemetry-pipeline.git
cd leo-telemetry-pipeline
cp .env.example .env     # then fill in both tokens (for linxux/mac)
docker compose up --build
```

- Dashboard: http://localhost:8080
- Standalone globe: http://localhost:8080/globe/
- API: http://localhost:8000/api/get-tle-telemetry?ids=25544

Stop with Ctrl+C or `docker compose down`. Data lives in a Docker volume;
`docker compose down -v` also deletes it.

## Services

| Service | What it does |
|---|---|
| `ingest-iss` | Fetches ISS frames from SatNOGS every 15 minutes |
| `pipeline` | Runs decode, then store, on a timer |
| `api` | FastAPI serving reception statistics, telemetry and CZML |
| `web` | nginx serving the React dashboard and Cesium globe and proxying `/api` |

To track another satellite, copy the `ingest-iss` block in `docker-compose.yml`
(new name and NORAD ID) and add the ID to `NORAD_IDS` on the `pipeline` service.

## Deploying

See [DEPLOY.md](DEPLOY.md) for hosting on a single AWS EC2 instance.


## Dashboard

The dashboard refreshes stored ISS reception statistics every 30 seconds via `/api/dashboard`. The chart counts all stored frames in the last six hours; the table shows the latest 30. An empty database is normal until ingestion, decoding and storage have run. The embedded globe displays TLE-derived orbital predictions separately.

For local frontend development, run `npm install && npm run dev` in each of `dashboard` (5173) and `globe-tracker` (5174), with FastAPI on port 8000 and a Cesium token in `globe-tracker/.env`. Open http://localhost:5173. Docker Compose is the recommended full-stack setup.

### Dashboard workstation

The dashboard tracks ISS, Hubble, Tiangong and AO-7 using CelesTrak TLEs. Only ISS radio frames are currently ingested and decoded. Orbital values are calculated, not received spacecraft measurements. Expand a received frame to inspect the original bytes, AX.25 fields, APRS output and validation results. ISS logs omit the FCS, so CRC verification is not claimed. The optional APRS map layer shows historical sender reports, not receiver or satellite positions. Reception history counts processed records, not all RF activity. The diagnostics section distinguishes raw archive counts from processed counts.
