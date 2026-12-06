# InfluxDB mobile dashboard

A small, mobile-first dashboard for home sensor data (temperature, humidity, pressure) stored in **InfluxDB 2.x**.

- **Overview**: one card per sensor with the current value, 1h change, 24h sparkline, 24h min/max and a stale-sensor warning
- **Sensor detail**: temperature, humidity and pressure history (6h / 24h / 7d / 30d)
- **Compare**: one metric across all rooms on a single chart

A Node/TypeScript backend (Fastify) is the only thing that talks to InfluxDB. The browser never sees the token.

```
Phone ──HTTP──> dashboard container :3000 ──Flux──> InfluxDB :8086
                 ├─ /          React UI (static)
                 └─ /api/*     JSON API
```

## 1. Create a read-only token

In the InfluxDB UI go to *Load Data → API Tokens → Generate API Token → Custom API Token* and grant **Read** on your sensor bucket only. Or from the CLI:

```sh
influx bucket list                       # find the bucket ID
influx auth create --org <org> --read-bucket <bucket-id> --description "mobile dashboard"
```

## 2. Configure

```sh
cp .env.example .env
# fill in INFLUX_URL, INFLUX_TOKEN, INFLUX_ORG, INFLUX_BUCKET
npm install
npm run inspect      # lists measurements, fields and tag values in the bucket
```

Use the `inspect` output to set `INFLUX_MEASUREMENT`, `SENSOR_TAG` (the tag that identifies a room/sensor) and `FIELDS`. The first field in `FIELDS` is the large number on each card. Optional settings:

| Variable | Purpose |
|---|---|
| `SENSOR_LABELS` | Friendly names, e.g. `{"lr":"Living room"}` |
| `FIELD_SCALE` | Value multipliers, e.g. `{"pressure":0.01}` if pressure is stored in Pa |
| `STALE_AFTER_MIN` | Minutes without data before a card shows "No data" (default 15) |
| `LATEST_LOOKBACK` | How far back to look for the latest value (default `30d`) |
| `CACHE_TTL_SEC` | Server-side query cache (default 30) |

## 3. Run with Docker Compose

```sh
docker compose up -d --build
```

Open `http://<server-ip>:3000` on your phone. In Safari use *Share → Add to Home Screen*, in Chrome *Add to Home screen*, and it opens like an app.

**Reaching InfluxDB from the container**

- InfluxDB on the host, or in a container that publishes port 8086: `INFLUX_URL=http://host.docker.internal:8086` (already mapped in `docker-compose.yml`).
- InfluxDB in Docker on its own network: uncomment the `networks` section in `docker-compose.yml`, set the network name (`docker network ls`), and use `INFLUX_URL=http://<influx-container-name>:8086`.

Check it: `curl http://localhost:3000/api/health` should return `{"ok":true,"influx":"pass",...}`.

Update after pulling changes: `docker compose up -d --build`.

To build on local machine:

`docker buildx build --platform linux/arm64 -t [app-name]:latest --load .`
`docker save [app-name]:latest | gzip | ssh [destination] 'gunzip | docker load'`

## Tailscale

With Tailscale installed on the server:

```sh
tailscale serve --bg 3000
```

The dashboard is then available over HTTPS at `https://<machine-name>.<tailnet>.ts.net` from any device on your tailnet. No app changes needed. The dashboard has no login of its own, so expose it only on your LAN and tailnet, never directly to the internet.

## Development

```sh
npm run dev        # API on :3000 (tsx watch) + Vite on :5173 with /api proxied
npm test           # server unit tests (Flux builders + response shaping)
npm run typecheck
npm run build      # web/dist + server/dist; `npm start` serves both on :3000
```

Layout:

```
shared/index.d.ts         API response types used by server and web
server/src/queries.ts     Flux query builders (parameters escaped via the client's flux tag)
server/src/shape.ts       pure functions: Flux rows → API responses
server/src/influx.ts      queries + caching per endpoint
server/src/routes/api.ts  HTTP routes + param validation
web/src/views/            Overview, SensorDetail, Compare
web/src/components/       SensorCard, Sparkline (SVG), TimeSeriesChart (uPlot), …
```

### API

| Endpoint | Description |
|---|---|
| `GET /api/health` | InfluxDB reachability |
| `GET /api/meta` | fields, sensors (id + label), ranges |
| `GET /api/overview` | per sensor: latest, 24h min/max, 1h delta, 24h sparkline |
| `GET /api/history?sensor=<id>&range=24h` | all fields of one sensor |
| `GET /api/compare?field=temperature&range=7d` | one field across all sensors |

`range` is one of `6h`, `24h`, `7d`, `30d`, downsampled with `aggregateWindow(mean)` to roughly 150–200 points.

