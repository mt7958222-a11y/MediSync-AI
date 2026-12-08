import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';
import StatCard from '../components/StatCard.jsx';
import AlertPanel from '../components/AlertPanel.jsx';

function Section({ title, children }) {
  return (
    <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
      <h2 className="text-lg font-semibold text-brand-dark mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

function RiskBar({ label, count, total, color }) {
  const percentage = total > 0 ? (count / total) * 100 : 0;

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold">{count}</span>
      </div>

      <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full ${color} rounded-full`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const stock = useApi(() => api.stockout());
  const expiry = useApi(() => api.expiry());
  const recs = useApi(() => api.recommendations());
  const hospitals = useApi(() => api.hospitals());
  const medicines = useApi(() => api.medicines());
  const orders = useApi(() => api.purchaseOrders());

  const loading = [
    stock,
    expiry,
    recs,
    hospitals,
    medicines,
    orders,
  ].some((item) => item.loading);

  const error = [
    stock,
    expiry,
    recs,
    hospitals,
    medicines,
    orders,
  ].find((item) => item.error)?.error;

  if (loading) {
    return (
      <div className="p-6 text-gray-600">
        Loading dashboard analytics...
      </div>
    );
  }

  if (error) {
    return (
      <p className="p-6 text-red-700">
        Unable to load dashboard: {error}
      </p>
    );
  }

  const stockData = stock.data || [];
  const expiryData = expiry.data || [];
  const recommendationData = recs.data || [];
  const hospitalData = hospitals.data || [];
  const medicineData = medicines.data || [];
  const orderData = orders.data || [];

  const critical = stockData.filter(
    (item) => item.riskLevel === 'CRITICAL'
  ).length;

  const high = stockData.filter(
    (item) => item.riskLevel === 'HIGH'
  ).length;

  const medium = stockData.filter(
    (item) => item.riskLevel === 'MEDIUM'
  ).length;

  const low = stockData.filter(
    (item) => item.riskLevel === 'LOW'
  ).length;

  const pendingOrders = orderData.filter(
    (order) => order.status === 'PENDING_APPROVAL'
  ).length;

  const approvedOrders = orderData.filter(
    (order) => order.status === 'APPROVED'
  ).length;

  const receivedOrders = orderData.filter(
    (order) => order.status === 'RECEIVED'
  ).length;

  const activeHospitals = hospitalData.filter(
    (hospital) => hospital.active !== false
  ).length;

  const totalRisks = stockData.length;

  return (
    <div className="space-y-6">

      {/* Dashboard Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark">
            MediSync AI Dashboard
          </h1>

          <p className="text-sm text-gray-500 mt-1">
            Medicine supply intelligence and operational overview
          </p>
        </div>

        <span className="text-xs bg-teal-50 text-teal-700 px-3 py-2 rounded-lg">
          Live application data
        </span>
      </div>

      {/* Main Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Critical Stockouts"
          value={critical}
          tone="danger"
        />

        <StatCard
          label="High Risk"
          value={high}
          tone="warn"
        />

        <StatCard
          label="Expiry Alerts"
          value={expiryData.length}
          tone="warn"
        />

        <StatCard
          label="Transfer Matches"
          value={recommendationData.length}
        />
      </div>

      {/* Organization Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="Active Facilities"
          value={activeHospitals}
        />

        <StatCard
          label="Total Medicines"
          value={medicineData.length}
        />

        <StatCard
          label="Purchase Orders"
          value={orderData.length}
        />
      </div>

      {/* Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Stockout Risk Distribution */}
        <Section title="Stockout Risk Distribution">
          {totalRisks === 0 ? (
            <p className="text-gray-500 text-sm">
              No stockout predictions available.
            </p>
          ) : (
            <div className="space-y-5">
              <RiskBar
                label="Critical"
                count={critical}
                total={totalRisks}
                color="bg-red-500"
              />

              <RiskBar
                label="High"
                count={high}
                total={totalRisks}
                color="bg-orange-500"
              />

              <RiskBar
                label="Medium"
                count={medium}
                total={totalRisks}
                color="bg-yellow-500"
              />

              <RiskBar
                label="Low"
                count={low}
                total={totalRisks}
                color="bg-green-500"
              />
            </div>
          )}
        </Section>

        {/* Procurement Analytics */}
        <Section title="Procurement Overview">
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="bg-yellow-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-yellow-700">
                {pendingOrders}
              </p>
              <p className="text-xs text-gray-600">
                Pending
              </p>
            </div>

            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-blue-700">
                {approvedOrders}
              </p>
              <p className="text-xs text-gray-600">
                Approved
              </p>
            </div>

            <div className="bg-green-50 rounded-lg p-3 text-center">
              <p className="text-2xl font-bold text-green-700">
                {receivedOrders}
              </p>
              <p className="text-xs text-gray-600">
                Received
              </p>
            </div>
          </div>

          <div className="text-sm text-gray-600">
            <p>
              Total purchase orders:
              <strong className="ml-2 text-gray-900">
                {orderData.length}
              </strong>
            </p>

            <p className="mt-2">
              Orders awaiting admin approval:
              <strong className="ml-2 text-yellow-700">
                {pendingOrders}
              </strong>
            </p>
          </div>
        </Section>
      </div>

      {/* Expiry Overview */}
      <Section title="Medicine Expiry Alerts">
        {expiryData.length === 0 ? (
          <p className="text-sm text-green-700">
            No expiry alerts currently available.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-gray-500">
                  <th className="py-3 pr-4">Medicine</th>
                  <th className="py-3 pr-4">Batch Number</th>
                  <th className="py-3 pr-4">Facility</th>
                  <th className="py-3">Expiry Date</th>
                </tr>
              </thead>

              <tbody>
                {expiryData.slice(0, 5).map((item) => (
                  <tr
                    key={item.batchId}
                    className="border-b last:border-0"
                  >
                    <td className="py-3 pr-4 font-medium">
                      {item.medicineName}
                    </td>

                    <td className="py-3 pr-4">
                      {item.batchNumber}
                    </td>

                    <td className="py-3 pr-4">
                      {item.hospitalName}
                    </td>

                    <td className="py-3 text-orange-700">
                      {item.expiryDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {expiryData.length > 5 && (
              <p className="text-xs text-gray-500 mt-3">
                Showing 5 of {expiryData.length} expiry alerts.
              </p>
            )}
          </div>
        )}
      </Section>

      {/* Stockout Alerts */}
      <Section title="Stockout Risk Alerts">
        <AlertPanel predictions={stockData} />
      </Section>

    </div>
  );
}