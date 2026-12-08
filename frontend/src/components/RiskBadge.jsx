const styles = {
  CRITICAL: 'bg-red-100 text-red-800', HIGH: 'bg-orange-100 text-orange-800',
  MEDIUM: 'bg-amber-100 text-amber-800', LOW: 'bg-emerald-100 text-emerald-800',
};

export default function RiskBadge({ level }) {
  return <span className={`px-2 py-0.5 rounded text-xs font-semibold ${styles[level] || 'bg-slate-100'}`}>{level}</span>;
}
