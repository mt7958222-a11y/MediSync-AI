import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';
import ProposalReview from '../components/ProposalReview.jsx';

export default function Redistribution() {
  const recs = useApi(() => api.recommendations());
  const proposals = useApi(() => api.proposals());
  const hospitals = useApi(() => api.hospitals());
  const medicines = useApi(() => api.medicines());

  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [inventory, setInventory] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(false);

  const [form, setForm] = useState({
    sourceHospitalId: '',
    destinationHospitalId: '',
    medicineId: '',
    batchId: '',
    quantity: '',
    reason: ''
  });

  // Load source hospital inventory
  useEffect(() => {
    if (!form.sourceHospitalId) {
      setInventory([]);
      return;
    }

    let cancelled = false;

    async function loadInventory() {
      setLoadingInventory(true);
      setInventory([]);
      setForm((prev) => ({ ...prev, batchId: '' }));

      try {
        const data = await api.inventory(form.sourceHospitalId);

        if (!cancelled) {
          setInventory(data || []);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoadingInventory(false);
      }
    }

    loadInventory();

    return () => {
      cancelled = true;
    };
  }, [form.sourceHospitalId]);

  const availableBatches = inventory.filter(
    (b) =>
      b.medicineId === form.medicineId &&
      b.status === 'AVAILABLE' &&
      b.quantity > 0
  );

  const selectedBatch = availableBatches.find(
    (b) => b.id === form.batchId
  );

  const updateForm = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'medicineId' || field === 'sourceHospitalId'
        ? { batchId: '', quantity: '' }
        : {})
    }));
  };

  const resetForm = () => {
    setForm({
      sourceHospitalId: '',
      destinationHospitalId: '',
      medicineId: '',
      batchId: '',
      quantity: '',
      reason: ''
    });

    setInventory([]);
    setError(null);
    setShowForm(false);
  };

  // Create manual proposal
  const submitManualProposal = async (e) => {
    e.preventDefault();

    setError(null);
    setMsg(null);

    if (form.sourceHospitalId === form.destinationHospitalId) {
      setError('Source and destination hospitals must be different.');
      return;
    }

    if (!selectedBatch) {
      setError('Please select a valid medicine batch.');
      return;
    }

    const quantity = Number(form.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError('Transfer quantity must be a positive whole number.');
      return;
    }

    if (quantity > selectedBatch.quantity) {
      setError('Transfer quantity exceeds available batch stock.');
      return;
    }

    setSaving(true);

    try {
      await api.createProposal({
        sourceHospitalId: form.sourceHospitalId,
        destinationHospitalId: form.destinationHospitalId,
        medicineId: form.medicineId,
        batchId: form.batchId,
        quantity,
        reason: form.reason.trim()
      });

      setMsg('New redistribution proposal created successfully!');
      resetForm();

      proposals.reload();
      recs.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // Create proposal from AI recommendation
  const propose = async (r) => {
    setMsg(null);
    setError(null);

    try {
      await api.createProposal({
        sourceHospitalId: r.sourceHospitalId,
        destinationHospitalId: r.destinationHospitalId,
        medicineId: r.medicineId,
        batchId: r.batchId,
        quantity: r.quantity,
        reason: r.reason
      });

      setMsg('Recommendation converted into a proposal successfully!');
      proposals.reload();
      recs.reload();
    } catch (e) {
      setError(e.message);
    }
  };

  const nameOfHospital = (id) =>
    hospitals.data?.find((h) => h.id === id)?.name || id?.slice(-6);

  const nameOfMedicine = (id) =>
    medicines.data?.find((m) => m.id === id)?.name || id;

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-brand-dark">
            Smart Redistribution
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Transfer proposals require authorization before inventory moves.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(!showForm);
            setError(null);
            setMsg(null);
          }}
          className="px-4 py-2 rounded-lg bg-brand text-white font-medium"
        >
          + Create New Proposal
        </button>
      </div>

      {msg && (
        <p className="bg-green-50 text-green-700 p-3 rounded-lg text-sm">
          {msg}
        </p>
      )}

      {error && (
        <p className="bg-red-50 text-red-700 p-3 rounded-lg text-sm">
          {error}
        </p>
      )}

      {/* Manual Proposal Form */}
      {showForm && (
        <section className="bg-white border rounded-xl p-5 space-y-4">

          <h2 className="text-lg font-semibold">
            Create New Redistribution Proposal
          </h2>

          <form onSubmit={submitManualProposal} className="space-y-4">

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Source Hospital */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Source Hospital
                </label>

                <select
                  required
                  value={form.sourceHospitalId}
                  onChange={(e) =>
                    updateForm('sourceHospitalId', e.target.value)
                  }
                  className="w-full border rounded-lg p-2"
                >
                  <option value="">Select source hospital</option>

                  {(hospitals.data || []).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Destination Hospital */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Destination Hospital
                </label>

                <select
                  required
                  value={form.destinationHospitalId}
                  onChange={(e) =>
                    updateForm('destinationHospitalId', e.target.value)
                  }
                  className="w-full border rounded-lg p-2"
                >
                  <option value="">Select destination hospital</option>

                  {(hospitals.data || [])
                    .filter((h) => h.id !== form.sourceHospitalId)
                    .map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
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
                  required
                  value={form.medicineId}
                  onChange={(e) =>
                    updateForm('medicineId', e.target.value)
                  }
                  className="w-full border rounded-lg p-2"
                >
                  <option value="">Select medicine</option>

                  {(medicines.data || []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Batch */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Medicine Batch
                </label>

                <select
                  required
                  value={form.batchId}
                  onChange={(e) =>
                    updateForm('batchId', e.target.value)
                  }
                  disabled={!form.medicineId || loadingInventory}
                  className="w-full border rounded-lg p-2"
                >
                  <option value="">
                    {loadingInventory
                      ? 'Loading batches...'
                      : 'Select batch'}
                  </option>

                  {availableBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} — {b.quantity} available
                    </option>
                  ))}
                </select>
              </div>

              {/* Available Quantity */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Available Batch Quantity
                </label>

                <input
                  readOnly
                  value={selectedBatch?.quantity ?? ''}
                  placeholder="Select a batch first"
                  className="w-full border rounded-lg p-2 bg-slate-50"
                />
              </div>

              {/* Transfer Quantity */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Proposed Transfer Quantity
                </label>

                <input
                  type="number"
                  min="1"
                  max={selectedBatch?.quantity || undefined}
                  required
                  disabled={!selectedBatch}
                  value={form.quantity}
                  onChange={(e) =>
                    updateForm('quantity', e.target.value)
                  }
                  placeholder="Enter quantity"
                  className="w-full border rounded-lg p-2"
                />
              </div>

            </div>

            {/* Reason */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Reason for Transfer
              </label>

              <textarea
                value={form.reason}
                onChange={(e) =>
                  updateForm('reason', e.target.value)
                }
                placeholder="Enter reason for redistribution..."
                rows="3"
                className="w-full border rounded-lg p-2"
              />
            </div>

            <div className="flex gap-3">

              <button
                type="submit"
                disabled={saving || loadingInventory}
                className="px-5 py-2 rounded-lg bg-brand text-white disabled:opacity-50"
              >
                {saving ? 'Creating...' : 'Submit Proposal'}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2 rounded-lg border"
              >
                Cancel
              </button>

            </div>

          </form>
        </section>
      )}

      {/* AI Recommendations */}
      <section className="space-y-3">

        <h2 className="font-semibold text-lg">
          AI Recommended Transfers
        </h2>

        {recs.error && (
          <p className="text-red-700">{recs.error}</p>
        )}

        {(recs.data || []).map((r) => (
          <div
            key={r.batchId + r.destinationHospitalId}
            className="bg-white border rounded-lg p-4 text-sm"
          >
            <div className="flex flex-wrap justify-between items-center gap-3">

              <span>
                <b>{r.quantity}</b> × {r.medicineName}
                {' '} (Batch: {r.batchNumber})
                <br />
                {r.sourceHospitalName} → {r.destinationHospitalName}
              </span>

              <button
                onClick={() => propose(r)}
                className="px-3 py-2 rounded bg-brand text-white"
              >
                Create Proposal
              </button>

            </div>

            <p className="text-slate-600 mt-2">
              {r.reason}
            </p>
          </div>
        ))}

        {recs.data?.length === 0 && (
          <p className="text-sm text-slate-500">
            No transfer matches.
          </p>
        )}

      </section>

      {/* Existing Proposals */}
      <section className="space-y-3">

        <h2 className="font-semibold text-lg">
          Redistribution Proposals
        </h2>

        {(proposals.data || []).map((p) => (
          <ProposalReview
            key={p.id}
            proposal={p}
            onDecided={() => {
              proposals.reload();
              recs.reload();
            }}
            label={{
              medicine: nameOfMedicine(p.medicineId),
              source: nameOfHospital(p.sourceHospitalId),
              destination: nameOfHospital(p.destinationHospitalId)
            }}
          />
        ))}

        {proposals.data?.length === 0 && (
          <p className="text-sm text-slate-500">
            No proposals created yet.
          </p>
        )}

      </section>

    </div>
  );
}