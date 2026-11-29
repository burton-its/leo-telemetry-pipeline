# LEO Satellite Dashboard

React/TypeScript frontend. Use the repository's Docker Compose quick start for the complete application at http://localhost:8080.

For development, run `npm install` and `npm run dev` here, run the globe Vite server on port 5174 and FastAPI on port 8000. Open http://localhost:5173. Vite proxies both the API and globe.

`GET /api/dashboard` returns database readiness, aggregate ISS frame counts, twelve reception buckets and the latest 30 frames. The dashboard refreshes every 30 seconds. Orbital predictions are displayed separately by the embedded Cesium globe.
