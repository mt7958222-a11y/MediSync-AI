import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function SupplierPerformance() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadPerformance();
  }, []);

  const loadPerformance = async () => {
    try {
      setLoading(true);
      setError('');

      const data = await api.supplierPerformance();
      setSuppliers(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load supplier analytics');
    } finally {
      setLoading(false);
    }
  };

  const totalOrders = suppliers.reduce(
    (sum, supplier) => sum + supplier.totalOrders, 0
  );

  const pendingOrders = suppliers.reduce(
    (sum, supplier) => sum + supplier.pendingOrders, 0
  );

  const receivedQuantity = suppliers.reduce(
    (sum, supplier) => sum + supplier.totalQuantityReceived, 0
  );

  const totalQuantity = suppliers.reduce(
    (sum, supplier) => sum + supplier.totalQuantityOrdered, 0
  );

  const maxQuantity = Math.max(
    ...suppliers.map(s => s.totalQuantityOrdered),
    1
  );

  if (loading) {
    return <div className="p-6">Loading supplier analytics...</div>;
  }

  return (
    <div className="p-6 space-y-6">

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Supplier Performance Analytics
          </h1>
          <p className="text-gray-500 mt-1">
            Monitor supplier orders and delivery performance.
          </p>
        </div>

        <button
          onClick={loadPerformance}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-100 text-red-700 p-4 rounded-lg">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

        <div className="bg-white shadow rounded-xl p-5">
          <p className="text-gray-500">Total Suppliers</p>
          <h2 className="text-3xl font-bold mt-2">
            {suppliers.length}
          </h2>
        </div>

        <div className="bg-white shadow rounded-xl p-5">
          <p className="text-gray-500">Total Purchase Orders</p>
          <h2 className="text-3xl font-bold mt-2">
            {totalOrders}
          </h2>
        </div>

        <div className="bg-white shadow rounded-xl p-5">
          <p className="text-gray-500">Pending Orders</p>
          <h2 className="text-3xl font-bold text-orange-500 mt-2">
            {pendingOrders}
          </h2>
        </div>

        <div className="bg-white shadow rounded-xl p-5">
          <p className="text-gray-500">Quantity Received</p>
          <h2 className="text-3xl font-bold text-green-600 mt-2">
            {receivedQuantity}
          </h2>
        </div>

      </div>

      {/* Supplier Comparison Chart */}
      <div className="bg-white shadow rounded-xl p-6">

        <h2 className="text-lg font-bold mb-5">
          Supplier Quantity Comparison
        </h2>

        {suppliers.length === 0 ? (
          <p className="text-gray-500">No supplier data available.</p>
        ) : (
          <div className="space-y-5">
            {suppliers.map(supplier => (
              <div key={supplier.supplierName}>
                <div className="flex justify-between mb-2">
                  <span className="font-medium">
                    {supplier.supplierName}
                  </span>
                  <span className="text-gray-600">
                    {supplier.totalQuantityOrdered} units
                  </span>
                </div>

                <div className="w-full bg-gray-200 rounded-full h-4">
                  <div
                    className="bg-blue-600 h-4 rounded-full"
                    style={{
                      width: `${(supplier.totalQuantityOrdered / maxQuantity) * 100}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* Supplier Performance Table */}
      <div className="bg-white shadow rounded-xl p-6">

        <h2 className="text-lg font-bold mb-5">
          Supplier Performance Details
        </h2>

        <div className="overflow-x-auto">

          <table className="w-full text-left border-collapse">

            <thead>
              <tr className="bg-gray-100 text-gray-600">
                <th className="p-3">Supplier</th>
                <th className="p-3">Total Orders</th>
                <th className="p-3">Pending</th>
                <th className="p-3">Approved</th>
                <th className="p-3">Received</th>
                <th className="p-3">Rejected</th>
                <th className="p-3">Ordered Qty</th>
                <th className="p-3">Received Qty</th>
              </tr>
            </thead>

            <tbody>
              {suppliers.map(supplier => (
                <tr
                  key={supplier.supplierName}
                  className="border-b hover:bg-gray-50"
                >
                  <td className="p-3 font-medium">
                    {supplier.supplierName}
                  </td>

                  <td className="p-3">{supplier.totalOrders}</td>
                  <td className="p-3">{supplier.pendingOrders}</td>
                  <td className="p-3">{supplier.approvedOrders}</td>
                  <td className="p-3 text-green-600 font-medium">
                    {supplier.receivedOrders}
                  </td>
                  <td className="p-3 text-red-600">
                    {supplier.rejectedOrders}
                  </td>
                  <td className="p-3">{supplier.totalQuantityOrdered}</td>
                  <td className="p-3 font-medium">
                    {supplier.totalQuantityReceived}
                  </td>
                </tr>
              ))}

              {suppliers.length === 0 && (
                <tr>
                  <td colSpan="8" className="p-6 text-center text-gray-500">
                    No supplier performance records found.
                  </td>
                </tr>
              )}
            </tbody>

          </table>

        </div>
      </div>

      <p className="text-sm text-gray-500">
        Total quantity ordered across all suppliers: {totalQuantity} units
      </p>

    </div>
  );
}