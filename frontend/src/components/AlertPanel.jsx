import RiskBadge from './RiskBadge.jsx';

/** Lists the most urgent stockout predictions, each with the reason behind it. */
export default function AlertPanel({ predictions }) {
  const urgent = (predictions || []).filter((p) => p.riskLevel === 'CRITICAL' || p.riskLevel === 'HIGH').slice(0, 6);
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4">
      <h2 className="font-semibold mb-3">Stockout alerts</h2>
      {urgent.length === 0 && <p className="text-sm text-slate-500">No critical or high risks.</p>}
      <ul className="space-y-3">
        {urgent.map((p) => (
          <li key={p.hospitalId + p.medicineId} className="text-sm">
            <div className="flex items-center gap-2"><RiskBadge level={p.riskLevel} /><b>{p.medicineName}</b> at {p.hospitalName}</div>
            <p className="text-slate-600 mt-1">{p.reason}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
