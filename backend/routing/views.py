import math
from datetime import datetime, timedelta, timezone
import requests
from django.http import JsonResponse
from .models import TripPlan

def fetch(url, params):
    response = requests.get(url, params=params, headers={"User-Agent": "WeatherTruckAssessment/1.0"}, timeout=30)
    response.raise_for_status()
    return response.json()

def search_locations(query):
    results = fetch("https://nominatim.openstreetmap.org/search", {"q": query, "format": "json", "limit": 5})
    return [{"label": item["display_name"], "coordinates": [float(item["lon"]), float(item["lat"])]} for item in results]

def locations(request):
    query = request.GET.get("q", "").strip()
    if len(query) < 3:
        return JsonResponse({"error": "Enter at least 3 characters."}, status=400)
    try:
        return JsonResponse({"locations": search_locations(query)})
    except (requests.RequestException, KeyError, ValueError, TypeError):
        return JsonResponse({"error": "Unable to search locations. Please try again."}, status=502)

def geocode(query):
    results = search_locations(query)
    if not results:
        raise ValueError("Location not found: " + query)
    if len(results) > 1:
        raise ValueError("Multiple locations found. Select a specific location.")
    return results[0]["coordinates"]

def selected_coordinates(request, prefix, label):
    lon = request.GET.get(prefix + "_lon")
    lat = request.GET.get(prefix + "_lat")
    if lon is None and lat is None:
        return geocode(label)
    if lon is None or lat is None:
        raise ValueError("Select a complete location.")
    lon, lat = float(lon), float(lat)
    if not math.isfinite(lon) or not math.isfinite(lat) or not (-180 <= lon <= 180 and -90 <= lat <= 90):
        raise ValueError("Invalid location coordinates.")
    return [lon, lat]

def distance(a, b):
    lat1, lat2 = map(math.radians, (a[1], b[1]))
    dlat = lat2-lat1
    dlon = math.radians(b[0]-a[0])
    return 3958.8 * 2 * math.asin(min(1, math.sqrt(math.sin(dlat/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin(dlon/2)**2)))

def classify(wind, rain, snow, weight):
    def level(value, limits):
        return sum(value >= limit for limit in limits)
    risk = max(level(wind, [25,35,45,55]), level(rain, [.10,.25,.50]) + (rain > 1), level(snow, [.5,1,2]) + (snow > 3))
    if wind >= 45 and weight > 30000:
        risk = 4
    elif wind >= 35 and weight > 40000:
        risk = max(risk, 3)
    return risk

def weather(points):
    data = fetch("https://api.open-meteo.com/v1/forecast", {
        "latitude": ",".join(str(p[1]) for p in points),
        "longitude": ",".join(str(p[0]) for p in points),
        "hourly": "wind_speed_10m,rain,snowfall", "wind_speed_unit": "mph",
        "precipitation_unit": "inch", "timezone": "GMT", "forecast_days": 8})
    return data if isinstance(data, list) else [data]

def plan(request):
    try:
        origin = request.GET.get("origin", "").strip()
        destination = request.GET.get("destination", "").strip()
        weight = float(request.GET.get("weight", "0"))
        spacing = int(request.GET.get("spacing", "25"))
        departure = datetime.fromisoformat(request.GET.get("departure", "").replace("Z", "+00:00"))
        if departure.tzinfo is None:
            raise ValueError("Departure must include a timezone.")
        departure = departure.astimezone(timezone.utc)
        if not origin or not destination or not math.isfinite(weight) or weight <= 0 or spacing not in (10,25,50):
            raise ValueError("Enter locations, a positive load weight, and a valid checkpoint interval.")
        if departure < datetime.now(timezone.utc)-timedelta(hours=1) or departure > datetime.now(timezone.utc)+timedelta(days=6):
            raise ValueError("Choose a departure within the next six days.")
        start = selected_coordinates(request, "origin", origin)
        end = selected_coordinates(request, "destination", destination)
        try:
            route_data = fetch(f"https://router.project-osrm.org/route/v1/driving/{start[0]},{start[1]};{end[0]},{end[1]}", {"alternatives":"3","overview":"full","geometries":"geojson","steps":"false"})
        except requests.HTTPError as exc:
            try:
                code = exc.response.json().get("code") if exc.response is not None else None
            except (ValueError, AttributeError):
                code = None
            if code in ("NoRoute", "NoSegment"):
                raise ValueError("No routes found between the selected locations.") from exc
            raise
        routes = route_data.get("routes", [])[:3]
        if len(routes) < 3:
            dx, dy = end[0] - start[0], end[1] - start[1]
            for offset in (0.12, -0.12, 0.25, -0.25):
                waypoint = [(start[0] + end[0]) / 2 - dy * offset, (start[1] + end[1]) / 2 + dx * offset]
                try:
                    alternative = fetch(f"https://router.project-osrm.org/route/v1/driving/{start[0]},{start[1]};{waypoint[0]},{waypoint[1]};{end[0]},{end[1]}", {"overview": "full", "geometries": "geojson", "steps": "false"})["routes"][0]
                    if all(abs(alternative["distance"] - existing["distance"]) > 1609.344 for existing in routes):
                        routes.append(alternative)
                except (requests.RequestException, KeyError, IndexError):
                    continue
                if len(routes) == 3:
                    break
        if not routes:
            raise ValueError("No routes found between the selected locations.")
        result = []
        for route in routes:
            coords = route["geometry"]["coordinates"]
            lengths = [0]
            for a,b in zip(coords, coords[1:]):
                lengths.append(lengths[-1]+distance(a,b))
            miles = route["distance"]/1609.344
            duration = route["duration"]
            targets = [i*spacing for i in range(int(miles//spacing)+1)]
            if not targets or targets[-1] < miles:
                targets.append(miles)
            if len(targets) > 100:
                raise ValueError("Route exceeds 100 checkpoints. Choose a larger interval.")
            points = []
            j = 1
            for target in targets:
                wanted = lengths[-1] * target / miles if miles else 0
                while j < len(lengths)-1 and lengths[j] < wanted:
                    j += 1
                fraction = (wanted-lengths[j-1])/(lengths[j]-lengths[j-1]) if lengths[j] != lengths[j-1] else 0
                points.append([coords[j-1][k]+fraction*(coords[j][k]-coords[j-1][k]) for k in (0,1)])
            forecasts = weather(points)
            if not isinstance(forecasts, list) or len(forecasts) != len(points):
                raise ValueError("Weather data is incomplete for this route.")
            checkpoints = []
            severe = high = weighted = 0
            for i, (point, forecast) in enumerate(zip(points, forecasts)):
                eta = departure + timedelta(seconds=duration*(targets[i]/miles if miles else 0))
                hours = forecast["hourly"]["time"]
                hour = eta.replace(minute=0,second=0,microsecond=0).strftime("%Y-%m-%dT%H:%M")
                if hour not in hours:
                    raise ValueError("The trip extends beyond the available weather forecast.")
                idx = hours.index(hour)
                hourly = forecast["hourly"]
                if any(not isinstance(hourly.get(key), list) or len(hourly[key]) != len(hours) for key in ("wind_speed_10m", "rain", "snowfall")):
                    raise ValueError("Weather data is incomplete for this route.")
                for key in ("wind_speed_10m", "rain", "snowfall"):
                    if any(not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0 for value in hourly[key]):
                        raise ValueError("Weather data is incomplete for this route.")
                wind, rain, snow = (hourly[key][idx] for key in ("wind_speed_10m","rain","snowfall"))
                risk = classify(wind,rain,snow,weight)
                segment = targets[i+1]-targets[i] if i+1<len(targets) else 0
                severe += segment if risk >= 3 else 0
                high += segment if risk == 2 else 0
                weighted += risk*segment
                checkpoints.append({"coordinates":point,"mile":round(targets[i],1),"eta":eta.isoformat(),"wind":wind,"rain":rain,"snow":snow,"risk":risk, "forecast": [{"time": t, "wind": w, "rain": r, "snow": s} for t,w,r,s in zip(hours,hourly["wind_speed_10m"],hourly["rain"],hourly["snowfall"])]})
            result.append({"geometry":route["geometry"],"miles":round(miles,1),"seconds":duration,"checkpoints":checkpoints,"severeMiles":round(severe,1),"highMiles":round(high,1),"averageRisk":round(weighted/miles,2) if miles else 0})
        result.sort(key=lambda r:(r["severeMiles"],r["highMiles"],r["averageRisk"],r["seconds"]))
        TripPlan.objects.create(origin=origin, destination=destination, departure=departure, load_weight=weight, checkpoint_interval=spacing, routes=result)
        return JsonResponse({"routes":result, "recommended": next((i for i, route in enumerate(result) if all(point["risk"] < 4 for point in route["checkpoints"])), None)})
    except (ValueError, KeyError, IndexError, TypeError, requests.RequestException) as exc:
        return JsonResponse({"error":str(exc)}, status=400)

