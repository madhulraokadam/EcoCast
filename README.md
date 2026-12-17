# EcoCast

EcoCast combines local weather, air quality, historical climate comparisons, and actions linked to three UN Sustainable Development Goals.

## Run locally

Use Python 3.11+ and Node.js 20.19+ (or 22.12+). All live environmental inputs use Open-Meteo public endpoints. The map uses OpenStreetMap tiles. Both require internet access.

Open a terminal at the repository root and start FastAPI:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open [EcoCast](http://127.0.0.1:5173). Vite proxies the API to port 8000. For a production build use `npm run build` in the frontend folder. Serve `frontend/dist` with a reverse proxy for `/api`, or set `VITE_API_BASE` (including `/api/v1`) at build time and set the comma-separated `ECOCAST_ORIGINS` environment variable on FastAPI to allow your deployment origin.

The default dashboard displays labeled illustrative Bengaluru values while connecting, or when all live services fail. It does not substitute sample data for cities selected by search or map. The front page reports upstream failures and can retry them.

## API and Postman

Import `postman_collection.json` into Postman. The default base URL is `http://127.0.0.1:8000`, with Bengaluru coordinates prefilled. [Swagger UI](http://127.0.0.1:8000/docs) provides interactive endpoint documentation. Upstream connectivity errors return HTTP 502; invalid coordinates, request fields, and prediction horizons return HTTP 422.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/v1/location/search?query=Bengaluru` | Geocoding with coordinates, region, country, timezone |
| GET | `/api/v1/weather/forecast?lat=12.9716&lon=77.5946` | Current weather, 7 days of hourly and daily forecasts, 30-day outlook |
| GET | `/api/v1/aqi/predict?lat=12.9716&lon=77.5946&hours=48` | US AQI, pollutant concentrations, and next-hour-through-48-hour estimates |
| GET | `/api/v1/aqi/rank?lat=12.9716&lon=77.5946&name=Bengaluru` | Current US AQI rank among tracked cities, highest AQI first |
| GET | `/api/v1/climate/trends?lat=12.9716&lon=77.5946` | 30 full years of climate comparisons, annual series and trend |
| GET | `/api/v1/climate/emissions/comparison?city=Bengaluru&lat=12.9716&lon=77.5946` | Climate TRACE urban-area and national CO₂ estimates for the latest common month |
| POST | `/api/v1/insights/recommendations` | Rules for health and weather guidance, with local SDG scores and micro-habits |
| GET | `/api/v1/news/weather?location=Bengaluru` | Up to six English-language weather headlines from Google News over the past week |

## Data and model training

Models fit on demand for each coordinate. No pretrained artifacts or paid keys are required for development.

- **Weather outlook.** The first seven days come from the Forecast API. Ridge regression fits seasonal harmonics to approximately four years of ERA5 daily mean temperature and log-transformed precipitation. Forecast days 8–30 extend the seasonal trend, with a decaying temperature adjustment derived from the end of the seven-day forecast. The outlook is an exploratory seasonal estimate. The seven-day forecast remains available when archive inputs fail.
- **AQI outlook.** A scikit-learn Random Forest trains on up to 14 days of aligned UTC Open-Meteo weather and CAMS archived AQI estimates. Features are temperature, humidity, wind, precipitation, cyclic hour, and four pollutant concentrations lagged by 1 and 24 hours. Training targets precede the forecast origin. Future pollutant lags, where applicable, are CAMS model estimates. Missing features or insufficient training history fall back to the CAMS AQI forecast with the source reported per hour. Current AQI is also a CAMS estimate. Accuracy against local monitoring stations has not been established.
- **Climate.** ERA5 daily mean temperatures and precipitation totals are aggregated into comparable calendar-month averages across the oldest 11 and newest 10 complete years in a 30-year window. The annual temperature anomaly uses the historical seasonal baseline. Linear regression over yearly anomalies gives the trend in degrees Celsius per decade. Climate Shift uses NASA POWER daily data when the Open-Meteo archive fails, labels the source, and caches successful comparisons for an hour.
- **Recommendations.** Weather rules use local conditions, including peak UV and a humidity-based heat heuristic. Air guidance considers the current estimate and up to the next 12 modeled hours. The app's impact scores are illustrative 0–100 heuristics, and missing inputs can leave a score unavailable.

Sources include [Open-Meteo Forecast](https://open-meteo.com/en/docs), [Air Quality](https://open-meteo.com/en/docs/air-quality-api), [Historical Weather](https://open-meteo.com/en/docs/historical-weather-api), [Geocoding](https://open-meteo.com/en/docs/geocoding-api), [AirNow particle pollution guidance](https://www.airnow.gov/publications/air-quality-index/air-quality-guide-for-particle-pollution/), and the [UN Sustainable Development Goals](https://sdgs.un.org/goals).

## Supabase climate cache

To enable persistent caching, apply `supabase/migrations/202612150001_climate_cache.sql` in your Supabase project's SQL Editor. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as environment variables in the backend process, then restart FastAPI. A legacy `SUPABASE_SERVICE_ROLE_KEY` is also supported. Keep the key on the server. Without credentials, EcoCast uses its in-memory cache.

## Deploy on Render

Extract the deployment ZIP and push the contents of the EcoCast folder to a Git repository so that render.yaml and Dockerfile are at the repository root. In the Render dashboard, choose New > Blueprint and connect that repository. The Blueprint creates one Docker web service for the dashboard and API. Share the service's public onrender.com URL after the deploy finishes. The free service may take a moment to wake up after inactivity.

On another host, build the root Dockerfile and run it as a web service. Keep the
default container start command and route the public domain to its HTTP port.
After deploy, open `/healthz` on the public domain for the service health and
`/api/v1/weather/forecast?lat=12.9716&lon=77.5946&include_outlook=false` for a
live forecast check. Both should return JSON. If the forecast returns 502 or 503,
check the service logs for Open-Meteo connection failures or rate limiting.

### Email and password sign-in

In your Supabase project, enable the Email provider under Authentication. Add your
local preview origin and public Render URL to the allowed redirect URLs, and set
the public Render URL as the Site URL for production confirmation emails.

Set these values in the Render service's **Environment** settings, or export
them before starting FastAPI for local development:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PROJECT_KEY
```

Restart the backend after setting the values. The browser reads the public
configuration from `/api/v1/auth/config` at runtime. Existing Render runtime
variables named `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` also work.
Use the browser-safe publishable key. The existing backend Supabase credentials
are separate.

Hindi and Kannada briefings use a matching browser voice when available.
Otherwise EcoCast loads [eSpeak NG compiled for WebAssembly](https://github.com/ianmarmour/espeak-ng.js/tree/v1.0.2)
on demand to generate the audio in the browser. The synthesizer is distributed
under GPL-3.0-or-later, with source in the linked project and
[upstream eSpeak NG](https://github.com/espeak-ng/espeak-ng).
