import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

import { Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function WhatIfComparisonChart({ originalData, simulatedData }) {
  const simulatedMap = new Map(
    simulatedData.map((item) => [
      `${item.hospitalId}-${item.medicineId}`,
      item,
    ])
  );

  const comparisons = originalData
    .map((original) => {
      const key = `${original.hospitalId}-${original.medicineId}`;
      const simulated = simulatedMap.get(key);

      if (!simulated) return null;

      return {
        name: `${original.medicineName} (${original.hospitalName})`,
        originalDays: original.daysOfCover ?? 0,
        simulatedDays: simulated.daysOfCover ?? 0,
        originalRisk: riskValue(original.riskLevel),
        simulatedRisk: riskValue(simulated.riskLevel),
      };
    })
    .filter(Boolean);

  if (comparisons.length === 0) {
    return (
      <div className="bg-white border rounded-xl p-5">
        <h2 className="text-lg font-semibold mb-2">
          What-If Comparison Chart
        </h2>
        <p className="text-sm text-slate-500">
          No matching prediction data is available for comparison.
        </p>
      </div>
    );
  }

  const daysChart = {
    labels: comparisons.map((item) => item.name),
    datasets: [
      {
        label: 'Original Days of Stock',
        data: comparisons.map((item) => item.originalDays),
        backgroundColor: '#2563eb',
      },
      {
        label: 'Simulated Days of Stock',
        data: comparisons.map((item) => item.simulatedDays),
        backgroundColor: '#f59e0b',
      },
    ],
  };

  const riskChart = {
    labels: comparisons.map((item) => item.name),
    datasets: [
      {
        label: 'Original Risk',
        data: comparisons.map((item) => item.originalRisk),
        backgroundColor: '#2563eb',
      },
      {
        label: 'Simulated Risk',
        data: comparisons.map((item) => item.simulatedRisk),
        backgroundColor: '#f59e0b',
      },
    ],
  };

  const options = (title) => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: title,
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            if (title.includes('Risk')) {
              return `${context.dataset.label}: ${riskLabel(context.raw)}`;
            }
            return `${context.dataset.label}: ${context.raw} days`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border rounded-xl p-5">
        <h2 className="text-lg font-semibold mb-4">
          Original vs Simulated Stock Coverage
        </h2>
        <div className="h-80">
          <Bar data={daysChart} options={options('Days of Stock Remaining')} />
        </div>
      </div>

      <div className="bg-white border rounded-xl p-5">
        <h2 className="text-lg font-semibold mb-4">
          Original vs Simulated Stockout Risk
        </h2>
        <p className="text-xs text-slate-500 mb-3">
          Risk scale: Low = 1, Medium = 2, High = 3, Critical = 4.
        </p>
        <div className="h-80">
          <Bar data={riskChart} options={options('Stockout Risk Comparison')} />
        </div>
      </div>
    </div>
  );
}

function riskValue(level) {
  const values = {
    LOW: 1,
    MEDIUM: 2,
    HIGH: 3,
    CRITICAL: 4,
  };

  return values[level] ?? 0;
}

function riskLabel(value) {
  const labels = {
    1: 'Low',
    2: 'Medium',
    3: 'High',
    4: 'Critical',
  };

  return labels[value] ?? 'Unknown';
}
