export default function RouteOptions({ routes, selected, onSelect, recommended }) {
  if (!routes.length) return null;

  return (
    <section>
      <div className="sectionhead"><h2>Route options</h2><span>{routes.length} found</span></div>
      {recommended === null && <p className="error">No safe route is recommended because all options contain a No Travel checkpoint.</p>}
      {routes.length < 3 && <p className="hint">The routing service returned {routes.length} option(s) for this trip.</p>}
      {routes.map((route, index) => (
        <button key={index} className={'route ' + (selected === index ? 'selected' : '')} onClick={() => onSelect(index)}>
          <div><strong>Route {index + 1}</strong>{index === recommended && <em>RECOMMENDED</em>}</div>
          <p>{route.miles} mi · {Math.floor(route.seconds / 3600)}h {Math.round(route.seconds % 3600 / 60)}m</p>
          <small>{route.severeMiles} severe / no travel mi &nbsp; · &nbsp; {route.highMiles} high mi</small>
        </button>
      ))}
    </section>
  );
}
