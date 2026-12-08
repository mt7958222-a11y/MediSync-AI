export default function StatCard({ label, value, tone = 'default' }) {
  const tones = { default: 'text-brand-dark', danger: 'text-red-700', warn: 'text-amber-600' };
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-3xl font-semibold mt-1 ${tones[tone]}`}>{value}</div>
    </div>
  );
}
