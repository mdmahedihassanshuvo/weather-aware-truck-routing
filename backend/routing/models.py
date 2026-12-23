from django.db import models

class TripPlan(models.Model):
    origin = models.CharField(max_length=255)
    destination = models.CharField(max_length=255)
    departure = models.DateTimeField()
    load_weight = models.FloatField()
    checkpoint_interval = models.PositiveIntegerField()
    routes = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
