import { useState } from 'react';
import { api } from '../services/api.js';

/** Human-in-the-loop review: approving a proposal is what actually moves stock. */
export default function ProposalReview({ proposal, label, onDecided }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const decide = async (status) => {
    setBusy(true); setError(null);
    try { await api.decideProposal(proposal.id, status); onDecided(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 text-sm">
      <div className="flex justify-between">
        <span><b>{proposal.quantity}</b> × {label.medicine}: {label.source} → {label.destination}</span>
        <span className="font-semibold">{proposal.status}</span>
      </div>
      {proposal.reason && <p className="text-slate-600 mt-1">{proposal.reason}</p>}
      {proposal.status === 'PROPOSED' && (
        <div className="mt-2 flex gap-2">
          <button disabled={busy} onClick={() => decide('APPROVED')} className="px-3 py-1 rounded bg-brand text-white disabled:opacity-50">Approve</button>
          <button disabled={busy} onClick={() => decide('REJECTED')} className="px-3 py-1 rounded bg-slate-200 disabled:opacity-50">Reject</button>
        </div>
      )}
      {error && <p className="text-red-700 mt-2">{error}</p>}
    </div>
  );
}
