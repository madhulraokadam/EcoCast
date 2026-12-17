"""Encrypted Supabase REST access for the server's climate cache."""
import logging
import os
from datetime import datetime, timedelta, timezone

import httpx

logger = logging.getLogger(__name__)


async def _request(method, *, params, payload=None):
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        return None
    headers = {"apikey": key}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = "Bearer " + key
    if payload is not None:
        headers["Prefer"] = "resolution=merge-duplicates,return=minimal"
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            response = await client.request(
                method, url + "/rest/v1/ecocast_climate_cache",
                headers=headers, params=params, json=payload,
            )
            response.raise_for_status()
            return response.json() if response.content else None
    except (httpx.HTTPError, ValueError) as error:
        logger.warning("Supabase climate cache %s failed (%s)", method, type(error).__name__)
        return None


async def read_climate(key):
    lat, lon, year = key
    rows = await _request("GET", params={
        "latitude": f"eq.{lat}", "longitude": f"eq.{lon}", "end_year": f"eq.{year}",
        "expires_at": "gt.now", "select": "payload", "limit": 1,
    })
    return rows[0]["payload"] if rows else None


async def write_climate(key, result, ttl_seconds):
    lat, lon, year = key
    await _request("POST", params={"on_conflict": "latitude,longitude,end_year"}, payload={
        "latitude": lat, "longitude": lon, "end_year": year, "payload": result,
        "expires_at": (datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)).isoformat(),
    })
