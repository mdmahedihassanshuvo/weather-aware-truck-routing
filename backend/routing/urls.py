from django.urls import path
from .views import plan, locations

urlpatterns = [path("plan", plan, name="plan"), path("locations", locations, name="locations")]
