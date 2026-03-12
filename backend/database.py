"""DuckDB database layer for caching historical data."""

import duckdb
import json
import os

DB_PATH = os.path.join("/tmp", "earth_history", "history.duckdb")


def get_connection():
    """Get a DuckDB connection, creating the database directory if needed."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = duckdb.connect(DB_PATH)
    return conn


def init_db():
    """Create the history table if it doesn't exist."""
    conn = get_connection()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS history (
            lat INTEGER,
            lon INTEGER,
            year INTEGER,
            location_name VARCHAR,
            geology VARCHAR,
            culture VARCHAR,
            kingdom VARCHAR,
            religion VARCHAR,
            events VARCHAR,
            PRIMARY KEY (lat, lon, year)
        )
    """)
    conn.close()


def snap_to_grid(lat: float, lon: float) -> tuple[int, int]:
    """Snap coordinates to nearest 1° grid cell."""
    return round(lat), round(lon)


def get_cached_history(lat: int, lon: int, year: int) -> dict | None:
    """Look up cached history from DuckDB. Returns None if not found."""
    conn = get_connection()
    result = conn.execute(
        "SELECT location_name, geology, culture, kingdom, religion, events "
        "FROM history WHERE lat = ? AND lon = ? AND year = ?",
        [lat, lon, year]
    ).fetchone()
    conn.close()

    if result is None:
        return None

    location_name, geology, culture, kingdom, religion, events = result
    try:
        events_list = json.loads(events) if events else []
    except (json.JSONDecodeError, TypeError):
        events_list = []

    return {
        "location": location_name or f"({lat}°, {lon}°)",
        "year": year,
        "summary": {
            "geology": geology or "",
            "culture": culture or "",
            "kingdom": kingdom or "",
            "religion": religion or "",
            "events": events_list,
        }
    }


def cache_history(lat: int, lon: int, year: int, data: dict):
    """Store a history result in DuckDB for future lookups."""
    conn = get_connection()
    summary = data.get("summary", {})
    events_json = json.dumps(summary.get("events", []))

    conn.execute(
        """
        INSERT OR REPLACE INTO history
            (lat, lon, year, location_name, geology, culture, kingdom, religion, events)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            lat, lon, year,
            data.get("location", f"({lat}°, {lon}°)"),
            summary.get("geology", ""),
            summary.get("culture", ""),
            summary.get("kingdom", ""),
            summary.get("religion", ""),
            events_json,
        ]
    )
    conn.close()
