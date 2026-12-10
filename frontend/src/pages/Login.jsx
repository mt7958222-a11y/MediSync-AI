import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();

  const [email, setEmail] = useState('admin@medisync.local');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(email, password);
      nav('/');
    } catch (e) {
      setError(e.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <section
        className="bg-white p-8 rounded-xl border border-slate-200 w-full max-w-md space-y-4"
        aria-labelledby="login-heading"
      >
        <h1
          id="login-heading"
          className="text-2xl font-semibold text-brand-dark"
        >
          MediSync AI
        </h1>

        <p className="text-sm text-slate-600">
          Predict shortages. Reduce wastage. Coordinate smarter supply.
        </p>

        <form onSubmit={submit} className="space-y-4">

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-400 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              placeholder="Enter your email"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-400 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              placeholder="Enter your password"
            />
          </div>

          {error && (
            <p
              role="alert"
              aria-live="assertive"
              className="text-red-700 text-sm"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand text-white rounded py-2 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

        </form>

        <p className="text-xs text-slate-600">
          Demo logins are for simulated data only. Change them before any real use.
        </p>
      </section>
    </main>
  );
}