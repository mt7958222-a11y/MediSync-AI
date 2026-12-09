import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { Bar } from 'react-chartjs-2';
import ReactMarkdown from 'react-markdown';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function MlForecast() {
  const [medicines, setMedicines] = useState([]);
  const [hospitals, setHospitals] = useState([]);

  const [medicineId, setMedicineId] = useState('');
  const [hospitalId, setHospitalId] = useState('');
  const [forecastDays, setForecastDays] = useState(7);

  const [result, setResult] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [geminiInsights, setGeminiInsights] = useState(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiError, setGeminiError] = useState('');

  const [loading, setLoading] = useState(false);
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [error, setError] = useState('');
  const [evaluationError, setEvaluationError] = useState('');
  const [historyError, setHistoryError] = useState('');

  const [historicalData, setHistoricalData] = useState([]);

  const [historyHospitalFilter, setHistoryHospitalFilter] =
    useState('ALL');

  const [historyMedicineFilter, setHistoryMedicineFilter] =
    useState('ALL');

  // Load medicines, hospitals and actual historical records
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      const [medicineResult, hospitalResult, historyResult] =
        await Promise.allSettled([
          api.medicines(),
          api.hospitals(),
          api.actualDataSummary(),
        ]);

      if (cancelled) return;

      if (medicineResult.status === 'fulfilled') {
        setMedicines(
          Array.isArray(medicineResult.value)
            ? medicineResult.value
            : []
        );
      } else {
        setError('Unable to load medicines.');
      }

      if (hospitalResult.status === 'fulfilled') {
        setHospitals(
          Array.isArray(hospitalResult.value)
            ? hospitalResult.value
            : []
        );
      } else {
        setError('Unable to load hospitals.');
      }

      if (historyResult.status === 'fulfilled') {
        const records = historyResult.value?.records;

        setHistoricalData(
          Array.isArray(records) ? records : []
        );
      } else {
        setHistoryError(
          'Unable to load actual historical consumption data.'
        );
      }

      setDataLoading(false);
      setHistoryLoading(false);
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Generate ML forecast
  const handleForecast = async (e) => {
    e.preventDefault();

    if (!medicineId || !hospitalId) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await api.mlForecast(
        medicineId,
        hospitalId,
        forecastDays
      );

      setResult(data);
    } catch (err) {
      setError(
        err.message || 'Forecast generation failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Evaluate model using genuine held-out actual records
  const handleEvaluation = async () => {
    if (!medicineId || !hospitalId) return;

    setEvaluationLoading(true);
    setEvaluationError('');
    setEvaluation(null);

    try {
      const data = await api.mlEvaluation(
        medicineId,
        hospitalId
      );

      setEvaluation(data);
    } catch (err) {
      setEvaluationError(
        err.message || 'Model evaluation failed.'
      );
    } finally {
      setEvaluationLoading(false);
    }
  };

  // Generate inventory insights using Google Gemini
  const handleGeminiInsights = async () => {
    if (!medicineId || !hospitalId) return;

    setGeminiLoading(true);
    setGeminiError('');
    setGeminiInsights(null);

    try {
      const data = await api.geminiInsights(
        hospitalId,
        medicineId
      );

      if (data?.status !== 'SUCCESS') {
        throw new Error(
          data?.message ||
          'Gemini could not generate insights.'
        );
      }

      setGeminiInsights(data);
    } catch (err) {
      setGeminiError(
        err.message || 'Gemini AI request failed.'
      );
    } finally {
      setGeminiLoading(false);
    }
  };

  // Selected hospital and medicine
  const selectedMedicine = medicines.find(
    (m) => String(m.id) === String(medicineId)
  );

  const selectedHospital = hospitals.find(
    (h) => String(h.id) === String(hospitalId)
  );

  // Forecast data availability
  const available = Number(
    result?.availableDailyRecords ?? 0
  );

  const required = Number(
    result?.requiredDailyRecords ?? 10
  );

  const progress =
    required > 0
      ? Math.min((available / required) * 100, 100)
      : 0;

  // Evaluation response handling
  const evaluationStatus = evaluation?.status || '';

  const comparisonRecords = Array.isArray(
    evaluation?.comparison
  )
    ? evaluation.comparison
    : Array.isArray(evaluation?.records)
      ? evaluation.records
      : [];

  const testRecordCount = Number(
    evaluation?.testRecordCount ??
    evaluation?.testRecords ??
    evaluation?.testSize ??
    comparisonRecords.length
  );

  const hasValidMetrics =
    evaluationStatus === 'SUCCESS' &&
    Number.isFinite(Number(evaluation?.mae)) &&
    Number.isFinite(Number(evaluation?.rmse)) &&
    testRecordCount > 0;

  // Actual vs Predicted chart
  const evaluationChartData = {
    labels: comparisonRecords.map(
      (record, index) =>
        record.date || `Test ${index + 1}`
    ),

    datasets: [
      {
        label: 'Actual Consumption',
        data: comparisonRecords.map((record) =>
          Number(record.actual ?? record.actualValue ?? 0)
        ),
        backgroundColor: 'rgba(37, 99, 235, 0.75)',
        borderRadius: 5,
      },
      {
        label: 'Predicted Consumption',
        data: comparisonRecords.map((record) =>
          Number(record.predicted ?? record.predictedValue ?? 0)
        ),
        backgroundColor: 'rgba(16, 185, 129, 0.75)',
        borderRadius: 5,
      },
    ],
  };

  // Filter historical records
  const filteredHistoricalData = historicalData.filter(
    (record) => {
      const hospitalMatches =
        historyHospitalFilter === 'ALL' ||
        String(record.hospitalId) ===
          String(historyHospitalFilter);

      const medicineMatches =
        historyMedicineFilter === 'ALL' ||
        String(record.medicineId) ===
          String(historyMedicineFilter);

      return hospitalMatches && medicineMatches;
    }
  );

  // Calculate historical statistics
  const totalConsumption = filteredHistoricalData.reduce(
    (total, record) =>
      total + Number(record.quantityUsed || 0),
    0
  );

  const uniqueHistoricalDates = new Set(
    filteredHistoricalData.map((record) => record.date)
  );

  // Prepare chart data AFTER filtering
  const historicalChartData = {
    labels: filteredHistoricalData.map((record) => {
      const medicine = medicines.find(
        (m) =>
          String(m.id) === String(record.medicineId)
      );

      const hospital = hospitals.find(
        (h) =>
          String(h.id) === String(record.hospitalId)
      );

      return `${medicine?.name || 'Medicine'} - ${
        hospital?.name || 'Hospital'
      }`;
    }),

    datasets: [
      {
        label: 'Actual Consumption',

        data: filteredHistoricalData.map(
          (record) =>
            Number(record.quantityUsed || 0)
        ),

        backgroundColor: 'rgba(37, 99, 235, 0.75)',
        borderRadius: 6,
      },
    ],
  };

  // Format Gemini response for Markdown rendering
  const formattedGeminiInsights =
    typeof geminiInsights?.insights === 'string'
      ? geminiInsights.insights.replace(/\\([#*`])/g, '$1')
      : JSON.stringify(
          geminiInsights?.insights ?? '',
          null,
          2
        );

  if (dataLoading) {
    return (
      <div className="p-6">
        Loading forecast dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div>
        <h1 className="text-3xl font-bold text-brand-dark">
          AI Medicine Demand Forecast
        </h1>

        <p className="mt-2 text-slate-500">
          Machine learning-based medicine demand analysis.
        </p>
      </div>

      {/* API ERROR */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* FORECAST CONFIGURATION */}
      <form
        onSubmit={handleForecast}
        className="rounded-2xl border bg-white p-6 shadow-sm space-y-5"
      >
        <h2 className="text-xl font-semibold">
          Forecast Configuration
        </h2>

        <div className="grid gap-5 md:grid-cols-3">

          {/* Hospital */}
          <div>
            <label className="mb-2 block text-sm font-medium">
              Hospital
            </label>

            <select
              value={hospitalId}
              onChange={(e) => {
                setHospitalId(e.target.value);
                setResult(null);
                setEvaluation(null);
                setEvaluationError('');
                setGeminiInsights(null);
                setGeminiError('');
              }}
              required
              className="w-full rounded-lg border p-3"
            >
              <option value="">
                Select Hospital
              </option>

              {hospitals
                .filter((h) => h.active !== false)
                .map((h) => (
                  <option
                    key={h.id}
                    value={h.id}
                  >
                    {h.name}
                  </option>
                ))}
            </select>
          </div>

          {/* Medicine */}
          <div>
            <label className="mb-2 block text-sm font-medium">
              Medicine
            </label>

            <select
              value={medicineId}
              onChange={(e) => {
                setMedicineId(e.target.value);
                setResult(null);
                setEvaluation(null);
                setEvaluationError('');
                setGeminiInsights(null);
                setGeminiError('');
              }}
              required
              className="w-full rounded-lg border p-3"
            >
              <option value="">
                Select Medicine
              </option>

              {medicines.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                >
                  {m.name} {m.strength || ''}
                </option>
              ))}
            </select>
          </div>

          {/* Forecast Duration */}
          <div>
            <label className="mb-2 block text-sm font-medium">
              Forecast Duration
            </label>

            <select
              value={forecastDays}
              onChange={(e) =>
                setForecastDays(Number(e.target.value))
              }
              className="w-full rounded-lg border p-3"
            >
              <option value={7}>7 Days</option>
              <option value={14}>14 Days</option>
              <option value={30}>30 Days</option>
            </select>
          </div>

        </div>

        <div className="flex flex-wrap gap-3">

          <button
            type="submit"
            disabled={
              loading || !medicineId || !hospitalId
            }
            className="rounded-lg bg-brand-dark px-6 py-3 font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {loading
              ? 'Analyzing Data...'
              : 'Generate Forecast'}
          </button>

          <button
            type="button"
            onClick={handleEvaluation}
            disabled={
              evaluationLoading || !medicineId || !hospitalId
            }
            className="rounded-lg border border-brand-dark px-6 py-3 font-medium text-brand-dark hover:bg-slate-50 disabled:opacity-50"
          >
            {evaluationLoading
              ? 'Evaluating Model...'
              : 'Evaluate ML Model'}
          </button>

          <button
            type="button"
            onClick={handleGeminiInsights}
            disabled={
              geminiLoading || !medicineId || !hospitalId
            }
            className="rounded-lg border border-violet-600 px-6 py-3 font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-50"
          >
            {geminiLoading
              ? 'Generating AI Insights...'
              : 'Generate Gemini Insights'}
          </button>

        </div>
      </form>

      {/* GOOGLE GEMINI INVENTORY INSIGHTS */}
      {(geminiLoading || geminiError || geminiInsights) && (
        <section className="rounded-2xl border border-violet-200 bg-white p-6 shadow-sm space-y-4">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-brand-dark">
                Google Gemini AI Insights
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                AI-generated explanation of the selected medicine's current inventory.
              </p>
            </div>

            {geminiInsights && (
              <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-medium text-violet-800">
                {geminiInsights.provider || 'Google Gemini'} · {geminiInsights.model || 'AI'}
              </span>
            )}
          </div>

          {geminiLoading && (
            <p className="text-slate-500">
              Gemini is analyzing the inventory data...
            </p>
          )}

          {geminiError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
              {geminiError}
            </div>
          )}

          {geminiInsights && (
            <>

              {/* INVENTORY INFORMATION */}
              {geminiInsights.inventoryData && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

                  {[
                    [
                      'Available Stock',
                      geminiInsights.inventoryData.availableStock,
                    ],
                    [
                      'Expired Stock',
                      geminiInsights.inventoryData.expiredStock,
                    ],
                    [
                      'Expiring in 30 Days',
                      geminiInsights.inventoryData.expiringWithin30Days,
                    ],
                    [
                      'Lead Time (Days)',
                      geminiInsights.inventoryData.supplierLeadTimeDays,
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl bg-slate-50 p-4"
                    >
                      <p className="text-sm text-slate-500">
                        {label}
                      </p>

                      <p className="mt-2 text-2xl font-bold text-brand-dark">
                        {Number(value ?? 0).toLocaleString()}
                      </p>
                    </div>
                  ))}

                </div>
              )}

              {/* GEMINI MARKDOWN ANALYSIS */}
              <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-5">

                <h3 className="font-semibold text-violet-900">
                  AI Analysis & Recommendations
                </h3>

                <div
                  className="
                    mt-4 text-sm leading-7 text-slate-700
                    [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-2xl [&_h1]:font-bold
                    [&_h2]:mb-3 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold
                    [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold
                    [&_p]:mb-3
                    [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6
                    [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6
                    [&_li]:mb-1
                    [&_strong]:font-bold [&_strong]:text-slate-900
                    [&_code]:rounded [&_code]:bg-slate-200 [&_code]:px-1
                  "
                >

                  <ReactMarkdown>
                    {formattedGeminiInsights}
                  </ReactMarkdown>

                </div>

              </div>

              <p className="text-xs text-slate-500">
                AI output is decision support only. Verify inventory records and follow authorised procurement and stock-control procedures.
              </p>

              {/* GEMINI TECHNICAL RESPONSE */}
              <details className="rounded-xl border p-4">

                <summary className="cursor-pointer font-semibold">
                  Gemini Technical Response
                </summary>

                <pre className="mt-4 overflow-auto rounded-lg bg-slate-900 p-4 text-sm text-green-300">
                  {JSON.stringify(geminiInsights, null, 2)}
                </pre>

              </details>

            </>
          )}

        </section>
      )}

      {/* MODEL EVALUATION */}
      {(evaluation || evaluationError || evaluationLoading) && (
        <div className="rounded-2xl border bg-white p-6 shadow-sm space-y-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="text-xl font-bold text-brand-dark">
                ML Model Evaluation
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Evaluation on later, held-out actual consumption records.
              </p>
            </div>

            {evaluation && (
              <span
                className={`rounded-full px-3 py-1 text-sm font-medium ${
                  evaluationStatus === 'SUCCESS'
                    ? 'bg-green-100 text-green-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {evaluationStatus === 'SUCCESS'
                  ? 'Evaluation Successful'
                  : evaluationStatus.replaceAll('_', ' ')}
              </span>
            )}

          </div>

          {evaluationLoading && (
            <p className="text-slate-500">
              Evaluating the model using actual historical records...
            </p>
          )}

          {evaluationError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
              {evaluationError}
            </div>
          )}

          {evaluation && evaluationStatus === 'INSUFFICIENT_DATA' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">

              <h3 className="font-semibold">
                Insufficient Actual Data for Evaluation
              </h3>

              <p className="mt-2 text-sm">
                {evaluation.message ||
                  'More genuine daily consumption records are required before the model can be evaluated.'}
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">

                <div className="rounded-lg bg-white p-4">
                  <p className="text-sm text-slate-500">
                    Available Daily Records
                  </p>

                  <p className="mt-1 text-2xl font-bold">
                    {evaluation.availableDailyRecords ?? 0}
                  </p>
                </div>

                <div className="rounded-lg bg-white p-4">
                  <p className="text-sm text-slate-500">
                    Required Daily Records
                  </p>

                  <p className="mt-1 text-2xl font-bold">
                    {evaluation.requiredDailyRecords ?? 15}
                  </p>
                </div>

              </div>

              <p className="mt-4 text-sm">
                MAE and RMSE are not displayed because there are not enough
                actual records to produce a reliable held-out evaluation.
              </p>

            </div>
          )}

          {evaluation && evaluationStatus === 'SUCCESS' && !hasValidMetrics && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800">
              The evaluation response did not contain valid metrics or test records.
              Check the technical response before interpreting the results.
            </div>
          )}

          {hasValidMetrics && (
            <>

              {/* METRICS */}
              <div className="grid gap-4 sm:grid-cols-3">

                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-sm text-slate-500">
                    Mean Absolute Error (MAE)
                  </p>

                  <p className="mt-2 text-3xl font-bold text-brand-dark">
                    {Number(evaluation.mae).toFixed(2)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Average absolute prediction error
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-sm text-slate-500">
                    Root Mean Squared Error (RMSE)
                  </p>

                  <p className="mt-2 text-3xl font-bold text-brand-dark">
                    {Number(evaluation.rmse).toFixed(2)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Penalizes larger prediction errors
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-sm text-slate-500">
                    Test Records
                  </p>

                  <p className="mt-2 text-3xl font-bold text-brand-dark">
                    {testRecordCount}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Held-out actual observations
                  </p>
                </div>

              </div>

              {/* ACTUAL VS PREDICTED CHART */}
              {comparisonRecords.length > 0 && (
                <div className="rounded-xl border p-4">

                  <h3 className="mb-2 font-semibold">
                    Actual vs Predicted Consumption
                  </h3>

                  <p className="mb-4 text-sm text-slate-500">
                    Comparison of actual observations with model predictions.
                  </p>

                  <div className="h-80">

                    <Bar
                      data={evaluationChartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,

                        plugins: {
                          legend: {
                            position: 'top',
                          },

                          tooltip: {
                            enabled: true,
                          },
                        },

                        scales: {
                          y: {
                            beginAtZero: true,

                            title: {
                              display: true,
                              text: 'Quantity Used',
                            },
                          },

                          x: {
                            title: {
                              display: true,
                              text: 'Test Date',
                            },
                          },
                        },
                      }}
                    />

                  </div>
                </div>
              )}

            </>
          )}

          {/* EVALUATION TECHNICAL RESPONSE */}
          {evaluation && (
            <details className="rounded-xl border p-4">

              <summary className="cursor-pointer font-semibold">
                Evaluation Technical Response
              </summary>

              <pre className="mt-4 overflow-auto rounded-lg bg-slate-900 p-4 text-sm text-green-300">
                {JSON.stringify(evaluation, null, 2)}
              </pre>

            </details>
          )}

        </div>
      )}

      {/* FORECAST RESULTS */}
      {result && (
        <>

          <div className="grid gap-4 md:grid-cols-2">

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">
                Selected Hospital
              </p>

              <h3 className="mt-2 text-lg font-semibold">
                {selectedHospital?.name || 'Hospital'}
              </h3>
            </div>

            <div className="rounded-xl border bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">
                Selected Medicine
              </p>

              <h3 className="mt-2 text-lg font-semibold">
                {selectedMedicine?.name || 'Medicine'}
              </h3>
            </div>

          </div>

          {/* DATA AVAILABILITY */}
          <div className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <h2 className="text-xl font-semibold">
                Historical Data Availability
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-sm font-medium ${
                  result.status === 'INSUFFICIENT_DATA'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-green-100 text-green-800'
                }`}
              >
                {result.status === 'INSUFFICIENT_DATA'
                  ? 'Insufficient Data'
                  : result.status}
              </span>

            </div>

            <div className="grid gap-4 sm:grid-cols-2">

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">
                  Available Daily Records
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {available}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">
                  Required Daily Records
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {required}
                </p>
              </div>

            </div>

            <div>
              <div className="mb-2 flex justify-between text-sm">
                <span>Data readiness</span>

                <span className="font-semibold">
                  {progress.toFixed(0)}%
                </span>
              </div>

              <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-brand-dark transition-all"
                  style={{
                    width: `${progress}%`,
                  }}
                />
              </div>
            </div>

            {result.status === 'INSUFFICIENT_DATA' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">

                <h3 className="font-semibold">
                  More Historical Data Required
                </h3>

                <p className="mt-2 text-sm">
                  The selected hospital and medicine
                  combination does not yet have enough
                  actual daily consumption records for
                  forecasting.
                </p>

                <p className="mt-2 text-sm">
                  Collect legitimate historical consumption
                  records to improve data availability.
                </p>

              </div>
            )}

          </div>

          {/* TECHNICAL RESPONSE */}
          <details className="rounded-xl border bg-white p-5">

            <summary className="cursor-pointer font-semibold">
              Technical Response
            </summary>

            <pre className="mt-4 overflow-auto rounded-lg bg-slate-900 p-4 text-sm text-green-300">
              {JSON.stringify(result, null, 2)}
            </pre>

          </details>

        </>
      )}

      {/* HISTORICAL CONSUMPTION DASHBOARD */}
      <div className="rounded-2xl border bg-white p-6 shadow-sm space-y-5">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-xl font-bold text-brand-dark">
              Historical Medicine Consumption
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Actual consumption records retrieved from MongoDB.
            </p>
          </div>

          <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
            ACTUAL DATA
          </span>

        </div>

        {/* HISTORY LOADING */}
        {historyLoading ? (
          <p className="text-slate-500">
            Loading historical records...
          </p>
        ) : historyError ? (
          <div className="rounded-lg bg-red-50 p-4 text-red-700">
            {historyError}
          </div>
        ) : historicalData.length === 0 ? (
          <div className="rounded-lg bg-amber-50 p-4 text-amber-800">
            No actual historical consumption records available.
          </div>
        ) : (
          <>

            {/* FILTERS */}
            <div className="grid gap-4 md:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Filter by Hospital
                </label>

                <select
                  value={historyHospitalFilter}
                  onChange={(e) =>
                    setHistoryHospitalFilter(e.target.value)
                  }
                  className="w-full rounded-lg border p-3"
                >
                  <option value="ALL">
                    All Hospitals
                  </option>

                  {hospitals.map((hospital) => (
                    <option
                      key={hospital.id}
                      value={hospital.id}
                    >
                      {hospital.name}
                    </option>
                  ))}

                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Filter by Medicine
                </label>

                <select
                  value={historyMedicineFilter}
                  onChange={(e) =>
                    setHistoryMedicineFilter(e.target.value)
                  }
                  className="w-full rounded-lg border p-3"
                >
                  <option value="ALL">
                    All Medicines
                  </option>

                  {medicines.map((medicine) => (
                    <option
                      key={medicine.id}
                      value={medicine.id}
                    >
                      {medicine.name}
                    </option>
                  ))}

                </select>
              </div>

            </div>

            {/* FILTERED STATISTICS */}
            <div className="grid gap-4 sm:grid-cols-3">

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">
                  Matching Records
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {filteredHistoricalData.length}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">
                  Distinct Dates
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {uniqueHistoricalDates.size}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-500">
                  Total Consumption
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {totalConsumption.toLocaleString()}
                </p>
              </div>

            </div>

            {/* EMPTY FILTER RESULT */}
            {filteredHistoricalData.length === 0 ? (
              <div className="rounded-lg bg-amber-50 p-4 text-amber-800">
                No records match the selected hospital and medicine filters.
              </div>
            ) : (
              <>

                {/* CHART */}
                <div className="rounded-xl border p-4">

                  <h3 className="mb-4 font-semibold">
                    Actual Consumption by Hospital and Medicine
                  </h3>

                  <div className="h-80">

                    <Bar
                      data={historicalChartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,

                        plugins: {
                          legend: {
                            position: 'top',
                          },

                          tooltip: {
                            enabled: true,
                          },
                        },

                        scales: {
                          y: {
                            beginAtZero: true,

                            title: {
                              display: true,
                              text: 'Quantity Used',
                            },
                          },
                        },
                      }}
                    />

                  </div>
                </div>

                {/* TABLE */}
                <div>

                  <h3 className="mb-4 font-semibold">
                    Actual Consumption Records
                  </h3>

                  <div className="overflow-x-auto rounded-xl border">

                    <table className="w-full text-sm">

                      <thead className="bg-slate-50">
                        <tr>
                          <th className="p-3 text-left">Date</th>
                          <th className="p-3 text-left">Hospital</th>
                          <th className="p-3 text-left">Medicine</th>
                          <th className="p-3 text-right">
                            Quantity Used
                          </th>
                          <th className="p-3 text-right">
                            Source Records
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredHistoricalData.map((record, index) => {

                          const medicine = medicines.find(
                            (m) =>
                              String(m.id) ===
                              String(record.medicineId)
                          );

                          const hospital = hospitals.find(
                            (h) =>
                              String(h.id) ===
                              String(record.hospitalId)
                          );

                          return (
                            <tr
                              key={`${record.hospitalId}-${record.medicineId}-${record.date}-${index}`}
                              className="border-t hover:bg-slate-50"
                            >

                              <td className="p-3">
                                {record.date}
                              </td>

                              <td className="p-3">
                                {hospital?.name || 'Unknown Hospital'}
                              </td>

                              <td className="p-3">
                                {medicine?.name || 'Unknown Medicine'}
                              </td>

                              <td className="p-3 text-right font-semibold">
                                {Number(record.quantityUsed || 0).toLocaleString()}
                              </td>

                              <td className="p-3 text-right">
                                {record.sourceRecords ?? '-'}
                              </td>

                            </tr>
                          );
                        })}
                      </tbody>

                    </table>

                  </div>
                </div>

              </>
            )}

          </>
        )}

      </div>

    </div>
  );
}