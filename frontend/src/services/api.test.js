import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach
} from 'vitest';

import { api, tokenStore } from './api.js';

describe('API Service Tests', () => {

  beforeEach(() => {
    localStorage.clear();

    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const mockSuccess = (data = [], status = 200) => {
    fetch.mockResolvedValueOnce({
      ok: true,
      status,
      json: async () => data
    });
  };

  const mockError = (status = 500, message = 'Server Error') => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status,
      json: async () => ({ message })
    });
  };

  // TOKEN STORE TESTS

  describe('Token Store', () => {

    it('should store JWT token', () => {
      tokenStore.set('test-token');

      expect(tokenStore.get()).toBe('test-token');
    });

    it('should return null when token does not exist', () => {
      expect(tokenStore.get()).toBeNull();
    });

    it('should clear JWT token', () => {
      tokenStore.set('test-token');
      tokenStore.clear();

      expect(tokenStore.get()).toBeNull();
    });

  });

  // AUTHENTICATION TESTS

  describe('Authentication APIs', () => {

    it('should login successfully', async () => {
      mockSuccess({ token: 'jwt-token' });

      const result = await api.login(
        'admin@test.com',
        'password'
      );

      expect(result.token).toBe('jwt-token');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/login'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            email: 'admin@test.com',
            password: 'password'
          })
        })
      );
    });

    it('should clear token after unauthorized login', async () => {
      tokenStore.set('expired-token');

      mockError(401, 'Invalid credentials');

      await expect(
        api.login('admin@test.com', 'wrong')
      ).rejects.toThrow('Invalid credentials');

      expect(tokenStore.get()).toBeNull();
    });

  });

  // HOSPITAL APIs

  describe('Hospital APIs', () => {

    it('should fetch hospitals', async () => {
      mockSuccess([{ id: 'H001', name: 'City Hospital' }]);

      const result = await api.hospitals();

      expect(result).toHaveLength(1);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/hospitals'),
        expect.any(Object)
      );
    });

    it('should create hospital', async () => {
      const hospital = { name: 'New Hospital' };

      mockSuccess(hospital, 201);

      const result = await api.createHospital(hospital);

      expect(result.name).toBe('New Hospital');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/hospitals'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(hospital)
        })
      );
    });

  });

  // MEDICINE APIs

  describe('Medicine APIs', () => {

    it('should fetch medicines', async () => {
      mockSuccess([{ id: 'M001', name: 'Paracetamol' }]);

      const result = await api.medicines();

      expect(result).toHaveLength(1);
    });

  });

  // INVENTORY APIs

  describe('Inventory APIs', () => {

    it('should fetch inventory by hospital ID', async () => {
      mockSuccess([]);

      await api.inventory('H001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/inventory/H001'),
        expect.any(Object)
      );
    });

    it('should save inventory batch', async () => {
      const batch = {
        medicineId: 'M001',
        quantity: 100
      };

      mockSuccess(batch, 201);

      await api.saveBatch(batch);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/inventory/batches'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(batch)
        })
      );
    });

  });

  // PREDICTION APIs

  describe('Prediction APIs', () => {

    it('should fetch stockout predictions with default multiplier', async () => {
      mockSuccess([]);

      await api.stockout();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('demandMultiplier=1'),
        expect.any(Object)
      );
    });

    it('should fetch stockout predictions with custom multiplier', async () => {
      mockSuccess([]);

      await api.stockout(2.5);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('demandMultiplier=2.5'),
        expect.any(Object)
      );
    });

    it('should fetch expiry predictions', async () => {
      mockSuccess([]);

      await api.expiry();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/predictions/expiry'),
        expect.any(Object)
      );
    });

  });

  // REDISTRIBUTION APIs

  describe('Redistribution APIs', () => {

    it('should fetch recommendations', async () => {
      mockSuccess([]);

      await api.recommendations();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/redistribution/recommendations'
        ),
        expect.any(Object)
      );
    });

    it('should fetch proposals', async () => {
      mockSuccess([]);

      await api.proposals();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/redistribution/proposals'
        ),
        expect.any(Object)
      );
    });

    it('should create proposal', async () => {
      const proposal = { medicineId: 'M001' };

      mockSuccess(proposal, 201);

      await api.createProposal(proposal);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/redistribution/proposals'
        ),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(proposal)
        })
      );
    });

    it('should update proposal status', async () => {
      mockSuccess({ success: true });

      await api.decideProposal('P001', 'APPROVED');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/redistribution/proposals/P001'
        ),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({
            status: 'APPROVED'
          })
        })
      );
    });

  });

  // PROCUREMENT APIs

  describe('Procurement APIs', () => {

    it('should fetch procurement recommendations', async () => {
      mockSuccess([]);

      await api.procurement();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/procurement/recommendations'
        ),
        expect.any(Object)
      );
    });

    it('should fetch purchase orders', async () => {
      mockSuccess([]);

      await api.purchaseOrders();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/procurement/orders'
        ),
        expect.any(Object)
      );
    });

    it('should create purchase order', async () => {
      const order = { supplierId: 'S001' };

      mockSuccess(order, 201);

      await api.createPurchaseOrder(order);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/procurement/orders'
        ),
        expect.objectContaining({
          method: 'POST'
        })
      );
    });

    it('should approve purchase order', async () => {
      mockSuccess({ success: true });

      await api.approvePurchaseOrder('PO001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/PO001/approve'),
        expect.objectContaining({
          method: 'PATCH'
        })
      );
    });

    it('should reject purchase order', async () => {
      mockSuccess({ success: true });

      await api.rejectPurchaseOrder('PO001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/PO001/reject'),
        expect.objectContaining({
          method: 'PATCH'
        })
      );
    });

    it('should receive purchase order', async () => {
      const details = { receivedQuantity: 50 };

      mockSuccess({ success: true });

      await api.receivePurchaseOrder('PO001', details);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/PO001/receive'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(details)
        })
      );
    });

  });

  // CONSUMPTION APIs

  describe('Consumption APIs', () => {

    it('should fetch consumption records', async () => {
      mockSuccess([]);

      await api.consumption();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/consumption'),
        expect.any(Object)
      );
    });

    it('should save consumption record', async () => {
      const record = { medicineId: 'M001', quantity: 10 };

      mockSuccess(record, 201);

      await api.saveConsumption(record);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/consumption'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(record)
        })
      );
    });

  });

  // SUPPLIER APIs

  describe('Supplier APIs', () => {

    it('should fetch suppliers', async () => {
      mockSuccess([]);

      await api.suppliers();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/suppliers'),
        expect.any(Object)
      );
    });

    it('should fetch supplier performance', async () => {
      mockSuccess([]);

      await api.supplierPerformance();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/suppliers/performance'),
        expect.any(Object)
      );
    });

    it('should create supplier', async () => {
      const supplier = { name: 'ABC Pharma' };

      mockSuccess(supplier, 201);

      await api.createSupplier(supplier);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/suppliers'),
        expect.objectContaining({
          method: 'POST'
        })
      );
    });

  });

  // STOCK MOVEMENT APIs

  describe('Stock Movement APIs', () => {

    it('should fetch stock movements without medicine filter', async () => {
      mockSuccess([]);

      await api.stockMovements('H001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/stock-movements/H001'),
        expect.any(Object)
      );
    });

    it('should fetch stock movements with medicine filter', async () => {
      mockSuccess([]);

      await api.stockMovements('H001', 'MED 001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('medicineId=MED%20001'),
        expect.any(Object)
      );
    });

  });

  // USER MANAGEMENT APIs

  describe('User Management APIs', () => {

    it('should fetch users', async () => {
      mockSuccess([]);

      await api.getUsers();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/admin/users'),
        expect.any(Object)
      );
    });

    it('should create user', async () => {
      const user = { email: 'user@test.com' };

      mockSuccess(user, 201);

      await api.createUser(user);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/admin/users'),
        expect.objectContaining({
          method: 'POST'
        })
      );
    });

    it('should update user status', async () => {
      mockSuccess({ success: true });

      await api.updateUserStatus('U001', false);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          '/api/admin/users/U001/status?active=false'
        ),
        expect.objectContaining({
          method: 'PATCH'
        })
      );
    });

  });

  // ML APIs

  describe('ML APIs', () => {

    it('should fetch actual data summary', async () => {
      mockSuccess([]);

      await api.actualDataSummary();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/ml/actual-data-summary'),
        expect.any(Object)
      );
    });

    it('should fetch ML forecast', async () => {
      mockSuccess({ forecast: [] });

      await api.mlForecast('M001', 'H001', 14);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/ml/forecast?'),
        expect.any(Object)
      );

      const url = fetch.mock.calls[0][0];

      expect(url).toContain('medicineId=M001');
      expect(url).toContain('hospitalId=H001');
      expect(url).toContain('forecastDays=14');
    });

    it('should fetch ML evaluation', async () => {
      mockSuccess({});

      await api.mlEvaluation('M001', 'H001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/ml/evaluation?'),
        expect.any(Object)
      );
    });

  });

  // GEMINI AI APIs

  describe('Gemini AI APIs', () => {

    it('should fetch AI insights', async () => {
      mockSuccess({ insights: [] });

      await api.geminiInsights('H001', 'M001');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/ai/insights?'),
        expect.any(Object)
      );
    });

  });

  // REQUEST HANDLING TESTS

  describe('Request Handling', () => {

    it('should attach JWT token to requests', async () => {
      tokenStore.set('my-jwt-token');

      mockSuccess([]);

      await api.hospitals();

      expect(fetch.mock.calls[0][1].headers.Authorization)
        .toBe('Bearer my-jwt-token');
    });

    it('should send JSON content type', async () => {
      mockSuccess([]);

      await api.hospitals();

      expect(fetch.mock.calls[0][1].headers['Content-Type'])
        .toBe('application/json');
    });

    it('should return null for 204 response', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        status: 204
      });

      const result = await api.hospitals();

      expect(result).toBeNull();
    });

    it('should throw API error message', async () => {
      mockError(500, 'Internal Server Error');

      await expect(api.hospitals())
        .rejects.toThrow('Internal Server Error');
    });

    it('should use fallback error message', async () => {
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({})
      });

      await expect(api.hospitals())
        .rejects.toThrow('Request failed (503)');
    });

    it('should handle invalid JSON response', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('Invalid JSON');
        }
      });

      const result = await api.hospitals();

      expect(result).toBeNull();
    });

    it('should clear token and redirect on unauthorized protected request', async () => {
      tokenStore.set('expired-token');

      const assign = vi.fn();

      vi.stubGlobal('window', {
        location: { assign }
      });

      mockError(401, 'Unauthorized');

      await expect(api.hospitals())
        .rejects.toThrow('Unauthorized');

      expect(tokenStore.get()).toBeNull();
      expect(assign).toHaveBeenCalledWith('/login');
    });

  });

});