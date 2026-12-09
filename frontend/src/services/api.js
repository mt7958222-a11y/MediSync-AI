// Thin REST client. JWT is stored in localStorage for the demo.
const TOKEN_KEY = 'medisync.token';
const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://medisync-ai-1-k4rh.onrender.com';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  const token = tokenStore.get();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    tokenStore.clear();

    if (!path.endsWith('/login')) {
      window.location.assign('/login');
    }
  }

  const data = res.status === 204
    ? null
    : await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }

  return data;
}

export const api = {
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  hospitals: () => request('/api/hospitals'),

  createHospital: (hospital) =>
    request('/api/hospitals', {
      method: 'POST',
      body: hospital,
    }),

  medicines: () => request('/api/medicines'),

  inventory: (hospitalId) =>
    request(`/api/inventory/${hospitalId}`),

  saveBatch: (batch) =>
    request('/api/inventory/batches', {
      method: 'POST',
      body: batch,
    }),

  stockout: (multiplier = 1) =>
    request(`/api/predictions/stockout?demandMultiplier=${multiplier}`),

  expiry: () => request('/api/predictions/expiry'),

  recommendations: () =>
    request('/api/redistribution/recommendations'),

  proposals: () =>
    request('/api/redistribution/proposals'),

  createProposal: (p) =>
    request('/api/redistribution/proposals', {
      method: 'POST',
      body: p,
    }),

  decideProposal: (id, status) =>
    request(`/api/redistribution/proposals/${id}`, {
      method: 'PATCH',
      body: { status },
    }),

  procurement: () =>
    request('/api/procurement/recommendations'),
    // Purchase Order APIs
  purchaseOrders: () =>
    request('/api/procurement/orders'),

  createPurchaseOrder: (order) =>
    request('/api/procurement/orders', {
      method: 'POST',
      body: order,
    }),

  approvePurchaseOrder: (id) =>
    request(`/api/procurement/orders/${id}/approve`, {
      method: 'PATCH',
    }),

  rejectPurchaseOrder: (id) =>
    request(`/api/procurement/orders/${id}/reject`, {
      method: 'PATCH',
    }),

  receivePurchaseOrder: (id, details) =>
    request(`/api/procurement/orders/${id}/receive`, {
      method: 'POST',
      body: details,
    }),
  consumption: () =>
    request('/api/consumption'),
    // Supplier Management APIs
  suppliers: () =>
    request('/api/suppliers'),
  supplierPerformance: () =>
  request('/api/suppliers/performance'),
  
  createSupplier: (supplier) =>
    request('/api/suppliers', {
      method: 'POST',
      body: supplier,
    }),
  stockMovements: (hospitalId, medicineId) => {
  const params = medicineId
    ? `?medicineId=${encodeURIComponent(medicineId)}`
    : '';

  return request(`/api/stock-movements/${hospitalId}${params}`);
},
  saveConsumption: (record) =>
    request('/api/consumption', {
      method: 'POST',
      body: record,
    }),
    getUsers: () => request('/api/admin/users'),
    // Actual historical consumption data
actualDataSummary: () =>
  request('/api/ml/actual-data-summary'),
createUser: (user) =>
  request('/api/admin/users', {
    method: 'POST',
    body: user
  }),

updateUserStatus: (id, active) =>
  request(`/api/admin/users/${id}/status?active=${active}`, {
    method: 'PATCH'
  }),
    // Python ML Forecast API
  mlForecast: (medicineId, hospitalId, forecastDays = 7) => {
    const params = new URLSearchParams({
      medicineId,
      hospitalId,
      forecastDays: String(forecastDays),
    });

    return request(`/api/ml/forecast?${params.toString()}`);
  },
  mlEvaluation: (medicineId, hospitalId) => {
  const params = new URLSearchParams({
    medicineId,
    hospitalId,
  });

  return request(`/api/ml/evaluation?${params.toString()}`);
},
  // Gemini AI Insights API
  geminiInsights: (hospitalId, medicineId) => {
    const params = new URLSearchParams({
      hospitalId,
      medicineId,
    });

    return request(`/api/ai/insights?${params.toString()}`);
  },
};
