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
