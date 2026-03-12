# Local Earth History Explorer – Technical Specification

## Overview
A fully local application that provides an interactive 3D globe visualization of Earth. Users can rotate the globe, stop the rotation, zoom into a specific geographic location, and explore the historical timeline of that location using a time slider.

The application uses a locally running Qwen 3.5 model to generate or retrieve historical facts related to geology, culture, civilizations, religions, kingdoms, and significant events for the selected location and time period.

The system is designed to run entirely offline.

---

# Goals

1. Fully local application (no cloud dependency)
2. Interactive 3D globe interface
3. Location based historical exploration
4. Time slider covering geological to modern history
5. AI generated or AI indexed historical facts
6. Fast response using local caching/database

---

# High Level Architecture

```
Frontend (WebGL Globe UI)

    |

Local API Server

    |

Historical Knowledge Layer
   |               |
Pre-generated DB   Qwen 3.5 Model
```

---

# Core Components

## 1. Globe Visualization Engine

### Recommended Technology

- Three.js
- react-three-fiber
- globe.gl

### Features

- Auto rotating earth
- Pause rotation
- Click to select location
- Smooth zoom to location
- Display latitude/longitude
- Highlight selected region

### Data Source

- Natural Earth dataset
- OpenStreetMap

### Interaction Flow

1. Globe rotates slowly
2. User clicks on location
3. Rotation stops
4. Camera zooms into location
5. Location coordinates determined

---

## 2. Time Slider

### Timeline Range

- Start: ~4.5 billion years ago (geological formation)
- End: Present day

### UI Behavior

Slider ranges across:

| Era | Approx Range |
|----|----|
| Geological | 4.5B – 10k BCE |
| Ancient | 10k BCE – 500 CE |
| Medieval | 500 – 1500 |
| Early Modern | 1500 – 1800 |
| Industrial | 1800 – 1945 |
| Modern | 1945 – Present |

### Slider Interaction

Changing the slider triggers:

```
fetchHistory(location, year)
```

---

## 3. History Generation Engine

Two possible approaches.

## Option A (Recommended): Pre-generated Historical Knowledge Database

Use Qwen 3.5 locally to generate historical summaries for geographic grid cells.

### Spatial Grid

Example grid:

```
1° latitude x 1° longitude
```

Total cells ≈ 64,800

### Time Buckets

Example intervals:

```
Geological
100k year intervals

Ancient
500 year intervals

Medieval+
100 year intervals
```

### Stored Data Example

```
{
  "lat": 48,
  "lon": 9,
  "year": 1200,
  "geology": "Alpine foreland basin sedimentation",
  "culture": "Holy Roman Empire Germanic culture",
  "kingdom": "Duchy of Swabia",
  "religion": "Christianity (Catholic)",
  "notable_events": []
}
```

### Storage

Options:

- SQLite
- DuckDB
- Parquet

Recommended:

DuckDB

---

## Option B: On-demand Fact Generation

Query Qwen model at runtime.

### Prompt Example

```
Provide a short factual history summary for the following location and time.

Latitude: {lat}
Longitude: {lon}
Year: {year}

Include:
- geology
- major cultures
- political entities
- religion
- important events
```

Cache results locally.

---

# API Layer

Local FastAPI server.

## Endpoint

```
POST /history
```

Request

```
{
  "lat": 48.7,
  "lon": 8.9,
  "year": 1200
}
```

Response

```
{
  "location": "Southwest Germany",
  "year": 1200,
  "summary": {
    "geology": "...",
    "culture": "...",
    "kingdom": "...",
    "religion": "...",
    "events": []
  }
}
```

---

# Qwen Model Integration

## Model

Qwen 3.5

### Inference Server

Options:

- Ollama
- vLLM
- llama.cpp

### Interface

Local HTTP endpoint

```
POST /generate
```

---

# UI Layout

```
-----------------------------------------
|                                       |
|              3D Globe                 |
|                                       |
-----------------------------------------

| Historical Summary Panel |

-----------------------------------------
| Time Slider                              |
-----------------------------------------
```

### Summary Panel Sections

- Geology
- People
- Culture
- Kingdom / Political Structure
- Religion
- Major Events

---

# Fact Generation Pipeline

Offline generation script.

```
for each grid cell
   for each time bucket
      call Qwen
      store summary
```

Script: `generate_history_db.py`

---

# Performance Strategy

### Caching

LRU cache for history queries.

### Spatial Resolution

Snap coordinates to nearest grid cell.

### Pre-fetch

When user zooms into area, preload nearby cells.

---

# Technology Stack

Frontend

- React
- Three.js
- react-three-fiber
- Zustand

Backend

- Python
- FastAPI

Data

- DuckDB

AI

- Qwen 3.5

---

# File Structure

```
earth-history/

frontend/

backend/

models/

scripts/

   generate_history_db.py


history_db/

   history.duckdb
```

---

# Stretch Features

## Civilization Overlay

Display historical empires on globe.

## Migration Visualization

Show population migrations.

## Trade Routes

Silk road
Indian ocean trade

## Climate Layer

Ice age
sea level change

---

# Future Improvements

- vector database for facts
- retrieval augmented generation
- integration with historical datasets

---

# Development Phases

## Phase 1

Basic globe + click location

## Phase 2

Time slider

## Phase 3

Local history generation

## Phase 4

Pre-generated history database

## Phase 5

Advanced visualization layers

---

# Example User Flow

1. User opens app
2. Globe rotates
3. User clicks Europe
4. Globe zooms to Germany
5. User moves slider to 1200 AD
6. Panel displays historical context

---

# Key Challenges

- Generating accurate historical summaries
- Managing large time ranges
- Keeping UI responsive

---

# Success Criteria

- Fully offline operation
- Sub-second query response
- Smooth globe interaction
- Educational historical insights

