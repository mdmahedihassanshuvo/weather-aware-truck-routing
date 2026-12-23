# Weather-aware truck routing

A trip-planning application that helps drivers compare routes using forecast weather, load weight and travel time. Enter an origin, destination, departure time and load weight to see available routes on a map, with weather risks at checkpoints.

The React frontend displays routes and forecasts. The Django backend requests route and weather data, calculates risk, ranks routes and saves completed plans in PostgreSQL.

## Features

- Find available route alternatives between two locations.
- Sample checkpoints every 10, 25 or 50 miles.
- Estimate arrival time and retrieve hourly wind, rain and snowfall forecasts at each checkpoint.
- Classify checkpoint weather as Low, Moderate, High, Severe or No Travel, including load-dependent wind rules.
- Rank routes by severe and no-travel miles, high-risk miles, average risk and travel time, in that order.
- View routes and checkpoint details on an interactive map and explore forecast conditions with a 0–48 hour slider.
- Save completed trip plans and their forecasts in PostgreSQL.

## Technology

- Frontend: React, Vite, Leaflet and React Leaflet
- Backend: Django and Python
- Database: PostgreSQL
- Geocoding: OpenStreetMap Nominatim
- Routing: OSRM public routing service
- Weather: Open-Meteo hourly forecast

## Project structure

```text
assessment/
├── backend/
│   ├── config/                 Django settings, URLs, ASGI and WSGI
│   ├── routing/
│   │   ├── migrations/         Database migrations
│   │   ├── models.py           Saved trip plan model
│   │   ├── urls.py             Routing API URLs
│   │   └── views.py            Route, weather and risk calculations
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/         Trip form, route list, map and heatmap
│   │   ├── styles/             Application styles
│   │   ├── utils/              Weather calculations and tests
│   │   ├── App.jsx             Application state and layout
│   │   └── main.jsx            React entry point
│   ├── vite.config.js
│   └── package.json
└── README.md
```

## Prerequisites

- Python 3.10 or newer
- Node.js 20.19+ or 22.12+, and npm
- PostgreSQL running locally or accessible over the network
- Internet access to the routing, geocoding, weather and map tile services

## Local setup

The commands below use PowerShell on Windows.

### 1. Create the database

Create a PostgreSQL database named `assessment_one` using pgAdmin or `psql`. For example, with an account allowed to create databases:

```powershell
psql -U postgres -c "CREATE DATABASE assessment_one;"
```

If the database already exists, use it as-is. The database user needs permission to connect and create tables.

### 2. Configure and start the backend

Open a terminal and run:

```powershell
cd D:\assessment\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Set the connection values for your PostgreSQL installation in the same terminal. Replace the password and adjust the other values if necessary:

```powershell
$env:PGDATABASE = "assessment_one"
$env:PGUSER = "postgres"
$env:PGPASSWORD = "your-postgres-password"
$env:PGHOST = "localhost"
$env:PGPORT = "5432"
```

Apply the migration and start Django:

```powershell
python manage.py migrate
python manage.py runserver 8000
```

The database variables apply to the current terminal session. Set them again when opening a new terminal. The backend configuration is in `backend/config/settings.py`.

### 3. Start the frontend

Open a second terminal:

```powershell
cd D:\assessment\frontend
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`. Keep both terminals running. Vite forwards `/api` requests to the backend at `http://127.0.0.1:8000`.

## Using the application

1. Enter the origin and destination. Select **Find location** for each and choose the correct full address from the results.
2. Select a departure date and time within the supported forecast window.
3. Enter the load weight in pounds and choose a checkpoint interval.
4. Select **Find routes** and choose a route from the results.
5. Select a checkpoint marker to inspect its estimated arrival and weather conditions.
6. Move the forecast slider to view conditions at sampled points along the selected route.

The highest-ranked route without a No Travel checkpoint is recommended. If every route has a No Travel checkpoint, no route is recommended. The slider shows hours from the current time, while checkpoint markers show the risk at each checkpoint's estimated arrival time.

## API

`GET /api/plan` accepts these query parameters:

| Parameter | Description |
| --- | --- |
| `origin` | Origin location text |
| `destination` | Destination location text |
| `origin_lon`, `origin_lat` | Coordinates of the selected origin |
| `destination_lon`, `destination_lat` | Coordinates of the selected destination |
| `departure` | ISO 8601 date and time with timezone |
| `weight` | Positive load weight in pounds |
| `spacing` | Checkpoint interval in miles: `10`, `25` or `50` |

A successful request returns route geometry, summaries, checkpoints and forecast data. It also creates a `TripPlan` record in PostgreSQL. Invalid input or an upstream service failure returns an error response.

`GET /api/locations?q=...` returns matching location names and coordinates for selection. If coordinates are omitted from a plan request, the backend requires the location text to resolve to a single match.

## Risk calculation

Each checkpoint uses the highest risk calculated from wind speed, hourly rain and hourly snowfall. The wind and load rules can raise that risk. The risk at a checkpoint is assigned to the following route interval. Severe miles include both Severe and No Travel intervals. Where the provided rain or snow ranges overlap at a boundary, the higher category applies.

## Current limitations

- The app requests alternatives from OSRM and tries additional routes through offset waypoints when necessary. OSRM can still return fewer than three distinct routes. It provides car routes and does not account for truck-specific road restrictions.
- The continuous heatmap interpolates risk from checkpoint forecasts. It is an estimate between sampled locations, not a separate gridded weather forecast.
- Weather availability is limited by the Open-Meteo forecast window. A trip extending beyond available forecast data returns an error.
- The public third-party services have usage policies and availability limits.
- Local settings use a development secret fallback and allow all hosts. Configure deployment settings, a secret key, a production server and an `/api` proxy before hosting.


## Run backend tests

```powershell
cd D:\assessment\backend
python manage.py test routing
```

Run the frontend tests from the frontend directory with `npm test`. These cover forecast risk, interpolation, trip submission and API error display. The backend tests mock external services and database writes.
