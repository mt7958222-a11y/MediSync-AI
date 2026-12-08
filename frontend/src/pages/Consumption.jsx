import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function Consumption() {
  const [hospitals, setHospitals] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [records, setRecords] = useState([]);

  const [form, setForm] = useState({
    hospitalId: '',
    medicineId: '',
    date: new Date().toISOString().slice(0, 10),
    quantityUsed: ''
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadData() {
    try {
      const [hospitalData, medicineData, recordData] = await Promise.all([
        api.hospitals(),
        api.medicines(),
        api.consumption()
      ]);

      setHospitals(hospitalData || []);
      setMedicines(medicineData || []);
      setRecords(recordData || []);

      setForm((previous) => ({
        ...previous,
        hospitalId: previous.hospitalId || hospitalData?.[0]?.id || '',
        medicineId: previous.medicineId || medicineData?.[0]?.id || ''
      }));
    } catch (err) {
      setError(err.message || 'Unable to load consumption data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const quantity = Number(form.quantityUsed);

    if (!form.hospitalId || !form.medicineId || !form.date || !Number.isInteger(quantity) || quantity <= 0) {
      setError('Please enter valid consumption details.');
      return;
    }

    if (form.date > new Date().toISOString().slice(0, 10)) {
      setError('Consumption date cannot be in the future.');
      return;
    }

    try {
      setSaving(true);

      await api.saveConsumption({
        hospitalId: form.hospitalId,
        medicineId: form.medicineId,
        date: form.date,
        quantityUsed: quantity
      });

      setSuccess('Consumption record saved successfully.');

      setForm((previous) => ({
        ...previous,
        quantityUsed: ''
      }));

      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to save consumption record.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Loading consumption data…</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-brand-dark">
        Medicine Consumption
      </h1>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 max-w-2xl"
      >
        <h2 className="text-lg font-semibold">Record Medicine Consumption</h2>

        <div>
          <label className="block text-sm font-medium mb-1">Hospital</label>
          <select
            name="hospitalId"
            value={form.hospitalId}
            onChange={handleChange}
            required
            className="w-full border rounded p-2"
          >
            <option value="">Select hospital</option>
            {hospitals.filter((h) => h.active).map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Medicine</label>
          <select
            name="medicineId"
            value={form.medicineId}
            onChange={handleChange}
            required
            className="w-full border rounded p-2"
          >
            <option value="">Select medicine</option>
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Consumption Date</label>
          <input
            type="date"
            name="date"
            value={form.date}
            max={new Date().toISOString().slice(0, 10)}
            onChange={handleChange}
            required
            className="w-full border rounded p-2"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Quantity Used</label>
          <input
            type="number"
            name="quantityUsed"
            min="1"
            step="1"
            value={form.quantityUsed}
            onChange={handleChange}
            placeholder="Enter quantity consumed"
            required
            className="w-full border rounded p-2"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-brand-dark text-white px-5 py-2 rounded disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Consumption'}
        </button>

        {error && <p className="text-red-700 text-sm">{error}</p>}
        {success && <p className="text-green-700 text-sm">{success}</p>}
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Consumption History</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-sm bg-white border border-slate-200 rounded-lg">
            <thead className="bg-brand-light text-left">
              <tr>
                <th className="p-2">Hospital ID</th>
                <th className="p-2">Medicine ID</th>
                <th className="p-2">Date</th>
                <th className="p-2">Quantity Used</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.hospitalId}</td>
                  <td className="p-2">{r.medicineId}</td>
                  <td className="p-2">{r.date}</td>
                  <td className="p-2">{r.quantityUsed}</td>
                </tr>
              ))}

              {records.length === 0 && (
                <tr>
                  <td colSpan="4" className="p-4 text-center text-slate-500">
                    No consumption records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}