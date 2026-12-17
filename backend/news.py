"""Recent weather headlines from the Google News search feed."""
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree

import httpx
from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix="/api/v1/news", tags=["News"])


@router.get("/weather")
async def weather_news(location: str = Query(default="", max_length=160)):
    place = location.replace('"', "").strip()
    query = f'"{place}" weather when:7d' if place else "weather when:7d"
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                "https://news.google.com/rss/search",
                params={"q": query, "hl": "en-US", "gl": "US", "ceid": "US:en"},
            )
            response.raise_for_status()
        root = ElementTree.fromstring(response.content)
    except (httpx.HTTPError, ElementTree.ParseError) as error:
        raise HTTPException(502, "Weather news is temporarily unavailable.") from error

    now = datetime.now(timezone.utc)
    articles = []
    seen = set()
    for item in root.findall("./channel/item"):
        source = item.findtext("source", "").strip()
        title = item.findtext("title", "").strip().removesuffix(f" - {source}").strip()
        url = item.findtext("link", "").strip()
        if not title or title.casefold() in seen or not url.startswith("https://news.google.com/rss/articles/"):
            continue
        try:
            published = parsedate_to_datetime(item.findtext("pubDate", ""))
        except (ValueError, TypeError):
            continue
        if published.tzinfo is None or not now - timedelta(days=7) <= published <= now:
            continue
        seen.add(title.casefold())
        articles.append({"title": title, "url": url, "source": source,
                         "published": published.astimezone(timezone.utc).isoformat()})

    articles.sort(key=lambda article: article["published"], reverse=True)
    return {"articles": articles[:6]}

