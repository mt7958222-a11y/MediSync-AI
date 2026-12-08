import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Procurement() {
  const { user } = useAuth();

  const [hospitals, setHospitals] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [consumptionRecords, setConsumptionRecords] = useState([]);
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState('');

  const [form, setForm] = useState({
    hospitalId: user?.hospitalId || '',
    medicineId: '',
    quantity: '',
    supplierName: '',
    supplierReference: '',
    reason: ''
  });

  const [receiveForms, setReceiveForms] = useState({});

  const isAdmin = user?.role === 'ADMIN';
  const canCreate = user?.role !== 'PHARMACIST';

  const activeHospitals = hospitals.filter(
    (hospital) => hospital.active
  );

  const availableHospitals = isAdmin
    ? activeHospitals
    : activeHospitals.filter(
        (hospital) => hospital.id === user?.hospitalId
      );

  async function loadData() {
    try {
      setLoading(true);
      setError('');

      const [
        hospitalData,
        medicineData,
        procurementData,
        consumptionData,
        orderData,
        supplierData
      ] = await Promise.all([
        api.hospitals(),
        api.medicines(),
        api.procurement(),
        api.consumption(),
        api.purchaseOrders(),
        api.suppliers()
      ]);

      setHospitals(hospitalData || []);
      setMedicines(medicineData || []);
      setRecommendations(procurementData || []);
      setConsumptionRecords(consumptionData || []);
      setOrders(orderData || []);
      setSuppliers(supplierData || []);

      setForm((previous) => ({
        ...previous,
        hospitalId:
          previous.hospitalId ||
          user?.hospitalId ||
          hospitalData?.[0]?.id ||
          ''
      }));

    } catch (err) {
      setError(
        err.message || 'Failed to load procurement data.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  function updateReceiveForm(orderId, field, value) {
    setReceiveForms((previous) => ({
      ...previous,
      [orderId]: {
        ...previous[orderId],
        [field]: value
      }
    }));
  }

  async function createOrder(event) {
    event.preventDefault();

    try {
      setError('');
      setMessage('');

      await api.createPurchaseOrder({
        hospitalId: form.hospitalId,
        medicineId: form.medicineId,
        quantity: Number(form.quantity),
        supplierName: form.supplierName,
        supplierReference: form.supplierReference.trim(),
        reason: form.reason.trim()
      });

      setMessage(
        'Purchase order created successfully.'
      );

      setForm((previous) => ({
        ...previous,
        medicineId: '',
        quantity: '',
        supplierName: '',
        supplierReference: '',
        reason: ''
      }));

      await loadData();

    } catch (err) {
      setError(
        err.message || 'Failed to create purchase order.'
      );
    }
  }

  async function decideOrder(orderId, decision) {
    const confirmed = window.confirm(
      `Are you sure you want to ${decision} this purchase order?`
    );

    if (!confirmed) return;

    try {
      setBusyId(orderId);
      setError('');
      setMessage('');

      if (decision === 'approve') {
        await api.approvePurchaseOrder(orderId);
      } else {
        await api.rejectPurchaseOrder(orderId);
      }

      setMessage(
        `Purchase order ${decision}d successfully.`
      );

      await loadData();

    } catch (err) {
      setError(
        err.message || `Failed to ${decision} order.`
      );
    } finally {
      setBusyId('');
    }
  }

  async function receiveOrder(orderId) {
    const details = receiveForms[orderId] || {};

    if (!details.batchNumber || !details.expiryDate) {
      setError('Enter batch number and expiry date.');
      return;
    }

    try {
      setBusyId(orderId);
      setError('');
      setMessage('');

      await api.receivePurchaseOrder(orderId, {
        batchNumber: details.batchNumber,
        expiryDate: details.expiryDate
      });

      setMessage(
        'Purchase order received. Inventory has been updated.'
      );

      setReceiveForms((previous) => ({
        ...previous,
        [orderId]: {}
      }));

      await loadData();

    } catch (err) {
      setError(
        err.message || 'Failed to receive purchase order.'
      );
    } finally {
      setBusyId('');
    }
  }

  function statusStyle(status) {
    const styles = {
      PENDING_APPROVAL: 'bg-amber-100 text-amber-800',
      APPROVED: 'bg-blue-100 text-blue-800',
      REJECTED: 'bg-red-100 text-red-800',
      RECEIVED: 'bg-green-100 text-green-800',
      CANCELLED: 'bg-slate-100 text-slate-700'
    };

    return styles[status] || 'bg-slate-100 text-slate-700';
  }

  if (loading) {
    return <p>Loading procurement data...</p>;
  }

  if (error && hospitals.length === 0) {
    return <p className="text-red-700">{error}</p>;
  }

  return (
    <div className="space-y-8">

      <h1 className="text-2xl font-semibold text-brand-dark">
        Procurement Management
      </h1>

      {error && (
        <div className="p-3 rounded bg-red-50 text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="p-3 rounded bg-green-50 text-green-700">
          {message}
        </div>
      )}

      {/* CREATE PURCHASE ORDER */}

      {canCreate && (
        <section className="bg-white border rounded-lg p-5 space-y-4">

          <h2 className="text-lg font-semibold text-brand-dark">
            Create Purchase Order
          </h2>

          <form
            onSubmit={createOrder}
            className="grid md:grid-cols-2 gap-4"
          >

            {/* Hospital */}

            <div>
              <label className="block text-sm font-medium mb-1">
                Hospital
              </label>

              <select
                name="hospitalId"
                value={form.hospitalId}
                onChange={updateForm}
                required
                disabled={!isAdmin}
                className="w-full border rounded p-2"
              >
                <option value="">Select hospital</option>

                {availableHospitals.map((hospital) => (
                  <option
                    key={hospital.id}
                    value={hospital.id}
                  >
                    {hospital.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Medicine */}

            <div>
              <label className="block text-sm font-medium mb-1">
                Medicine
              </label>

              <select
                name="medicineId"
                value={form.medicineId}
                onChange={updateForm}
                required
                className="w-full border rounded p-2"
              >
                <option value="">Select medicine</option>

                {medicines.map((medicine) => (
                  <option
                    key={medicine.id}
                    value={medicine.id}
                  >
                    {medicine.name} {medicine.strength || ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Quantity */}

            <div>
              <label className="block text-sm font-medium mb-1">
                Quantity
              </label>

              <input
                type="number"
                name="quantity"
                min="1"
                value={form.quantity}
                onChange={updateForm}
                required
                className="w-full border rounded p-2"
              />
            </div>

            {/* Registered Supplier Dropdown */}

            <div>
              <label className="block text-sm font-medium mb-1">
                Registered Supplier
              </label>

              <select
                name="supplierName"
                value={form.supplierName}
                onChange={updateForm}
                required
                className="w-full border rounded p-2"
              >
                <option value="">
                  Select registered supplier
                </option>

                {suppliers.map((supplier) => (
                  <option
                    key={supplier.id}
                    value={supplier.name}
                  >
                    {supplier.name}
                  </option>
                ))}
              </select>

              {suppliers.length === 0 && (
                <p className="text-xs text-amber-700 mt-1">
                  No active suppliers found. Register a supplier first.
                </p>
              )}
            </div>

            {/* Supplier Reference */}

            <div>
              <label className="block text-sm font-medium mb-1">
                Supplier Reference
              </label>

              <input
                type="text"
                name="supplierReference"
                value={form.supplierReference}
                onChange={updateForm}
                placeholder="Invoice or quotation reference"
                className="w-full border rounded p-2"
              />
            </div>

            {/* Reason */}

            <div>
              <label className="block text-sm font-medium mb-1">
                Reason
              </label>

              <input
                type="text"
                name="reason"
                value={form.reason}
                onChange={updateForm}
                placeholder="Purchase reason"
                className="w-full border rounded p-2"
              />
            </div>

            <div className="md:col-span-2">

              <button
                type="submit"
                disabled={
                  !form.hospitalId ||
                  !form.medicineId ||
                  !form.supplierName ||
                  !form.quantity ||
                  suppliers.length === 0
                }
                className="bg-brand-dark text-white px-5 py-2 rounded disabled:opacity-50"
              >
                Create Purchase Order
              </button>

            </div>

          </form>
        </section>
      )}

      {/* PURCHASE ORDER HISTORY */}

      <section className="space-y-3">

        <div className="flex justify-between items-center">

          <h2 className="text-lg font-semibold text-brand-dark">
            Purchase Order History
          </h2>

          <button
            onClick={loadData}
            className="border px-3 py-2 rounded text-sm"
          >
            Refresh
          </button>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-sm bg-white border rounded-lg">

            <thead className="bg-brand-light text-left">
              <tr>
                <th className="p-3">Medicine ID</th>
                <th className="p-3">Quantity</th>
                <th className="p-3">Supplier</th>
                <th className="p-3">Status</th>
                <th className="p-3">Created By</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>

            <tbody>

              {orders.map((order) => (
                <tr key={order.id} className="border-t">

                  <td className="p-3">
                    {order.medicineId}
                  </td>

                  <td className="p-3 font-semibold">
                    {order.quantity}
                  </td>

                  <td className="p-3">
                    {order.supplierName}
                  </td>

                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${statusStyle(order.status)}`}
                    >
                      {order.status}
                    </span>
                  </td>

                  <td className="p-3">
                    {order.createdBy}
                  </td>

                  <td className="p-3 space-y-2 min-w-48">

                    {/* ADMIN APPROVAL */}

                    {isAdmin &&
                      order.status === 'PENDING_APPROVAL' && (
                        <div className="flex gap-2">

                          <button
                            onClick={() =>
                              decideOrder(order.id, 'approve')
                            }
                            disabled={busyId === order.id}
                            className="bg-green-600 text-white px-3 py-1 rounded"
                          >
                            Approve
                          </button>

                          <button
                            onClick={() =>
                              decideOrder(order.id, 'reject')
                            }
                            disabled={busyId === order.id}
                            className="bg-red-600 text-white px-3 py-1 rounded"
                          >
                            Reject
                          </button>

                        </div>
                      )}

                    {/* RECEIVE ORDER */}

                    {canCreate && order.status === 'APPROVED' && (
                      <div className="space-y-2">

                        <input
                          type="text"
                          placeholder="Batch number"
                          value={
                            receiveForms[order.id]?.batchNumber || ''
                          }
                          onChange={(e) =>
                            updateReceiveForm(
                              order.id,
                              'batchNumber',
                              e.target.value
                            )
                          }
                          className="w-full border rounded p-2"
                        />

                        <input
                          type="date"
                          min={new Date().toLocaleDateString('en-CA')}
                          value={
                            receiveForms[order.id]?.expiryDate || ''
                          }
                          onChange={(e) =>
                            updateReceiveForm(
                              order.id,
                              'expiryDate',
                              e.target.value
                            )
                          }
                          className="w-full border rounded p-2"
                        />

                        <button
                          onClick={() => receiveOrder(order.id)}
                          disabled={busyId === order.id}
                          className="bg-brand-dark text-white px-3 py-1 rounded"
                        >
                          Receive Order
                        </button>

                      </div>
                    )}

                    {order.status === 'RECEIVED' && (
                      <span className="text-green-700 font-medium">
                        Inventory updated
                      </span>
                    )}

                    {order.status === 'REJECTED' && (
                      <span className="text-red-600">
                        Order rejected
                      </span>
                    )}

                  </td>

                </tr>
              ))}

              {orders.length === 0 && (
                <tr>
                  <td
                    colSpan="6"
                    className="p-4 text-center text-slate-500"
                  >
                    No purchase orders found.
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>
      </section>

      {/* FACILITY PROCUREMENT STATUS */}

      <section className="space-y-3">

        <h2 className="text-lg font-semibold text-brand-dark">
          Facility Procurement Status
        </h2>

        <div className="overflow-x-auto">

          <table className="w-full text-sm bg-white border rounded-lg">

            <thead className="bg-brand-light text-left">
              <tr>
                <th className="p-2">Facility</th>
                <th className="p-2">Code</th>
                <th className="p-2">Recommendations</th>
                <th className="p-2">Status</th>
              </tr>
            </thead>

            <tbody>

              {activeHospitals.map((hospital) => {

                const count = recommendations.filter(
                  (r) => r.hospitalId === hospital.id
                ).length;

                const hasConsumption = consumptionRecords.some(
                  (record) => record.hospitalId === hospital.id
                );

                return (
                  <tr
                    key={hospital.id}
                    className="border-t"
                  >

                    <td className="p-2">
                      {hospital.name}
                    </td>

                    <td className="p-2">
                      {hospital.facilityCode}
                    </td>

                    <td className="p-2">
                      {count}
                    </td>

                    <td className="p-2">

                      {count > 0 ? (
                        <span className="text-green-700 font-medium">
                          Recommendations available
                        </span>
                      ) : hasConsumption ? (
                        <span className="text-blue-700 font-medium">
                          Consumption recorded; no purchase recommendations
                        </span>
                      ) : (
                        <span className="text-amber-700 font-medium">
                          No consumption records found
                        </span>
                      )}

                    </td>

                  </tr>
                );
              })}

            </tbody>
          </table>
        </div>
      </section>

      {/* PROCUREMENT RECOMMENDATIONS */}

      <section className="space-y-3">

        <h2 className="text-lg font-semibold text-brand-dark">
          Medicine Procurement Recommendations
        </h2>

        <div className="overflow-x-auto">

          <table className="w-full text-sm bg-white border rounded-lg">

            <thead className="bg-brand-light text-left">
              <tr>
                <th className="p-2">Facility</th>
                <th className="p-2">Medicine</th>
                <th className="p-2">Target</th>
                <th className="p-2">Usable</th>
                <th className="p-2">Order Quantity</th>
              </tr>
            </thead>

            <tbody>

              {recommendations.map((r) => (
                <tr
                  key={r.hospitalId + r.medicineId}
                  className="border-t"
                  title={r.reason}
                >

                  <td className="p-2">
                    {r.hospitalName}
                  </td>

                  <td className="p-2">
                    {r.medicineName}
                  </td>

                  <td className="p-2">
                    {r.targetStock}
                  </td>

                  <td className="p-2">
                    {r.usableStock}
                  </td>

                  <td className="p-2 font-semibold">
                    {r.recommendedQuantity}
                  </td>

                </tr>
              ))}

              {recommendations.length === 0 && (
                <tr>
                  <td
                    colSpan="5"
                    className="p-4 text-center text-slate-500"
                  >
                    No procurement recommendations available.
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>

        <p className="text-xs text-slate-500">
          Recommendations are decision-support suggestions.
          Purchase orders require human approval.
        </p>

      </section>

    </div>
  );
}