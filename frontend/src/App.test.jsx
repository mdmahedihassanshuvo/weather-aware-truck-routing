// @vitest-environment jsdom
import React from 'react';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { beforeEach, afterEach, expect, test, vi } from 'vitest';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div>{children}</div>,
  TileLayer: () => null,
  Polyline: () => null,
  CircleMarker: ({ children }) => <div>{children}</div>,
  Popup: ({ children }) => <div>{children}</div>,
  useMap: () => ({ fitBounds: vi.fn() })
}));
vi.mock('./components/WeatherHeatmap', () => ({ default: () => null }));
import { App } from './App.jsx';

beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test('submits a trip and displays the recommended route', async () => {
  const route = {miles: 100, seconds: 7200, severeMiles: 0, highMiles: 0,
    geometry: {coordinates: [[-87, 41], [-86, 40]]}, checkpoints: []};
  fetch.mockResolvedValue({ok: true, json: async () => ({routes: [route], recommended: 0})});
  render(<App />);
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  await waitFor(() => expect(screen.getByText('RECOMMENDED')).toBeTruthy());
  expect(screen.getByText(/100 mi/)).toBeTruthy();
  expect(fetch.mock.calls[0][0]).toContain('/api/plan?');
});

test('shows an error returned by the API', async () => {
  fetch.mockResolvedValue({ok: false, json: async () => ({error: 'Location not found'})});
  render(<App />);
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Location not found'));
});
