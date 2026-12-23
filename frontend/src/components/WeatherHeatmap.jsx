import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { forecastRisk, interpolateRisk } from '../utils/weather';

const palette = [[44,155,115], [208,161,54], [232,129,62], [217,79,80], [131,59,112]];

export default function WeatherHeatmap({ checkpoints, hour, weight }) {
  const map = useMap();
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;pointer-events:none;z-index:350';
    map.getContainer().appendChild(canvas);

    function draw() {
      const size = map.getSize();
      canvas.width = size.x;
      canvas.height = size.y;
      const ctx = canvas.getContext('2d');
      const time = new Date(Date.now() + hour * 3600000).toISOString().slice(0, 13);
      const samples = checkpoints.flatMap(point => {
        const risk = forecastRisk(point.forecast.find(item => item.time.slice(0, 13) === time), weight);
        if (risk === null) return [];
        const position = map.latLngToContainerPoint([point.coordinates[1], point.coordinates[0]]);
        return [{ x: position.x, y: position.y, risk }];
      });
      // The radius scales with map zoom so the corridor represents geographic distance.
      const center = map.getCenter();
      const milesInDegrees = 25 / 69;
      const radius = Math.max(12, Math.min(500, Math.abs(map.latLngToContainerPoint([center.lat + milesInDegrees, center.lng]).y - map.latLngToContainerPoint(center).y)));
      const step = 8;
      for (let y = 0; y < size.y; y += step) {
        for (let x = 0; x < size.x; x += step) {
          const result = interpolateRisk(x, y, samples, radius);
          if (!result) continue;
          const low = Math.floor(result.risk);
          const high = Math.min(4, low + 1);
          const fraction = result.risk - low;
          const color = palette[low].map((value, i) => Math.round(value * (1 - fraction) + palette[high][i] * fraction));
          ctx.fillStyle = 'rgba(' + color.join(',') + ',' + (0.3 * result.opacity) + ')';
          ctx.fillRect(x, y, step, step);
        }
      }
    }
    map.on('moveend zoomend resize', draw);
    draw();
    return () => { map.off('moveend zoomend resize', draw); canvas.remove(); };
  }, [map, checkpoints, hour, weight]);
  return null;
}
