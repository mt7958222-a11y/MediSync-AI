import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'PHARMACIST',
    hospitalId: ''
  });

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const [userData, hospitalData] = await Promise.all([
        api.getUsers(),
        api.hospitals()
      ]);

      setUsers(userData);
      setHospitals(hospitalData);
    } catch (err) {
      setError(err.message || 'Unable to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === 'role' && value === 'ADMIN'
        ? { hospitalId: '' }
        : {})
    }));
  }

  async function createUser(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);

    try {
      await api.createUser({
        ...form,
        hospitalId: form.role === 'ADMIN' ? null : form.hospitalId
      });

      setMessage('User created successfully.');

      setForm({
        name: '',
        email: '',
        password: '',
        role: 'PHARMACIST',
        hospitalId: ''
      });

      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to create user');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(user) {
    const nextActive = !user.active;

    if (!window.confirm(
      `${nextActive ? 'Activate' : 'Deactivate'} ${user.name}?`
    )) {
      return;
    }

    setError('');
    setMessage('');

    try {
      await api.updateUserStatus(user.id, nextActive);
      setMessage(`User ${nextActive ? 'activated' : 'deactivated'} successfully.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to update user status');
    }
  }

  if (loading) {
    return <p className="p-6">Loading users...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-brand-dark">
          User Management
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Create accounts, assign roles and manage account access.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 text-red-700 p-3">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg bg-green-50 text-green-700 p-3">
          {message}
        </div>
      )}

      <section className="bg-white rounded-xl border p-5">
        <h2 className="text-lg font-semibold mb-4">Create New User</h2>

        <form onSubmit={createUser} className="grid md:grid-cols-2 gap-4">
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Full name"
            required
            className="border rounded-lg p-3"
          />

          <input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="Email address"
            required
            className="border rounded-lg p-3"
          />

          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Password"
            minLength={8}
            required
            className="border rounded-lg p-3"
          />

          <select
            name="role"
            value={form.role}
            onChange={handleChange}
            className="border rounded-lg p-3"
          >
            <option value="PHARMACIST">Pharmacist</option>
            <option value="FACILITY_MANAGER">Facility Manager</option>
            <option value="ADMIN">Administrator</option>
          </select>

          {form.role !== 'ADMIN' && (
            <select
              name="hospitalId"
              value={form.hospitalId}
              onChange={handleChange}
              required
              className="border rounded-lg p-3 md:col-span-2"
            >
              <option value="">Select facility</option>

              {hospitals.map((hospital) => (
                <option key={hospital.id} value={hospital.id}>
                  {hospital.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="submit"
            disabled={saving}
            className="bg-brand-dark text-white rounded-lg p-3 disabled:opacity-50"
          >
            {saving ? 'Creating...' : 'Create User'}
          </button>
        </form>
      </section>

      <section className="bg-white rounded-xl border p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Registered Users</h2>

          <button
            onClick={loadData}
            className="border rounded-lg px-3 py-2 text-sm"
          >
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t">
                  <td className="p-3 font-medium">{user.name}</td>
                  <td className="p-3">{user.email}</td>
                  <td className="p-3">{user.role}</td>

                  <td className="p-3">
                    <span className={`rounded-full px-3 py-1 text-xs ${
                      user.active
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {user.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>

                  <td className="p-3">
                    <button
                      onClick={() => toggleStatus(user)}
                      className={`rounded-lg px-3 py-2 text-xs text-white ${
                        user.active ? 'bg-red-600' : 'bg-green-600'
                      }`}
                    >
                      {user.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}

              {users.length === 0 && (
                <tr>
                  <td colSpan="5" className="p-5 text-center text-gray-500">
                    No users found.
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