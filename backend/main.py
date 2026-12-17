"""EcoCast REST API."""
import asyncio
import logging
import os
from datetime import date, timedelta
from time import monotonic
from typing import Annotated
from urllib.parse import urlsplit

import httpx
from fastapi import BackgroundTasks, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .models import METEO, POLLUTANTS, climate_summary, outlook, predict_aqi, records

from .emissions import router as emissions_router
from .news import router as news_router
from .supabase_cache import read_climate, write_climate

app = FastAPI(title="EcoCast", version="1.0.0")
app.include_router(news_router)
app.include_router(emissions_router)
app.add_middleware(CORSMiddleware,
                   allow_origins=os.getenv("ECOCAST_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173").split(","),
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

PREFIX = "/api/v1"
FORECAST = "https://api.open-meteo.com/v1/forecast"
ARCHIVE = "https://archive-api.open-meteo.com/v1/archive"
AIR = "https://air-quality-api.open-meteo.com/v1/air-quality"
logger = logging.getLogger(__name__)
Lat = Annotated[float, Query(ge=-90, le=90)]
Lon = Annotated[float, Query(ge=-180, le=180)]


@app.get(PREFIX + "/auth/config", tags=["Authentication"])
def auth_config(response: Response):
    """Provide only the browser-safe Supabase configuration at runtime."""
    response.headers["Cache-Control"] = "no-store"
    url = (os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL", "")).strip().rstrip("/")
    key = (os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("VITE_SUPABASE_PUBLISHABLE_KEY", "")).strip()
    try:
        parsed = urlsplit(url)
        valid_url = parsed.scheme == "https" and parsed.hostname and not (
            parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment
        )
    except ValueError:
        valid_url = False
    if not valid_url or not key.startswith("sb_publishable_"):
        return {"configured": False}
    return {"configured": True, "url": url, "publishableKey": key}


async def fetch(url, **params):
    async with httpx.AsyncClient(timeout=25 if url == ARCHIVE else 10) as client:
        for attempt in range(2):
            try:
                response = await client.get(url, params=params)
                response.raise_for_status()
                return response.json()
            except (httpx.HTTPError, ValueError) as error:
                status = error.response.status_code if isinstance(error, httpx.HTTPStatusError) else None
                transient = isinstance(error, httpx.TransportError) or status in (500, 502, 503, 504)
                if attempt == 0 and transient and url != ARCHIVE:
                    await asyncio.sleep(0.25)
                    continue
                logger.warning("Open-Meteo request failed for %s (%s)", url, status or type(error).__name__)
                if status == 429:
                    raise HTTPException(503, "The weather data provider is rate-limiting requests.") from error
                raise HTTPException(502, "Open-Meteo data is temporarily unavailable.") from error


async def archive(lat, lon, start, end):
    data = await fetch(ARCHIVE, latitude=lat, longitude=lon, timezone="auto", models="era5",
                       start_date=start, end_date=end, daily="temperature_2m_mean,precipitation_sum")
    return records(data["daily"])


@app.get(PREFIX + "/location/search", tags=["Location"])
async def search(query: Annotated[str, Query(min_length=2, max_length=100)]):
    data = await fetch("https://geocoding-api.open-meteo.com/v1/search",
                       name=query.strip(), count=8, language="en")
    return {"results": [{"name": row["name"], "lat": row["latitude"], "lon": row["longitude"],
                         "country": row.get("country", ""), "countryCode": row.get("country_code", ""), "region": row.get("admin1", ""),
                         "timezone": row.get("timezone", "")} for row in data.get("results", [])]}


@app.get(PREFIX + "/weather/forecast", tags=["Weather"])
async def weather(lat: Lat, lon: Lon, include_outlook: bool = True):
    data = await fetch(FORECAST, latitude=lat, longitude=lon, timezone="auto", forecast_days=7,
                       current="temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
                       hourly=("uv_index,temperature_2m,precipitation_probability,wind_speed_10m,"
                               "apparent_temperature,precipitation,cloud_cover,dew_point_2m,"
                               "relative_humidity_2m,wind_direction_10m,pressure_msl,weather_code,is_day"),
                       daily="temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,weather_code,uv_index_max,sunrise,sunset")
    forecast = [{"date": stamp, "low": row["temperature_2m_min"], "high": row["temperature_2m_max"],
                 "rain": row["precipitation_probability_max"], "precipitation": row["precipitation_sum"],
                 "code": row["weather_code"], "sunrise": row.get("sunrise"), "sunset": row.get("sunset")} for stamp, row in records(data["daily"]).items()]
    current = data["current"]
    hour = current["time"][:13] + ":00"
    hourly = records(data["hourly"])
    fields = {"temp": "temperature_2m", "rain": "precipitation_probability",
              "wind": "wind_speed_10m", "feels": "apparent_temperature",
              "amount": "precipitation", "cloud": "cloud_cover", "dew": "dew_point_2m",
              "humidity": "relative_humidity_2m", "direction": "wind_direction_10m",
              "pressure": "pressure_msl", "code": "weather_code", "day": "is_day"}
    hourly_forecast = [{"time": stamp, **{key: row.get(field) for key, field in fields.items()}}
                       for stamp, row in hourly.items()]
    trend, outlook_error = [], None
    if include_outlook:
        first = date.fromisoformat(forecast[0]["date"])
        try:
            history = await archive(lat, lon, first - timedelta(days=365 * 4), first - timedelta(days=14))
            trend = await asyncio.to_thread(outlook, history, forecast)
        except (HTTPException, ValueError, TypeError):
            outlook_error = "Historical inputs for the 30-day outlook are unavailable."
    return {"timezone": data["timezone"], "current": {"time": current["time"],
            "temp": current["temperature_2m"], "feels": current["apparent_temperature"],
            "humidity": current["relative_humidity_2m"], "wind": current["wind_speed_10m"],
            "code": current["weather_code"], "day": bool(current["is_day"]),
            "uv": hourly.get(hour, {}).get("uv_index"),
            "uv_max": data["daily"]["uv_index_max"][0]}, "daily": forecast, "hourly": hourly_forecast,
            "outlook": trend, "outlook_error": outlook_error}


@app.get(PREFIX + "/aqi/predict", tags=["Air Quality"])
async def aqi(lat: Lat, lon: Lon, hours: Annotated[int, Query(ge=1, le=48)] = 48):
    variables = ",".join(("us_aqi", *POLLUTANTS))
    coords = {"latitude": lat, "longitude": lon, "timezone": "GMT",
              "past_days": 14, "forecast_days": 4}
    air = await fetch(AIR, **coords, current=variables, hourly=variables)
    current = air["current"]
    predictions = records(air["hourly"])
    current_hour = current["time"][:13] + ":00"
    try:
        meteo = await fetch(FORECAST, **coords, hourly=",".join(METEO))
        meteo = records(meteo["hourly"])
    except HTTPException:
        meteo = {}
    predictions, samples = await asyncio.to_thread(predict_aqi, predictions, meteo, current_hour, hours)
    return {"aqi": current["us_aqi"], "scale": "US AQI", "time": current["time"] + "Z",
            "pollutants": {name: current.get(name) for name in POLLUTANTS},
            "prediction": predictions, "training_samples": samples}


TRACKED_CITIES = (
    ("Bengaluru", 12.9716, 77.5946),
    ("New Delhi", 28.6139, 77.209),
    ("Tokyo", 35.6762, 139.6503),
    ("London", 51.5072, -0.1276),
    ("New York", 40.7128, -74.006),
)


@app.get(PREFIX + "/aqi/rank", tags=["Air Quality"])
async def air_rank(lat: Lat, lon: Lon, name: str = Query(default="", max_length=120)):
    cities = [(name, lat, lon)]
    cities.extend((city, city_lat, city_lon) for city, city_lat, city_lon in TRACKED_CITIES
                  if not (name.casefold() == city.casefold()
                          and abs(lat - city_lat) < .25 and abs(lon - city_lon) < .25))
    data = await fetch(AIR, latitude=",".join(str(city[1]) for city in cities),
                       longitude=",".join(str(city[2]) for city in cities),
                       timezone="GMT", current="us_aqi")
    if not isinstance(data, list) or len(data) != len(cities):
        raise HTTPException(502, "AQI comparison data is temporarily unavailable.")

    current = [row.get("current", {}) for row in data]
    selected = current[0]
    timestamp = selected.get("time")
    score = selected.get("us_aqi")
    compared = [row["us_aqi"] for row in current
                if timestamp and row.get("time") == timestamp and row.get("us_aqi") is not None]
    return {"rank": 1 + sum(value > score for value in compared)
            if score is not None and len(compared) >= 2 else None,
            "total": len(compared), "expected": len(cities),
            "tied": score is not None and compared.count(score) > 1}


CLIMATE_CACHE = {}
CLIMATE_TTL_SECONDS = 3600


def remember_climate(key, result):
    if len(CLIMATE_CACHE) >= 64 and key not in CLIMATE_CACHE:
        del CLIMATE_CACHE[next(iter(CLIMATE_CACHE))]
    CLIMATE_CACHE[key] = (monotonic() + CLIMATE_TTL_SECONDS, result)


async def nasa_climate_archive(lat, lon, start, end):
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            response = await client.get(
                "https://power.larc.nasa.gov/api/temporal/daily/point",
                params={"latitude": lat, "longitude": lon, "start": start.strftime("%Y%m%d"),
                        "end": end.strftime("%Y%m%d"), "parameters": "T2M,PRECTOTCORR",
                        "community": "AG", "format": "JSON"},
            )
            response.raise_for_status()
            payload = response.json()
        data = payload["properties"]["parameter"]
        missing = payload.get("header", {}).get("fill_value", -999)
        return {
            f"{stamp[:4]}-{stamp[4:6]}-{stamp[6:]}": {
                "temperature_2m_mean": temp, "precipitation_sum": rain,
            }
            for stamp, temp in data["T2M"].items()
            if temp is not None and temp != missing
            and (rain := data["PRECTOTCORR"].get(stamp)) is not None and rain >= 0
        }
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as error:
        raise HTTPException(502, "Historical climate data is temporarily unavailable.") from error


@app.get(PREFIX + "/climate/trends", tags=["Climate"])
async def climate(lat: Lat, lon: Lon, background_tasks: BackgroundTasks):
    today = date.today()
    end_year = today.year - (2 if today.month == 1 and today.day <= 10 else 1)
    key = (lat, lon, end_year)
    cached = CLIMATE_CACHE.get(key)
    if cached and cached[0] > monotonic():
        return cached[1]
    stored = await read_climate(key)
    if stored is not None:
        return stored
    start, end = date(end_year - 29, 1, 1), date(end_year, 12, 31)
    try:
        history = await archive(lat, lon, start, end)
        source = "Open-Meteo ERA5"
    except HTTPException:
        history = await nasa_climate_archive(lat, lon, start, end)
        source = "NASA POWER (MERRA-2)"
    try:
        result = await asyncio.to_thread(climate_summary, history, end_year)
    except ValueError as error:
        raise HTTPException(502, str(error)) from error
    result["source"] = source
    remember_climate(key, result)
    background_tasks.add_task(write_climate, key, result, CLIMATE_TTL_SECONDS)
    return result


@app.get(PREFIX + "/climate/emissions", tags=["Climate"])
async def carbon_emissions(country: Annotated[str, Query(pattern=r"^[A-Za-z]{2}$")]):
    indicator = "EN.GHG.CO2.MT.CE.AR5"
    code = country.upper()
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.get(
                f"https://api.worldbank.org/v2/country/{code}/indicator/{indicator}",
                params={"format": "json", "mrnev": 2},
            )
            response.raise_for_status()
            data = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise HTTPException(502, "World Bank emissions data is temporarily unavailable.") from error

    rows = data[1] if isinstance(data, list) and len(data) == 2 else []
    observations = sorted(
        ({"year": int(row["date"]), "value": row["value"]}
         for row in rows or [] if row.get("value") is not None),
        key=lambda row: row["year"], reverse=True,
    )
    return {"observations": observations[:2],
            "source": f"https://data.worldbank.org/indicator/{indicator}?locations={code}"}


class Conditions(BaseModel):
    temp: float | None = Field(default=None, ge=-100, le=100)
    humidity: float | None = Field(default=None, ge=0, le=100)
    rain_prob: float | None = Field(default=None, ge=0, le=100)
    aqi: float | None = Field(default=None, ge=0)
    temp_anomaly: float | None = None
    uv: float = Field(default=0, ge=0)
    predicted_aqi: float | None = Field(default=None, ge=0)


@app.post(PREFIX + "/insights/recommendations", tags=["Insights"])
def recommendations(data: Conditions):
    tips = []
    apparent_heat = (data.temp + max(0, (data.humidity or 0) - 55) * 0.07
                     if data.temp is not None else None)
    if (data.temp is not None and data.temp > 33) or data.uv > 7 or (apparent_heat is not None and apparent_heat > 35):
        tips.append({"tone": "amber", "icon": "sun", "title": "High heat or UV",
                     "detail": "Stay hydrated, replenish electrolytes if sweating heavily, and wear SPF 30+."})
    if data.rain_prob is not None and data.rain_prob > 55:
        tips.append({"tone": "amber", "icon": "rain", "title": "Rain expected today",
                     "detail": "Carry an umbrella and waterproof gear."})
    risk = max((value for value in [data.aqi, data.predicted_aqi] if value is not None), default=None)
    if risk is not None and risk > 120:
        tips.append({"tone": "amber", "icon": "wind", "title": "Elevated air pollution",
                     "detail": "Check local advisories, consider a well-fitting N95 for particles, and limit strenuous outdoor activity."})
    if not tips and risk is not None and risk <= 50 and data.temp is not None and 15 <= data.temp <= 30:
        tips.append({"tone": "green", "icon": "leaf", "title": "Good conditions for a greener trip",
                     "detail": "Clean air and mild temperatures make this a good time to walk, cycle, or use public transit."})
    if not tips:
        tips.append({"tone": "green", "icon": "leaf", "title": "Plan around local conditions",
                     "detail": "Check the hourly air quality and daily weather before heading out."})

    def score(value):
        return round(max(0, min(100, value))) if value is not None else None

    return {"tips": tips, "goals": [
        {"id": 3, "name": "Good Health & Well-being", "score": score(110 - risk * .56 - max(0, (apparent_heat or 30) - 30) * 3) if risk is not None else None,
         "habit": "Plan outdoor exercise for the cleanest and coolest hours."},
        {"id": 11, "name": "Sustainable Cities & Communities", "score": score(110 - risk * .65) if risk is not None else None,
         "habit": "Replace one short car trip with public transport or active travel when conditions permit."},
        {"id": 13, "name": "Climate Action", "score": score(100 - max(0, data.temp_anomaly) * 28) if data.temp_anomaly is not None else None,
         "habit": "Reduce energy use during heat events by shading sun-facing windows."}]}
