"""City and national CO₂ estimates from the same Climate TRACE release."""
import asyncio
from datetime import datetime, timezone
from typing import Annotated

import httpx
from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix="/api/v1/climate", tags=["Climate"])


def monthly_co2(payload, year):
    return {
        item["month"]: item["emissionsQuantity"]
        for item in payload.get("totals", {}).get("timeseries", [])
        if item.get("year") == year and item.get("gas") == "co2"
        and item.get("emissionsQuantity") is not None
    }


@router.get("/emissions/comparison")
async def emissions_comparison(
    city: Annotated[str, Query(min_length=1, max_length=120)],
    lat: Annotated[float, Query(ge=-90, le=90)],
    lon: Annotated[float, Query(ge=-180, le=180)],
):
    bounds = (max(-180, lon - .25), max(-90, lat - .25),
              min(180, lon + .25), min(90, lat + .25))
    year_now = datetime.now(timezone.utc).year
    try:
        async with httpx.AsyncClient(base_url="https://api.climatetrace.org/v7/", timeout=15) as client:
            result = await client.get("cities", params={"name": city, "bbox": ",".join(map(str, bounds))})
            if result.status_code == 404:
                return {"comparison": None}
            result.raise_for_status()
            matches = [row for row in result.json()
                       if city.casefold() in {name.casefold() for name in
                           [row["name"], *row.get("alternateNames", [])]}]
            if len(matches) != 1:
                return {"comparison": None}
            area = matches[0]

            for year in (year_now, year_now - 1):
                filters = {"year": year, "gas": "co2", "sectors": "all_no_forest"}
                area_response, country_response = await asyncio.gather(
                    client.get("sources/emissions", params={**filters, "cityId": area["id"]}),
                    client.get("sources/emissions", params={**filters, "gadmId": area["country"]}),
                )
                for response in (area_response, country_response):
                    if response.status_code != 404:
                        response.raise_for_status()
                if 404 in (area_response.status_code, country_response.status_code):
                    continue

                local = monthly_co2(area_response.json(), year)
                country_data = country_response.json()
                national = monthly_co2(country_data, year)
                common = local.keys() & national.keys()
                if common:
                    month = max(common)
                    return {"comparison": {
                        "area": area["name"],
                        "country": country_data["location"]["name"],
                        "period": f"{year}-{month:02d}",
                        "cityTonnes": local[month],
                        "countryTonnes": national[month],
                    }}
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as error:
        raise HTTPException(502, "Climate TRACE emissions data is temporarily unavailable.") from error
    return {"comparison": None}
