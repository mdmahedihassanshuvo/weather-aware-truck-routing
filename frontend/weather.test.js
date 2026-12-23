import test from 'node:test';
import assert from 'node:assert/strict';
import { forecastRisk, interpolateRisk } from './weather.js';

test('forecast risk follows precipitation and load boundaries', () => {
  assert.equal(forecastRisk({wind: 0, rain: 1, snow: 0}, 10000), 3);
  assert.equal(forecastRisk({wind: 0, rain: 1.0000001, snow: 0}, 10000), 4);
  assert.equal(forecastRisk({wind: 0, rain: 0, snow: 3.0000001}, 10000), 4);
  assert.equal(forecastRisk({wind: 45, rain: 0, snow: 0}, 30001), 4);
  assert.equal(forecastRisk(null, 30001), null);
});

test('heatmap interpolates samples and fades outside the corridor', () => {
  const samples = [{x: 0, y: 0, risk: 0}, {x: 10, y: 0, risk: 4}];
  assert.equal(interpolateRisk(0, 0, samples, 20).risk, 0);
  assert.equal(interpolateRisk(5, 0, samples, 20).risk, 2);
  assert.equal(interpolateRisk(100, 100, samples, 20), null);
});
