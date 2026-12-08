import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import FacilityMap from '../components/FacilityMap.jsx';

const initialForm = {
  name: '',
  facilityCode: '',
  address: '',
  latitude: '',
  longitude: '',
};

export default function Hospitals() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState(initialForm);

  async function loadHospitals() {
    try {
      setLoading(true);
      setError('');
      const hospitals = await api.hospitals();
      setData(hospitals);
    } catch (err) {
      setError(err.message || 'Unable to load facilities');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHospitals();
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);

    if (!form.name.trim() || !form.facilityCode.trim() || !form.address.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    if (
      form.latitude.trim() === '' ||
      form.longitude.trim() === '' ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180
    ) {
      setError('Enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }

    try {
      setSaving(true);

      await api.createHospital({
        name: form.name.trim(),
        facilityCode: form.facilityCode.trim(),
        address: form.address.trim(),
        latitude,
        longitude,
        active: true,
      });

      await loadHospitals();

      setForm(initialForm);
      setShowForm(false);
      setSuccess('Hospital added successfully!');
    } catch (err) {
      setError(err.message || 'Unable to add hospital');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Loading facilities...</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-dark">
          Facilities
        </h1>

        <button
          onClick={() => {
            setShowForm(!showForm);
            setError('');
            setSuccess('');
          }}
          className="rounded-lg bg-brand-dark px-4 py-2 text-white hover:opacity-90"
        >
          {showForm ? 'Cancel' : '+ Add Hospital'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg bg-green-50 p-3 text-green-700">
          {success}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border bg-white p-5 shadow-sm"
        >
          <h2 className="text-lg font-semibold">Register New Hospital</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1">
              <span className="text-sm font-medium">Hospital Name *</span>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                placeholder="Enter hospital name"
                className="w-full rounded border p-2"
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">Facility Code *</span>
              <input
                name="facilityCode"
                value={form.facilityCode}
                onChange={handleChange}
                required
                placeholder="e.g. HOSP-001"
                className="w-full rounded border p-2"
              />
            </label>

            <label className="space-y-1 md:col-span-2">
              <span className="text-sm font-medium">Address *</span>
              <input
                name="address"
                value={form.address}
                onChange={handleChange}
                required
                placeholder="Enter complete hospital address"
                className="w-full rounded border p-2"
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">Latitude *</span>
              <input
                type="number"
                step="any"
                name="latitude"
                value={form.latitude}
                onChange={handleChange}
                required
                placeholder="e.g. 26.8467"
                className="w-full rounded border p-2"
              />
            </label>

            <label className="space-y-1">
              <span className="text-sm font-medium">Longitude *</span>
              <input
                type="number"
                step="any"
                name="longitude"
                value={form.longitude}
                onChange={handleChange}
                required
                placeholder="e.g. 80.9462"
                className="w-full rounded border p-2"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-green-700 px-5 py-2 text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Hospital'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-light text-left">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Code</th>
              <th className="p-3">Address</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>

          <tbody>
            {data.map((h) => (
              <tr key={h.id} className="border-t">
                <td className="p-3">{h.name}</td>
                <td className="p-3">{h.facilityCode}</td>
                <td className="p-3">{h.address}</td>
                <td className="p-3">
                  {h.active ? 'Active' : 'Inactive'}
                </td>
              </tr>
            ))}

            {data.length === 0 && (
              <tr>
                <td colSpan="4" className="p-4 text-center text-slate-500">
                  No hospitals found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <FacilityMap hospitals={data} />
    </div>
  );
}