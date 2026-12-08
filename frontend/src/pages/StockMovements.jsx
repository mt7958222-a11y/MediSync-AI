import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function StockMovements() {
  const { user } = useAuth();

  const hospitals = useApi(() => api.hospitals());
  const medicines = useApi(() => api.medicines());

  const [hospitalId, setHospitalId] = useState('');
  const [medicineId, setMedicineId] = useState('');

  useEffect(() => {
    if (!hospitalId && hospitals.data?.length) {
      const userHospital = hospitals.data.find(
        (h) => h.id === user?.hospitalId
      );

      setHospitalId(userHospital?.id || hospitals.data[0].id);
    }
  }, [hospitals.data, hospitalId, user?.hospitalId]);

  const movements = useApi(
    () =>
      hospitalId
        ? api.stockMovements(hospitalId, medicineId)
        : Promise.resolve([]),
    [hospitalId, medicineId]
  );

  const medicineName = (id) =>
    medicines.data?.find((m) => m.id === id)?.name || id;

  const movementStyle = (type) => {
    switch (type) {
      case 'RECEIVED':
        return 'bg-green-100 text-green-700';
      case 'TRANSFER_IN':
        return 'bg-blue-100 text-blue-700';
      case 'TRANSFER_OUT':
        return 'bg-orange-100 text-orange-700';
      case 'ADJUSTMENT':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  if (hospitals.loading || medicines.loading) {
    return <p>Loading...</p>;
  }

  return (
    <div className="space-y-5">

      <div>
        <h1 className="text-2xl font-semibold text-brand-dark">
          Stock Movement History
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Track all inventory movements and audit records.
        </p>
      </div>

      <div className="bg-white border rounded-lg p-4 flex flex-wrap gap-4">

        <div>
          <label className="block text-sm font-medium mb-1">
            Hospital
          </label>

          <select
            className="border rounded px-3 py-2"
            value={hospitalId}
            onChange={(e) => setHospitalId(e.target.value)}
          >
            {hospitals.data.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Filter by Medicine
          </label>

          <select
            className="border rounded px-3 py-2"
            value={medicineId}
            onChange={(e) => setMedicineId(e.target.value)}
          >
            <option value="">All Medicines</option>

            {medicines.data.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={movements.reload}
          className="bg-brand text-white rounded px-4 py-2 self-end"
        >
          Refresh
        </button>

      </div>

      {movements.loading && <p>Loading stock movements...</p>}

      {movements.error && (
        <p className="text-red-700">{movements.error}</p>
      )}

      {!movements.loading && !movements.error && (
        <div className="bg-white border rounded-lg overflow-x-auto">

          <table className="w-full text-sm text-left">

            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Medicine</th>
                <th className="p-3">Movement Type</th>
                <th className="p-3">Quantity</th>
                <th className="p-3">Batch ID</th>
                <th className="p-3">Performed By</th>
              </tr>
            </thead>

            <tbody>
              {movements.data?.map((movement) => (
                <tr key={movement.id} className="border-t">

                  <td className="p-3 whitespace-nowrap">
                    {movement.createdAt
                      ? new Date(movement.createdAt).toLocaleString()
                      : '-'}
                  </td>

                  <td className="p-3">
                    {medicineName(movement.medicineId)}
                  </td>

                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${movementStyle(movement.type)}`}
                    >
                      {movement.type}
                    </span>
                  </td>

                  <td className={`p-3 font-semibold ${
                    movement.quantity > 0
                      ? 'text-green-700'
                      : 'text-red-700'
                  }`}>
                    {movement.quantity > 0
                      ? `+${movement.quantity}`
                      : movement.quantity}
                  </td>

                  <td className="p-3">
                    {movement.batchId || '-'}
                  </td>

                  <td className="p-3">
                    {movement.performedBy || '-'}
                  </td>

                </tr>
              ))}

              {movements.data?.length === 0 && (
                <tr>
                  <td colSpan="6" className="p-6 text-center text-slate-500">
                    No stock movement records found.
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>
      )}

    </div>
  );
}