import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('admin@medisync.local');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState(null);

  if (user) return <Navigate to="/" replace />;

  const submit = async () => {
    setError(null);
    try { await login(email, password); nav('/'); } catch (e) { setError(e.message); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-white p-8 rounded-xl border border-slate-200 w-96 space-y-4">
        <h1 className="text-2xl font-semibold text-brand-dark">MediSync AI</h1>
        <p className="text-sm text-slate-500">Predict shortages. Reduce wastage. Coordinate smarter supply.</p>
        <input className="w-full border rounded px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
        <input className="w-full border rounded px-3 py-2" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
          onKeyDown={(e) => e.key === 'Enter' && submit()} />
        {error && <p className="text-red-700 text-sm">{error}</p>}
        <button onClick={submit} className="w-full bg-brand text-white rounded py-2">Sign in</button>
        <p className="text-xs text-slate-400">Demo logins are for simulated data only. Change them before any real use.</p>
      </div>
    </div>
  );
}
