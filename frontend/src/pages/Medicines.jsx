import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';

export default function Medicines() {
  const { data, error, loading } = useApi(() => api.medicines());
  if (loading) return <p>Loading…</p>;
  if (error) return <p className="text-red-700">{error}</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-brand-dark">Medicine catalogue</h1>
      <table className="w-full text-sm bg-white border border-slate-200 rounded-lg">
        <thead className="bg-brand-light text-left"><tr><th className="p-2">Name</th><th className="p-2">Form</th><th className="p-2">Category</th><th className="p-2">Lead time (d)</th><th className="p-2">Safety (d)</th></tr></thead>
        <tbody>{data.map((m) => <tr key={m.id} className="border-t"><td className="p-2">{m.name} {m.strength}</td><td className="p-2">{m.dosageForm}</td><td className="p-2">{m.category}</td><td className="p-2">{m.supplierLeadTimeDays}</td><td className="p-2">{m.safetyStockDays}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
