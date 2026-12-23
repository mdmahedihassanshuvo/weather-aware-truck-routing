from django.test import SimpleTestCase
from .views import classify

class RiskTests(SimpleTestCase):
    def test_precipitation_boundaries(self):
        for rain, expected in [(0.099, 0), (0.1, 1), (0.25, 2), (0.5, 3), (1.0, 3), (1.0000001, 4)]:
            with self.subTest(rain=rain):
                self.assertEqual(classify(0, rain, 0, 10000), expected)
        for snow, expected in [(0.49, 0), (0.5, 1), (1, 2), (2, 3), (3, 3), (3.0000001, 4)]:
            with self.subTest(snow=snow):
                self.assertEqual(classify(0, 0, snow, 10000), expected)

    def test_load_and_wind_boundaries(self):
        for wind, weight, expected in [(24, 10000, 0), (25, 10000, 1), (35, 10000, 2), (35, 40001, 3), (45, 30000, 3), (45, 30001, 4), (55, 1, 4)]:
            with self.subTest(wind=wind, weight=weight):
                self.assertEqual(classify(wind, 0, 0, weight), expected)
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from django.test import RequestFactory

class PlanApiTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.departure = (datetime.now(timezone.utc) + timedelta(hours=2)).replace(minute=0, second=0, microsecond=0)
        self.params = {"origin": "A", "destination": "B", "departure": self.departure.isoformat(), "weight": "20000", "spacing": "25"}

    def call(self, params=None):
        from .views import plan
        return plan(self.factory.get("/api/plan", params or self.params))

    def test_invalid_inputs(self):
        for field, value in [("weight", "0"), ("spacing", "7"), ("origin", ""), ("departure", "invalid")]:
            with self.subTest(field=field):
                params = {**self.params, field: value}
                self.assertEqual(self.call(params).status_code, 400)

    @patch("routing.views.TripPlan.objects.create")
    @patch("routing.views.weather")
    @patch("routing.views.fetch")
    @patch("routing.views.geocode")
    def test_route_ranking_checkpoints_and_saved_plan(self, geocode, fetch, weather, create):
        geocode.side_effect = [[0, 0], [1, 0]]
        def route(miles, seconds):
            return {"distance": miles * 1609.344, "duration": seconds, "geometry": {"coordinates": [[0, 0], [1, 0]], "type": "LineString"}}
        fetch.return_value = {"routes": [route(50, 4000), route(60, 6000), route(70, 7000)]}
        def forecasts(points):
            times = [(self.departure + timedelta(hours=i)).strftime("%Y-%m-%dT%H:%M") for i in range(10)]
            return [{"hourly": {"time": times, "wind_speed_10m": [10]*10, "rain": [0]*10, "snowfall": [0]*10}} for _ in points]
        weather.side_effect = forecasts
        response = self.call()
        data = response.json() if hasattr(response, "json") else __import__("json").loads(response.content)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(data["routes"]), 3)
        self.assertEqual(data["recommended"], 0)
        self.assertEqual([p["mile"] for p in data["routes"][0]["checkpoints"]], [0, 25, 50])
        create.assert_called_once()

    @patch("routing.views.TripPlan.objects.create")
    @patch("routing.views.weather")
    @patch("routing.views.fetch")
    @patch("routing.views.geocode")
    def test_no_travel_has_no_recommendation(self, geocode, fetch, weather, create):
        geocode.side_effect = [[0, 0], [1, 0]]
        route = {"distance": 10 * 1609.344, "duration": 60, "geometry": {"coordinates": [[0, 0], [1, 0]], "type": "LineString"}}
        fetch.return_value = {"routes": [route, route, route]}
        hour = self.departure.strftime("%Y-%m-%dT%H:%M")
        weather.side_effect = lambda points: [{"hourly": {"time": [hour], "wind_speed_10m": [55], "rain": [0], "snowfall": [0]}} for _ in points]
        import json
        data = json.loads(self.call().content)
        self.assertIsNone(data["recommended"])
    @patch("routing.views.TripPlan.objects.create")
    @patch("routing.views.weather")
    @patch("routing.views.fetch")
    @patch("routing.views.geocode")
    def test_incomplete_weather_is_rejected(self, geocode, fetch, weather, create):
        geocode.side_effect = [[0, 0], [1, 0]]
        route = {"distance": 10 * 1609.344, "duration": 60, "geometry": {"coordinates": [[0, 0], [1, 0]], "type": "LineString"}}
        fetch.return_value = {"routes": [route, route, route]}
        weather.return_value = []
        response = self.call()
        self.assertEqual(response.status_code, 400)
        self.assertIn("incomplete", __import__("json").loads(response.content)["error"])
        create.assert_not_called()

    @patch("routing.views.TripPlan.objects.create")
    @patch("routing.views.fetch")
    @patch("routing.views.geocode")
    def test_no_routes_returns_error(self, geocode, fetch, create):
        geocode.side_effect = [[0, 0], [1, 0]]
        fetch.return_value = {"routes": []}
        response = self.call()
        self.assertEqual(response.status_code, 400)
        self.assertIn("No routes found", __import__("json").loads(response.content)["error"])
        create.assert_not_called()

    @patch("routing.views.fetch")
    def test_location_search_returns_distinguishable_results(self, fetch):
        from .views import locations
        fetch.return_value = [
            {"display_name": "Springfield, Illinois, USA", "lon": "-89.6", "lat": "39.8"},
            {"display_name": "Springfield, Massachusetts, USA", "lon": "-72.6", "lat": "42.1"},
        ]
        import json
        response = locations(self.factory.get("/api/locations", {"q": "Springfield"}))
        results = json.loads(response.content)["locations"]
        self.assertEqual(len(results), 2)
        self.assertNotEqual(results[0]["coordinates"], results[1]["coordinates"])
        self.assertIn("Illinois", results[0]["label"])
    @patch("routing.views.TripPlan.objects.create")
    @patch("routing.views.weather")
    @patch("routing.views.fetch")
    @patch("routing.views.geocode")
    def test_missing_forecast_value_is_rejected(self, geocode, fetch, weather, create):
        geocode.side_effect = [[0, 0], [1, 0]]
        route = {"distance": 10 * 1609.344, "duration": 60, "geometry": {"coordinates": [[0, 0], [1, 0]], "type": "LineString"}}
        fetch.return_value = {"routes": [route, route, route]}
        hour = self.departure.strftime("%Y-%m-%dT%H:%M")
        weather.side_effect = lambda points: [{"hourly": {"time": [hour, "later"], "wind_speed_10m": [5, None], "rain": [0, 0], "snowfall": [0, 0]}} for _ in points]
        response = self.call()
        self.assertEqual(response.status_code, 400)
        create.assert_not_called()
