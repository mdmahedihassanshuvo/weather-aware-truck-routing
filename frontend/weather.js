export function forecastRisk(forecast, weight) {
  if (!forecast || [forecast.wind, forecast.rain, forecast.snow].some(value => value == null)) return null;
  const level = (value, limits) => limits.filter(limit => value >= limit).length;
  let risk = Math.max(
    level(forecast.wind, [25, 35, 45, 55]),
    level(forecast.rain, [0.1, 0.25, 0.5]) + (forecast.rain > 1),
    level(forecast.snow, [0.5, 1, 2]) + (forecast.snow > 3)
  );
  if (forecast.wind >= 45 && weight > 30000) risk = 4;
  else if (forecast.wind >= 35 && weight > 40000) risk = Math.max(risk, 3);
  return risk;
}

export function interpolateRisk(x, y, samples, radius) {
  let sum = 0;
  let total = 0;
  let nearest = Infinity;
  for (const sample of samples) {
    const distance = Math.hypot(x - sample.x, y - sample.y);
    nearest = Math.min(nearest, distance);
    if (distance < 1) return { risk: sample.risk, opacity: 1 };
    const weight = 1 / (distance * distance);
    sum += sample.risk * weight;
    total += weight;
  }
  if (!total || nearest >= radius) return null;
  return { risk: sum / total, opacity: Math.min(1, (radius - nearest) / (radius * 0.35)) };
}
