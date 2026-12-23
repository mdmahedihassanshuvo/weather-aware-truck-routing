import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap } from 'react-leaflet';
import WeatherHeatmap from './WeatherHeatmap';

const colors = ['#2c9b73', '#d0a136', '#e8813e', '#d94f50', '#833b70'];
const names = ['Low', 'Moderate', 'High', 'Severe', 'No travel'];

function FitRoutes({ routes }) {
  const map = useMap();
  useEffect(() => {
    if (routes.length) {
      const coordinates = routes.flatMap(route => route.geometry.coordinates.map(([x, y]) => [y, x]));
      map.fitBounds(L.latLngBounds(coordinates), { padding: [35, 35] });
    }
  }, [routes, map]);
  return null;
}

export default function RouteMap({ routes, selected, onSelect, hour, onHourChange, weight }) {
  const active = routes[selected];

  return (
    <div className="map-area">
      <MapContainer center={[39.8, -86.2]} zoom={6} className="map">
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitRoutes routes={routes} />
        {routes.map((route, index) => (
          <Polyline key={index}
            positions={route.geometry.coordinates.map(([x, y]) => [y, x])}
            pathOptions={{ color: index === selected ? '#183e64' : '#8195a0', weight: index === selected ? 5 : 3, opacity: index === selected ? 0.9 : 0.6 }}
            eventHandlers={{ click: () => onSelect(index) }}
          />
        ))}
        {active && <WeatherHeatmap checkpoints={active.checkpoints} hour={hour} weight={weight} />}
        {active?.checkpoints.map((point, index) => (
          <CircleMarker key={index} center={[point.coordinates[1], point.coordinates[0]]} radius={6}
            pathOptions={{ color: 'white', weight: 2, fillColor: colors[point.risk], fillOpacity: 1 }}>
            <Popup>
              <b>Mile {point.mile} · {names[point.risk]}</b><br />
              ETA {new Date(point.eta).toLocaleString()}<br />
              Wind {point.wind} mph · Rain {point.rain} in/hr · Snow {point.snow} in/hr
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="map-top">
        <strong>Trip overview</strong>
        <span>{active ? 'Select a checkpoint for its forecast' : 'Your routes will appear here'}</span>
      </div>
      {active && (
        <div className="map-bottom">
          <div className="slider-title"><strong>Weather along the route</strong><span>Now + {hour} hours</span></div>
          <input aria-label="Forecast hours" type="range" min="0" max="48" value={hour} onChange={event => onHourChange(+event.target.value)} />
          <div className="legend">{names.map((name, index) => <span key={name}><i style={{ background: colors[index] }} />{name}</span>)}</div>
          <small>Shading interpolates forecast risk between checkpoints; conditions away from them are estimates. Markers show risk at estimated arrival.</small>
        </div>
      )}
    </div>
  );
}
