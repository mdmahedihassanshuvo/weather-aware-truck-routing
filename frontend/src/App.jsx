import { useState } from 'react';
import TripForm from './components/TripForm';
import RouteOptions from './components/RouteOptions';
import RouteMap from './components/RouteMap';

function initialDeparture() {
  const date = new Date(Date.now() + 3600000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function App() {
  const [origin, setOrigin] = useState('Chicago, IL');
  const [destination, setDestination] = useState('Indianapolis, IN');
  const [originLocation, setOriginLocation] = useState(null);
  const [destinationLocation, setDestinationLocation] = useState(null);
  const [departure, setDeparture] = useState(initialDeparture);
  const [weight, setWeight] = useState('35000');
  const [spacing, setSpacing] = useState('25');
  const [routes, setRoutes] = useState([]);
  const [recommended, setRecommended] = useState(null);
  const [planWeight, setPlanWeight] = useState(0);
  const [selected, setSelected] = useState(0);
  const [hour, setHour] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setRoutes([]);
    setRecommended(null);
    if (!originLocation || !destinationLocation) {
      setError('Search for and select both origin and destination.');
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        origin, destination, departure: new Date(departure).toISOString(), weight, spacing,
        origin_lon: originLocation.coordinates[0], origin_lat: originLocation.coordinates[1],
        destination_lon: destinationLocation.coordinates[0], destination_lat: destinationLocation.coordinates[1],
      });
      const response = await fetch('/api/plan?' + params);
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Unable to reach the backend. Check that the Django server is running on port 8000.');
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to plan this trip. Please try again.');
      if (!Array.isArray(data.routes) || data.routes.length === 0) throw new Error('No routes found between the selected locations.');
      setRoutes(data.routes);
      setRecommended(data.recommended);
      setPlanWeight(+weight);
      setSelected(data.recommended ?? 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <header>
        <div className="brand">
          <span className="mark">↗</span>
          <div><strong>ROUTE WEATHER</strong><small>TRIP PLANNING</small></div>
        </div>
        <span className="header-note">Weather-aware routing for the road ahead</span>
      </header>
      <main>
        <aside>
          <div className="intro">
            <p className="eyebrow">PLAN YOUR TRIP</p>
            <h1>A clearer road ahead.</h1>
            <p>Compare routes and see how weather could affect your drive.</p>
          </div>
          <TripForm
            origin={origin} setOrigin={setOrigin}
            destination={destination} setDestination={setDestination}
            departure={departure} setDeparture={setDeparture}
            weight={weight} setWeight={setWeight}
            spacing={spacing} setSpacing={setSpacing}
            originLocation={originLocation} setOriginLocation={setOriginLocation}
            destinationLocation={destinationLocation} setDestinationLocation={setDestinationLocation}
            onSubmit={submit} loading={loading} error={error}
          />
          <RouteOptions routes={routes} selected={selected} onSelect={setSelected} recommended={recommended} />
        </aside>
        <RouteMap routes={routes} selected={selected} onSelect={setSelected}
          hour={hour} onHourChange={setHour} weight={planWeight} />
      </main>
    </>
  );
}
