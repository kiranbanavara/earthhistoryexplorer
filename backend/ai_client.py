"""Ollama/Qwen AI client for generating historical summaries."""

import httpx
import json
import re

OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "devstral-small-2"


def _build_prompt(lat: float, lon: float, year: int) -> str:
    """Build a structured prompt for historical fact generation."""
    if year < -10000:
        era_hint = "geological/prehistoric"
    elif year < 500:
        era_hint = "ancient"
    elif year < 1500:
        era_hint = "medieval"
    elif year < 1800:
        era_hint = "early modern"
    elif year < 1945:
        era_hint = "industrial"
    else:
        era_hint = "modern"

    year_str = f"{abs(year)} BCE" if year < 0 else f"{year} CE"

    return f"""/no_think
Provide a short factual history summary for the following location and time period.
Respond ONLY with a valid JSON object, no extra text.

Latitude: {lat}
Longitude: {lon}
Approximate Year: {year_str}
Era: {era_hint}

Respond with this exact JSON structure:
{{
  "location": "<name of the region/area>",
  "geology": "<geological features and formation history relevant to this time>",
  "culture": "<major cultures, peoples, and societies present>",
  "kingdom": "<political entities, kingdoms, empires, or governance>",
  "religion": "<dominant religions or belief systems>",
  "events": ["<notable event 1>", "<notable event 2>"]
}}
"""


def _parse_ai_response(text: str) -> dict:
    """Parse the AI response, extracting JSON from the text."""
    # Try to find JSON in the response
    json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', text, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

    # Fallback: return what we have as a raw summary
    return {
        "location": "Unknown",
        "geology": text[:200] if text else "No data available",
        "culture": "",
        "kingdom": "",
        "religion": "",
        "events": [],
    }


async def generate_history(lat: float, lon: float, year: int) -> dict | None:
    """
    Query the Ollama Qwen model to generate historical data.
    Returns None if the model is not available.
    """
    prompt = _build_prompt(lat, lon, year)

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                OLLAMA_URL,
                json={
                    "model": MODEL_NAME,
                    "prompt": prompt,
                    "stream": False,
                    "options": {
                        "temperature": 0.3,
                        "num_predict": 512,
                    }
                }
            )
            response.raise_for_status()
            result = response.json()
            ai_text = result.get("response", "")
            parsed = _parse_ai_response(ai_text)

            return {
                "location": parsed.get("location", f"({lat}°, {lon}°)"),
                "year": year,
                "summary": {
                    "geology": parsed.get("geology", ""),
                    "culture": parsed.get("culture", ""),
                    "kingdom": parsed.get("kingdom", ""),
                    "religion": parsed.get("religion", ""),
                    "events": parsed.get("events", []),
                }
            }
    except (httpx.ConnectError, httpx.HTTPStatusError, httpx.TimeoutException) as e:
        print(f"[AI Client] Ollama not available: {e}")
        return None
    except Exception as e:
        print(f"[AI Client] Unexpected error: {e}")
        return None
