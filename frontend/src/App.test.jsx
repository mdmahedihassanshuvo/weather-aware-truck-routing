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
async function selectLocations() {
  const response = label => ({ok: true, json: async () => ({locations: [{label, coordinates: [-87, 41]}]})});
  fetch.mockResolvedValueOnce(response('Chicago, Illinois, United States'));
  fetch.mockResolvedValueOnce(response('Indianapolis, Indiana, United States'));
  const buttons = screen.getAllByRole('button', {name: 'Find location'});
  fireEvent.click(buttons[0]);
  fireEvent.click(await screen.findByRole('button', {name: 'Chicago, Illinois, United States'}));
  fireEvent.click(buttons[1]);
  fireEvent.click(await screen.findByRole('button', {name: 'Indianapolis, Indiana, United States'}));
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test('submits a trip and displays the recommended route', async () => {
  const route = {miles: 100, seconds: 7200, severeMiles: 0, highMiles: 0,
    geometry: {coordinates: [[-87, 41], [-86, 40]]}, checkpoints: []};
  fetch.mockResolvedValue({ok: true, headers: new Headers({'content-type': 'application/json'}), json: async () => ({routes: [route], recommended: 0})});
  render(<App />);
  await selectLocations();
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  await waitFor(() => expect(screen.getByText('RECOMMENDED')).toBeTruthy());
  expect(screen.getByText(/100 mi/)).toBeTruthy();
  expect(fetch.mock.calls[2][0]).toContain('origin_lon=');
});

test('shows an error returned by the API', async () => {
  fetch.mockResolvedValue({ok: false, headers: new Headers({'content-type': 'application/json'}), json: async () => ({error: 'Location not found'})});
  render(<App />);
  await selectLocations();
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Location not found'));
});

test('explains when the backend proxy returns a non-JSON error', async () => {
  fetch.mockResolvedValue({ok: false, headers: new Headers({'content-type': 'text/plain'})});
  render(<App />);
  await selectLocations();
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/backend.*port 8000/i));
});

test('reports empty route results', async () => {
  fetch.mockResolvedValue({ok: true, headers: new Headers({'content-type': 'application/json'}), json: async () => ({routes: []})});
  render(<App />);
  await selectLocations();
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/no routes found/i));
});

test('requires explicit location selections', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', {name: /find routes/i}));
  expect(screen.getByRole('alert').textContent).toMatch(/select both/i);
  expect(fetch).not.toHaveBeenCalled();
});
