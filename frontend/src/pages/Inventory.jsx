import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';
import InventoryTable from '../components/InventoryTable.jsx';

export default function Inventory() {
  const hospitals = useApi(() => api.hospitals());
  const medicines = useApi(() => api.medicines());
  const [hospitalId, setHospitalId] = useState('');
  const batches = useApi(() => (hospitalId ? api.inventory(hospitalId) : Promise.resolve([])), [hospitalId]);
  const [form, setForm] = useState({ medicineId: '', batchNumber: '', quantity: 0, expiryDate: '' });
  const [msg, setMsg] = useState(null);

  useEffect(() => { if (!hospitalId && hospitals.data?.length) setHospitalId(hospitals.data[0].id); }, [hospitals.data, hospitalId]);

  if (hospitals.loading || medicines.loading) return <p>Loading…</p>;
  const nameOf = (id) => medicines.data.find((m) => m.id === id)?.name || id;

  const save = async () => {
    setMsg(null);
    try {
      await api.saveBatch({ ...form, hospitalId, quantity: Number(form.quantity) });
      setMsg('Saved.'); batches.reload();
    } catch (e) { setMsg(e.message); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-brand-dark">Inventory</h1>
      <select className="border rounded px-3 py-2" value={hospitalId} onChange={(e) => setHospitalId(e.target.value)}>
        {hospitals.data.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
      </select>
      {batches.error ? <p className="text-red-700">{batches.error}</p> : <InventoryTable batches={batches.data || []} medicineName={nameOf} />}
      <div className="bg-white border rounded-lg p-4 grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
        <select className="border rounded px-2 py-2" value={form.medicineId} onChange={(e) => setForm({ ...form, medicineId: e.target.value })}>
          <option value="">Medicine</option>{medicines.data.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <input className="border rounded px-2 py-2" placeholder="Batch no." value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} />
        <input className="border rounded px-2 py-2" type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        <input className="border rounded px-2 py-2" type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
        <button onClick={save} className="bg-brand text-white rounded py-2">Add / update batch</button>
        {msg && <p className="col-span-full text-sm">{msg}</p>}
      </div>
    </div>
  );
}
