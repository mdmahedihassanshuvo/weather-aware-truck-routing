import { useState } from 'react';

export default function LocationField({ label, value, onChange, selected, onSelect }) {
  const [options, setOptions] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function search() {
    setMessage('');
    setOptions([]);
    setLoading(true);
    try {
      const response = await fetch('/api/locations?' + new URLSearchParams({ q: value }));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Location search failed.');
      setOptions(data.locations);
      if (!data.locations.length) setMessage('No matching locations found.');
    } catch (error) {
      setMessage(error.message || 'Location search failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="location-field">
      <label>{label}
        <input value={value} onChange={event => { onChange(event.target.value); onSelect(null); setOptions([]); setMessage(''); }} required />
      </label>
      <button type="button" className="location-search" onClick={search} disabled={loading}>
        {loading ? 'Searching…' : 'Find location'}
      </button>
      {selected && <p className="location-selected">Selected: {selected.label}</p>}
      {message && <p className="error" role="alert">{message}</p>}
      {options.length > 0 && (
        <ul className="location-results" aria-label={label + ' search results'}>
          {options.map((option, index) => (
            <li key={index}>
              <button type="button" onClick={() => { onChange(option.label); onSelect(option); setOptions([]); }}>
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
