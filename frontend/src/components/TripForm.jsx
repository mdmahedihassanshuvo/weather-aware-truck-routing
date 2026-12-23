import LocationField from './LocationField';

export default function TripForm({
  origin, setOrigin, destination, setDestination, departure, setDeparture,
  weight, setWeight, spacing, setSpacing, onSubmit, loading, error,
  originLocation, setOriginLocation, destinationLocation, setDestinationLocation,
}) {
  return (
    <form onSubmit={onSubmit}>
      <LocationField label="Origin" value={origin} onChange={setOrigin} selected={originLocation} onSelect={setOriginLocation} />
      <LocationField label="Destination" value={destination} onChange={setDestination} selected={destinationLocation} onSelect={setDestinationLocation} />
      <div className="grid">
        <label>Departure<input type="datetime-local" value={departure} onChange={event => setDeparture(event.target.value)} required /></label>
        <label>Load weight (lb)<input type="number" min="1" value={weight} onChange={event => setWeight(event.target.value)} required /></label>
      </div>
      <label>Checkpoint interval
        <select value={spacing} onChange={event => setSpacing(event.target.value)}>
          <option value="10">Every 10 miles</option>
          <option value="25">Every 25 miles</option>
          <option value="50">Every 50 miles</option>
        </select>
      </label>
      <button disabled={loading}>{loading ? 'Checking routes and weather…' : 'Find routes'} <span>→</span></button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
