import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import RiskBadge from '../components/RiskBadge.jsx';
import WhatIfComparisonChart from '../components/WhatIfComparisonChart.jsx';

export default function Predictions() {
  const [multiplier, setMultiplier] = useState(1);
  const [originalData, setOriginalData] = useState([]);
  const [simulatedData, setSimulatedData] = useState([]);
  const [expiryData, setExpiryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadPredictions() {
      setLoading(true);
      setError('');

      try {
        const [original, simulated, expiry] = await Promise.all([
          api.stockout(1),
          api.stockout(multiplier),
          api.expiry(),
        ]);

        if (!cancelled) {
          setOriginalData(original || []);
          setSimulatedData(simulated || []);
          setExpiryData(expiry || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load predictions.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPredictions();

    return () => {
      cancelled = true;
    };
  }, [multiplier]);

  if (loading) {
    return <p className="text-slate-500">Loading predictions...</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-brand-dark">
        Predictions & What-If Simulation
      </h1>

      {error && (
        <p className="bg-red-50 text-red-700 p-3 rounded">
          {error}
        </p>
      )}

      <div className="bg-white border rounded-xl p-5">
        <h2 className="font-semibold mb-3">
          Demand Simulation
        </h2>

        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm">
            What-if demand:
            <strong className="ml-2">
              {Math.round(multiplier * 100)}%
            </strong>
          </label>

          <input
            type="range"
            min="0.5"
            max="2"
            step="0.1"
            value={multiplier}
            onChange={(event) =>
              setMultiplier(Number(event.target.value))
            }
            className="w-full max-w-md"
          />
        </div>

        <p className="text-xs text-slate-500 mt-2">
          100% represents current demand. 150% represents a
          simulated 50% increase in demand.
        </p>
      </div>

      {!error && (
        <WhatIfComparisonChart
          originalData={originalData}
          simulatedData={simulatedData}
        />
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">
          Simulated Stockout Predictions
        </h2>

        {simulatedData.map((item) => (
          <div
            key={`${item.hospitalId}-${item.medicineId}`}
            className="bg-white border rounded-lg p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={item.riskLevel} />
              <strong>{item.medicineName}</strong>
              <span>· {item.hospitalName}</span>

              <span className="ml-auto text-slate-500">
                {item.daysOfCover == null
                  ? 'No demand'
                  : `${item.daysOfCover} days of cover`}
              </span>
            </div>

            <p className="text-slate-600 mt-2">
              {item.reason}
            </p>
          </div>
        ))}

        {simulatedData.length === 0 && (
          <p className="text-sm text-slate-500">
            No stockout predictions available.
          </p>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Expiry Alerts</h2>

        {expiryData.map((item) => (
          <div
            key={item.batchId}
            className="bg-white border rounded-lg p-3 text-sm"
          >
            <strong>{item.medicineName}</strong>
            {' · '}Batch {item.batchNumber}
            {' · '}{item.hospitalName}
            {' · '}Expires {item.expiryDate}

            <p className="text-slate-600 mt-1">
              {item.reason}
            </p>
          </div>
        ))}

        {expiryData.length === 0 && (
          <p className="text-sm text-slate-500">
            No expiry risks.
          </p>
        )}
      </div>
    </div>
  );
}