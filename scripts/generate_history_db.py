#!/usr/bin/env python3
"""
generate_history_db.py — Pre-generate historical data for the Earth History Explorer.

This script iterates over a spatial grid and time buckets, calling the
Ollama Qwen model to generate summaries, and stores results in DuckDB.

Usage:
    python generate_history_db.py [--lat-range LAT_MIN LAT_MAX]
                                  [--lon-range LON_MIN LON_MAX]
                                  [--dry-run]

Example (small region):
    python generate_history_db.py --lat-range 45 55 --lon-range 5 15
"""

import argparse
import asyncio
import sys
import os

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from database import init_db, snap_to_grid, get_cached_history, cache_history
from ai_client import generate_history


# Time buckets based on spec
TIME_BUCKETS = []

# Geological: every 500M years from -4.5B to -100k
for y in range(-4500000000, -100000, 500000000):
    TIME_BUCKETS.append(y)

# Ancient: every 500 years from -10000 to 500
for y in range(-10000, 500, 500):
    TIME_BUCKETS.append(y)

# Medieval+: every 100 years from 500 to 2000
for y in range(500, 2100, 100):
    TIME_BUCKETS.append(y)


async def generate_for_cell(lat: int, lon: int, year: int, dry_run: bool = False):
    """Generate and cache history for a single grid cell + time."""
    # Check if already cached
    cached = get_cached_history(lat, lon, year)
    if cached:
        return False  # Already exists

    if dry_run:
        print(f"  [DRY RUN] Would generate: ({lat}, {lon}) @ {year}")
        return False

    result = await generate_history(lat, lon, year)
    if result:
        cache_history(lat, lon, year, result)
        return True
    return False


async def main():
    parser = argparse.ArgumentParser(description="Pre-generate Earth history database")
    parser.add_argument("--lat-range", nargs=2, type=int, default=[-90, 90],
                        help="Latitude range (min max)")
    parser.add_argument("--lon-range", nargs=2, type=int, default=[-180, 180],
                        help="Longitude range (min max)")
    parser.add_argument("--dry-run", action="store_true",
                        help="Show what would be generated without calling AI")
    args = parser.parse_args()

    lat_min, lat_max = args.lat_range
    lon_min, lon_max = args.lon_range

    init_db()

    total_cells = (lat_max - lat_min) * (lon_max - lon_min)
    total_queries = total_cells * len(TIME_BUCKETS)
    print(f"Grid: {lat_min}° to {lat_max}° lat, {lon_min}° to {lon_max}° lon")
    print(f"Time buckets: {len(TIME_BUCKETS)}")
    print(f"Total queries to generate: {total_queries}")
    print()

    generated = 0
    skipped = 0
    errors = 0

    for lat in range(lat_min, lat_max + 1):
        for lon in range(lon_min, lon_max + 1):
            for year in TIME_BUCKETS:
                try:
                    was_new = await generate_for_cell(lat, lon, year, args.dry_run)
                    if was_new:
                        generated += 1
                        print(f"  ✅ ({lat}, {lon}) @ {year}")
                    else:
                        skipped += 1
                except Exception as e:
                    errors += 1
                    print(f"  ❌ ({lat}, {lon}) @ {year}: {e}")

            progress = ((lat - lat_min) * (lon_max - lon_min + 1) + (lon - lon_min + 1))
            pct = (progress / total_cells) * 100 if total_cells > 0 else 0
            print(f"Progress: {pct:.1f}% | Generated: {generated} | Skipped: {skipped} | Errors: {errors}")

    print(f"\nDone! Generated: {generated}, Skipped: {skipped}, Errors: {errors}")


if __name__ == "__main__":
    asyncio.run(main())
