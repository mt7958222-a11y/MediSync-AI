import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Suppliers() {
  const { user } = useAuth();

  const isAdmin = user?.role === 'ADMIN';

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    gstNumber: '',
  });

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const data = await api.suppliers();
      setSuppliers(data || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError('');
      setMessage('');

      await api.createSupplier(form);

      setMessage('Supplier created successfully!');

      setForm({
        name: '',
        contactPerson: '',
        email: '',
        phone: '',
        address: '',
        gstNumber: '',
      });

      await loadSuppliers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Supplier Management
        </h1>
        <p className="text-sm text-slate-500">
          Manage medicine suppliers and their contact information.
        </p>
      </div>

      {message && (
        <div className="rounded-lg bg-green-100 p-3 text-green-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-100 p-3 text-red-700">
          {error}
        </div>
      )}

      {isAdmin && (
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-800">
            Add New Supplier
          </h2>

          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">

            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Supplier Name *"
              required
              className="rounded-lg border p-3"
            />

            <input
              name="contactPerson"
              value={form.contactPerson}
              onChange={handleChange}
              placeholder="Contact Person"
              className="rounded-lg border p-3"
            />

            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Email Address"
              className="rounded-lg border p-3"
            />

            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="Phone Number"
              className="rounded-lg border p-3"
            />

            <input
              name="address"
              value={form.address}
              onChange={handleChange}
              placeholder="Address"
              className="rounded-lg border p-3"
            />

            <input
              name="gstNumber"
              value={form.gstNumber}
              onChange={handleChange}
              placeholder="GST Number"
              className="rounded-lg border p-3"
            />

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Add Supplier'}
              </button>
            </div>

          </form>
        </div>
      )}

      <div className="rounded-xl border bg-white p-6 shadow-sm">

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-800">
            Supplier Directory
          </h2>

          <button
            onClick={loadSuppliers}
            className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-slate-500">Loading suppliers...</p>
        ) : suppliers.length === 0 ? (
          <p className="text-slate-500">No suppliers registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">

              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Contact Person</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Address</th>
                  <th className="p-3">GST Number</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>

              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier.id} className="border-t">

                    <td className="p-3 font-medium">
                      {supplier.name}
                    </td>

                    <td className="p-3">
                      {supplier.contactPerson || '-'}
                    </td>

                    <td className="p-3">
                      {supplier.email || '-'}
                    </td>

                    <td className="p-3">
                      {supplier.phone || '-'}
                    </td>

                    <td className="p-3">
                      {supplier.address || '-'}
                    </td>

                    <td className="p-3">
                      {supplier.gstNumber || '-'}
                    </td>

                    <td className="p-3">
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                        {supplier.active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

      </div>
    </div>
  );
}