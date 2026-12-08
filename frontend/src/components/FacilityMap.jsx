// Placeholder for the "build next" facility map (e.g. Leaflet). Shows facility coordinates for now.
export default function FacilityMap({ hospitals }) {
  return (
    <ul className="text-sm text-slate-600 space-y-1">
      {hospitals.map((h) => <li key={h.id}>{h.name}: {h.latitude.toFixed(3)}, {h.longitude.toFixed(3)}</li>)}
    </ul>
  );
}
