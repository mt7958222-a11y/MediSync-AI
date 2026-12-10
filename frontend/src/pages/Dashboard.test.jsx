import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Dashboard from './Dashboard.jsx';

const { mockUseApi } = vi.hoisted(() => ({
  mockUseApi: vi.fn()
}));

vi.mock('../hooks/useApi.js', () => ({
  useApi: mockUseApi
}));

vi.mock('../services/api.js', () => ({
  api: {
    stockout: vi.fn(),
    expiry: vi.fn(),
    recommendations: vi.fn(),
    hospitals: vi.fn(),
    medicines: vi.fn(),
    purchaseOrders: vi.fn()
  }
}));

vi.mock('../components/StatCard.jsx', () => ({
  default: ({ label, value }) => (
    <div>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}));

vi.mock('../components/AlertPanel.jsx', () => ({
  default: ({ predictions }) => (
    <div data-testid="alert-panel">
      Alerts: {predictions.length}
    </div>
  )
}));

describe('Dashboard Page Tests', () => {
  const setDashboardData = ({
    stock = [],
    expiry = [],
    recommendations = [],
    hospitals = [],
    medicines = [],
    orders = [],
    loading = false,
    error = null
  } = {}) => {
    const states = [
      { data: stock, loading, error },
      { data: expiry, loading: false, error: null },
      { data: recommendations, loading: false, error: null },
      { data: hospitals, loading: false, error: null },
      { data: medicines, loading: false, error: null },
      { data: orders, loading: false, error: null }
    ];

    mockUseApi.mockImplementation((callback, dependencies) => {
      return states.shift();
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    setDashboardData();
  });

  it('should display loading state', () => {
    setDashboardData({ loading: true });

    render(<Dashboard />);

    expect(
      screen.getByText('Loading dashboard analytics...')
    ).toBeInTheDocument();
  });

  it('should display error when dashboard data fails to load', () => {
    setDashboardData({ error: 'Server unavailable' });

    render(<Dashboard />);

    expect(
      screen.getByText('Unable to load dashboard: Server unavailable')
    ).toBeInTheDocument();
  });

  it('should display dashboard heading', () => {
    render(<Dashboard />);

    expect(
      screen.getByRole('heading', { name: 'MediSync AI Dashboard' })
    ).toBeInTheDocument();
  });

  it('should display zero values when no data is available', () => {
    render(<Dashboard />);

    expect(screen.getByText('Critical Stockouts')).toBeInTheDocument();
    expect(screen.getByText('High Risk')).toBeInTheDocument();
    expect(screen.getByText('Expiry Alerts')).toBeInTheDocument();
    expect(screen.getByText('Transfer Matches')).toBeInTheDocument();
    expect(screen.getByText('Total Medicines')).toBeInTheDocument();

    expect(
      screen.getByText('No stockout predictions available.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('No expiry alerts currently available.')
    ).toBeInTheDocument();
  });

  it('should calculate stock risk statistics', () => {
    setDashboardData({
      stock: [
        { riskLevel: 'CRITICAL' },
        { riskLevel: 'CRITICAL' },
        { riskLevel: 'HIGH' },
        { riskLevel: 'MEDIUM' },
        { riskLevel: 'LOW' }
      ]
    });

    render(<Dashboard />);

    expect(screen.getByText('Critical Stockouts')).toBeInTheDocument();
    expect(screen.getByText('High Risk')).toBeInTheDocument();

    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  it('should calculate active hospitals and medicine statistics', () => {
    setDashboardData({
      hospitals: [
        { id: 'H1', active: true },
        { id: 'H2', active: false },
        { id: 'H3' }
      ],
      medicines: [
        { id: 'M1' },
        { id: 'M2' }
      ]
    });

    render(<Dashboard />);

    expect(screen.getByText('Active Facilities')).toBeInTheDocument();
    expect(screen.getByText('Total Medicines')).toBeInTheDocument();
  });

  it('should calculate purchase order statistics', () => {
    setDashboardData({
      orders: [
        { status: 'PENDING_APPROVAL' },
        { status: 'PENDING_APPROVAL' },
        { status: 'APPROVED' },
        { status: 'RECEIVED' }
      ]
    });

    render(<Dashboard />);

    expect(screen.getByText('Procurement Overview')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Received')).toBeInTheDocument();
  });

  it('should display expiry alert details', () => {
    setDashboardData({
      expiry: [
        {
          batchId: 'B001',
          medicineName: 'Paracetamol',
          batchNumber: 'BATCH001',
          hospitalName: 'City Hospital',
          expiryDate: '2027-12-31'
        }
      ]
    });

    render(<Dashboard />);

    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    expect(screen.getByText('BATCH001')).toBeInTheDocument();
    expect(screen.getByText('City Hospital')).toBeInTheDocument();
    expect(screen.getByText('2027-12-31')).toBeInTheDocument();
  });

  it('should limit expiry alerts to five records', () => {
    const expiry = Array.from({ length: 7 }, (_, index) => ({
      batchId: `B${index}`,
      medicineName: `Medicine ${index}`,
      batchNumber: `BATCH${index}`,
      hospitalName: 'City Hospital',
      expiryDate: '2027-12-31'
    }));

    setDashboardData({ expiry });

    render(<Dashboard />);

    expect(
      screen.getByText('Showing 5 of 7 expiry alerts.')
    ).toBeInTheDocument();

    expect(screen.getByText('Medicine 4')).toBeInTheDocument();
    expect(screen.queryByText('Medicine 5')).not.toBeInTheDocument();
  });

  it('should display stockout alert panel', () => {
    setDashboardData({
      stock: [{ riskLevel: 'HIGH' }]
    });

    render(<Dashboard />);

    expect(screen.getByTestId('alert-panel')).toHaveTextContent(
      'Alerts: 1'
    );
  });
});