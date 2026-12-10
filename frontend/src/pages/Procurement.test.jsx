import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import Procurement from './Procurement.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

vi.mock('../services/api.js', () => ({
  api: {
    hospitals: vi.fn(),
    medicines: vi.fn(),
    procurement: vi.fn(),
    consumption: vi.fn(),
    purchaseOrders: vi.fn(),
    suppliers: vi.fn(),
    createPurchaseOrder: vi.fn(),
    approvePurchaseOrder: vi.fn(),
    rejectPurchaseOrder: vi.fn(),
    receivePurchaseOrder: vi.fn()
  }
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn()
}));

const mockHospitals = [
  {
    id: 'h1',
    name: 'City Hospital',
    facilityCode: 'CH001',
    active: true
  },
  {
    id: 'h2',
    name: 'General Hospital',
    facilityCode: 'GH001',
    active: true
  },
  {
    id: 'h3',
    name: 'Inactive Hospital',
    facilityCode: 'IH001',
    active: false
  }
];

const mockMedicines = [
  {
    id: 'm1',
    name: 'Paracetamol',
    strength: '500mg'
  },
  {
    id: 'm2',
    name: 'Insulin',
    strength: '100 IU'
  }
];

const mockSuppliers = [
  { id: 's1', name: 'ABC Pharma' },
  { id: 's2', name: 'Health Supplies' }
];

const mockOrders = [
  {
    id: 'o1',
    medicineId: 'm1',
    quantity: 100,
    supplierName: 'ABC Pharma',
    status: 'PENDING_APPROVAL',
    createdBy: 'Admin'
  }
];

const mockRecommendations = [
  {
    hospitalId: 'h1',
    hospitalName: 'City Hospital',
    medicineId: 'm1',
    medicineName: 'Paracetamol',
    targetStock: 500,
    usableStock: 100,
    recommendedQuantity: 400,
    reason: 'Low stock'
  }
];

function setupApiMocks() {
  api.hospitals.mockResolvedValue(mockHospitals);
  api.medicines.mockResolvedValue(mockMedicines);
  api.procurement.mockResolvedValue(mockRecommendations);
  api.consumption.mockResolvedValue([
    { hospitalId: 'h2' }
  ]);
  api.purchaseOrders.mockResolvedValue(mockOrders);
  api.suppliers.mockResolvedValue(mockSuppliers);
}

describe('Procurement Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiMocks();

    useAuth.mockReturnValue({
      user: {
        id: 'u1',
        name: 'Admin',
        role: 'ADMIN',
        hospitalId: 'h1'
      }
    });
  });

  it('should display loading initially', () => {
    api.hospitals.mockReturnValue(new Promise(() => {}));

    render(<Procurement />);

    expect(
      screen.getByText('Loading procurement data...')
    ).toBeInTheDocument();
  });

  it('should display the page heading after loading', async () => {
    render(<Procurement />);

    expect(
      await screen.findByRole('heading', {
        name: 'Procurement Management'
      })
    ).toBeInTheDocument();
  });

  it('should load all procurement data', async () => {
    render(<Procurement />);

    await waitFor(() => {
      expect(api.hospitals).toHaveBeenCalled();
      expect(api.medicines).toHaveBeenCalled();
      expect(api.procurement).toHaveBeenCalled();
      expect(api.consumption).toHaveBeenCalled();
      expect(api.purchaseOrders).toHaveBeenCalled();
      expect(api.suppliers).toHaveBeenCalled();
    });
  });

  it('should display purchase order history', async () => {
    render(<Procurement />);

    expect(
  (await screen.findAllByText('ABC Pharma')).length
).toBeGreaterThan(0);

    expect(screen.getByText('PENDING_APPROVAL')).toBeInTheDocument();
  });

  it('should display procurement recommendations', async () => {
    render(<Procurement />);

    expect(
      await screen.findByText('Paracetamol')
    ).toBeInTheDocument();

    expect(screen.getByText('400')).toBeInTheDocument();
  });

  it('should display active hospitals only', async () => {
    render(<Procurement />);

    expect(
  (await screen.findAllByText('City Hospital')).length
).toBeGreaterThan(0);

    expect(screen.queryByText('Inactive Hospital')).not.toBeInTheDocument();
  });
  it('should create a purchase order successfully', async () => {
  api.createPurchaseOrder.mockResolvedValue({
    id: 'o2',
    status: 'PENDING_APPROVAL'
  });

  render(<Procurement />);

  await screen.findByRole('heading', {
    name: 'Procurement Management'
  });

  fireEvent.change(document.querySelector('select[name="hospitalId"]'), {
  target: { value: 'h1' }
});

  fireEvent.change(document.querySelector('select[name="medicineId"]'), {
  target: { value: 'm1' }
});
 fireEvent.change(document.querySelector('input[name="quantity"]'), {
  target: { value: '200' }
});

  fireEvent.change(document.querySelector('select[name="supplierName"]'), {
  target: { value: 'ABC Pharma' }
});

  fireEvent.change(
    screen.getByPlaceholderText('Invoice or quotation reference'),
    { target: { value: 'INV-001' } }
  );

  fireEvent.change(
    screen.getByPlaceholderText('Purchase reason'),
    { target: { value: 'Low stock' } }
  );

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Create Purchase Order'
    })
  );

  await waitFor(() => {
    expect(api.createPurchaseOrder).toHaveBeenCalledWith({
      hospitalId: 'h1',
      medicineId: 'm1',
      quantity: 200,
      supplierName: 'ABC Pharma',
      supplierReference: 'INV-001',
      reason: 'Low stock'
    });
  });

  expect(
    await screen.findByText('Purchase order created successfully.')
  ).toBeInTheDocument();
});
});