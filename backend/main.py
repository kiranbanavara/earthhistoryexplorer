"""
Earth History Explorer — FastAPI Backend
Serves historical data for locations and time periods.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json

from database import init_db, snap_to_grid, get_cached_history, cache_history
from ai_client import generate_history


@asynccontextmanager
async def lifespan(app):
    """Initialize the database on startup."""
    init_db()
    print("✅ Earth History Explorer API started")
    print("📡 DuckDB initialized")
    yield


app = FastAPI(title="Earth History Explorer API", lifespan=lifespan)

# Allow local frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HistoryRequest(BaseModel):
    lat: float
    lon: float
    year: int


class HistorySummary(BaseModel):
    geology: str = ""
    culture: str = ""
    kingdom: str = ""
    religion: str = ""
    events: list[str] = []


class HistoryResponse(BaseModel):
    location: str
    year: int
    summary: HistorySummary


def _snap_year(year: int) -> int:
    """Snap year to the appropriate time bucket resolution."""
    if year < -10000:
        # Geological: 100k year intervals
        return round(year / 100000) * 100000
    elif year < 500:
        # Ancient: 500 year intervals
        return round(year / 500) * 500
    else:
        # Medieval+: 100 year intervals
        return round(year / 100) * 100


# In-memory LRU cache for recent queries
_cache: dict[tuple[int, int, int], dict] = {}
MAX_CACHE_SIZE = 500


@app.post("/history", response_model=HistoryResponse)
async def get_history(req: HistoryRequest):
    """
    Get historical data for a location and time period.
    1. Check in-memory LRU cache
    2. Check DuckDB cache
    3. Fall back to AI generation via Ollama
    4. Cache the result
    """
    grid_lat, grid_lon = snap_to_grid(req.lat, req.lon)
    snapped_year = _snap_year(req.year)

    cache_key = (grid_lat, grid_lon, snapped_year)

    # 1. In-memory cache
    if cache_key in _cache:
        return _cache[cache_key]

    # 2. DuckDB cache
    cached = get_cached_history(grid_lat, grid_lon, snapped_year)
    if cached:
        _cache[cache_key] = cached
        return cached

    # 3. AI generation
    ai_result = await generate_history(grid_lat, grid_lon, snapped_year)

    if ai_result:
        # Cache in DuckDB
        cache_history(grid_lat, grid_lon, snapped_year, ai_result)
        # Cache in memory
        if len(_cache) >= MAX_CACHE_SIZE:
            # Remove oldest entry
            oldest_key = next(iter(_cache))
            del _cache[oldest_key]
        _cache[cache_key] = ai_result
        return ai_result

    # 4. Fallback when AI not available
    fallback = {
        "location": f"Location ({grid_lat}°, {grid_lon}°)",
        "year": snapped_year,
        "summary": {
            "geology": "AI model not available. Start Ollama with the devstral-small-2 model to generate historical data.",
            "culture": "",
            "kingdom": "",
            "religion": "",
            "events": [],
        }
    }
    return fallback


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
