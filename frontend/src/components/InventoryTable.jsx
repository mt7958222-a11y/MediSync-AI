export default function InventoryTable({ batches, medicineName }) {
  return (
    <table className="w-full text-sm bg-white border border-slate-200 rounded-lg overflow-hidden">
      <thead className="bg-brand-light text-left text-brand-dark">
        <tr><th className="p-2">Medicine</th><th className="p-2">Batch</th><th className="p-2">Quantity</th><th className="p-2">Expiry</th><th className="p-2">Status</th></tr>
      </thead>
      <tbody>
        {batches.map((b) => (
          <tr key={b.id} className="border-t border-slate-100">
            <td className="p-2">{medicineName(b.medicineId)}</td><td className="p-2">{b.batchNumber}</td>
            <td className="p-2">{b.quantity}</td><td className="p-2">{b.expiryDate}</td><td className="p-2">{b.status}</td>
          </tr>
        ))}
        {batches.length === 0 && <tr><td className="p-3 text-slate-500" colSpan={5}>No batches.</td></tr>}
      </tbody>
    </table>
  );
}
