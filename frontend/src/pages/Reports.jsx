import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';

function escapeCSV(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCSV(filename, headers, rows) {
  const content = [
    headers.map(escapeCSV).join(','),
    ...rows.map((row) => row.map(escapeCSV).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + content], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

function exportStockout(data) {
  downloadCSV(
    'MediSync-Stockout-Report.csv',
    ['Hospital', 'Medicine', 'Risk Level', 'Days of Cover', 'Reason'],
    data.map((item) => [
      item.hospitalName,
      item.medicineName,
      item.riskLevel,
      item.daysOfCover,
      item.reason,
    ])
  );
}

function exportExpiry(data) {
  downloadCSV(
    'MediSync-Expiry-Report.csv',
    ['Medicine', 'Batch Number', 'Hospital', 'Expiry Date', 'Reason'],
    data.map((item) => [
      item.medicineName,
      item.batchNumber,
      item.hospitalName,
      item.expiryDate,
      item.reason,
    ])
  );
}

function exportProcurement(data) {
  downloadCSV(
    'MediSync-Procurement-Report.csv',
    [
      'Order ID',
      'Hospital ID',
      'Medicine ID',
      'Supplier',
      'Quantity',
      'Status',
      'Created At',
    ],
    data.map((item) => [
      item.id,
      item.hospitalId,
      item.medicineId,
      item.supplierName,
      item.quantity,
      item.status,
      item.createdAt,
    ])
  );
}

function exportSuppliers(data) {
  downloadCSV(
    'MediSync-Supplier-Performance.csv',
    [
      'Supplier',
      'Total Orders',
      'Pending',
      'Approved',
      'Received',
      'Rejected',
      'Cancelled',
      'Quantity Ordered',
      'Quantity Received',
    ],
    data.map((item) => [
      item.supplierName,
      item.totalOrders,
      item.pendingOrders,
      item.approvedOrders,
      item.receivedOrders,
      item.rejectedOrders,
      item.cancelledOrders,
      item.totalQuantityOrdered,
      item.totalQuantityReceived,
    ])
  );
}

function printReport(stock, expiry, orders, suppliers) {
  const escapeHTML = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[char]);

  const stockRows = stock.map((item) => `
    <tr>
      <td>${escapeHTML(item.hospitalName)}</td>
      <td>${escapeHTML(item.medicineName)}</td>
      <td>${escapeHTML(item.riskLevel)}</td>
      <td>${escapeHTML(item.daysOfCover)}</td>
    </tr>
  `).join('');

  const expiryRows = expiry.map((item) => `
    <tr>
      <td>${escapeHTML(item.medicineName)}</td>
      <td>${escapeHTML(item.batchNumber)}</td>
      <td>${escapeHTML(item.hospitalName)}</td>
      <td>${escapeHTML(item.expiryDate)}</td>
    </tr>
  `).join('');

  const orderRows = orders.map((item) => `
    <tr>
      <td>${escapeHTML(item.supplierName)}</td>
      <td>${escapeHTML(item.quantity)}</td>
      <td>${escapeHTML(item.status)}</td>
    </tr>
  `).join('');

  const supplierRows = suppliers.map((item) => `
    <tr>
      <td>${escapeHTML(item.supplierName)}</td>
      <td>${escapeHTML(item.totalOrders)}</td>
      <td>${escapeHTML(item.receivedOrders)}</td>
      <td>${escapeHTML(item.totalQuantityReceived)}</td>
    </tr>
  `).join('');

  const reportWindow = window.open('', '_blank');

  if (!reportWindow) {
    alert('Please allow pop-ups to print the report.');
    return;
  }

  reportWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>MediSync AI Report</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 25px;
            color: #222;
          }
          h1 { color: #134e4a; }
          h2 {
            margin-top: 30px;
            color: #134e4a;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 9px;
            text-align: left;
            font-size: 12px;
          }
          th {
            background: #e6fffa;
          }
          @media print {
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <h1>MediSync AI</h1>
        <p>Medicine Supply Intelligence Platform</p>
        <p>Report generated: ${escapeHTML(new Date().toLocaleString())}</p>

        <h2>Stockout Risk Report</h2>
        <table>
          <tr>
            <th>Hospital</th><th>Medicine</th>
            <th>Risk</th><th>Days of Cover</th>
          </tr>
          ${stockRows}
        </table>

        <h2>Expiry Report</h2>
        <table>
          <tr>
            <th>Medicine</th><th>Batch</th>
            <th>Hospital</th><th>Expiry Date</th>
          </tr>
          ${expiryRows}
        </table>

        <h2>Procurement Report</h2>
        <table>
          <tr>
            <th>Supplier</th><th>Quantity</th><th>Status</th>
          </tr>
          ${orderRows}
        </table>

        <h2>Supplier Performance</h2>
        <table>
          <tr>
            <th>Supplier</th><th>Total Orders</th>
            <th>Received Orders</th><th>Quantity Received</th>
          </tr>
          ${supplierRows}
        </table>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
    </html>
  `);

  reportWindow.document.close();
}

function ReportCard({ title, description, count, onExport }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <h2 className="font-semibold text-lg text-brand-dark">
        {title}
      </h2>

      <p className="text-sm text-gray-500 mt-2">
        {description}
      </p>

      <p className="text-3xl font-bold text-brand-dark mt-4">
        {count}
      </p>

      <button
        onClick={onExport}
        className="mt-4 w-full bg-teal-700 text-white rounded-lg px-4 py-2 hover:bg-teal-800"
      >
        Export CSV
      </button>
    </div>
  );
}

export default function Reports() {
  const stock = useApi(() => api.stockout());
  const expiry = useApi(() => api.expiry());
  const orders = useApi(() => api.purchaseOrders());
  const suppliers = useApi(() => api.supplierPerformance());

  const requests = [stock, expiry, orders, suppliers];

  if (requests.some((item) => item.loading)) {
    return <p className="p-6">Loading reports...</p>;
  }

  const error = requests.find((item) => item.error)?.error;

  if (error) {
    return (
      <p className="p-6 text-red-700">
        Unable to load reports: {error}
      </p>
    );
  }

  const stockData = stock.data || [];
  const expiryData = expiry.data || [];
  const orderData = orders.data || [];
  const supplierData = suppliers.data || [];

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-brand-dark">
          Reports & Analytics
        </h1>

        <p className="text-sm text-gray-500 mt-1">
          Generate and export MediSync AI operational reports.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        <ReportCard
          title="Stockout Report"
          description="Medicine stockout risk across facilities."
          count={stockData.length}
          onExport={() => exportStockout(stockData)}
        />

        <ReportCard
          title="Expiry Report"
          description="Medicine batches requiring expiry attention."
          count={expiryData.length}
          onExport={() => exportExpiry(expiryData)}
        />

        <ReportCard
          title="Procurement Report"
          description="Purchase orders and their current statuses."
          count={orderData.length}
          onExport={() => exportProcurement(orderData)}
        />

        <ReportCard
          title="Supplier Report"
          description="Supplier order and delivery performance."
          count={supplierData.length}
          onExport={() => exportSuppliers(supplierData)}
        />

      </div>

      <div className="bg-white border rounded-xl p-6">
        <h2 className="text-lg font-semibold text-brand-dark">
          Complete Report
        </h2>

        <p className="text-sm text-gray-500 mt-2">
          Generate a combined printable report containing all four
          report categories.
        </p>

        <button
          onClick={() =>
            printReport(
              stockData,
              expiryData,
              orderData,
              supplierData
            )
          }
          className="mt-5 bg-brand-dark text-white px-5 py-3 rounded-lg hover:opacity-90"
        >
          Print / Save Complete PDF
        </button>
      </div>

    </div>
  );
}