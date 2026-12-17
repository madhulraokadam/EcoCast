"""Serve the built dashboard and API under one public origin."""
from pathlib import Path

from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .main import app

DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"


@app.get("/healthz", include_in_schema=False)
def health():
    return {"status": "ok"}


@app.get("/", include_in_schema=False)
@app.get("/hourly", include_in_schema=False)
@app.get("/air-quality", include_in_schema=False)
@app.get("/climate", include_in_schema=False)
@app.get("/compare", include_in_schema=False)
def dashboard():
    return FileResponse(DIST / "index.html")


app.mount("/", StaticFiles(directory=DIST), name="frontend")
