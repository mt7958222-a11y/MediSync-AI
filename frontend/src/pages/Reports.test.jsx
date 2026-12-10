import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Reports from './Reports.jsx';
import { api } from '../services/api.js';

vi.mock('../hooks/useApi.js', () => ({
  useApi: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  api: {
    stockout: vi.fn(),
    expiry: vi.fn(),
    purchaseOrders: vi.fn(),
    supplierPerformance: vi.fn(),
  },
}));

import { useApi } from '../hooks/useApi.js';

const stockData = [
  {
    hospitalName: 'City Hospital',
    medicineName: 'Paracetamol',
    riskLevel: 'HIGH',
    daysOfCover: 2,
    reason: 'Low stock',
  },
];

const expiryData = [
  {
    medicineName: 'Amoxicillin',
    batchNumber: 'B101',
    hospitalName: 'City Hospital',
    expiryDate: '2027-01-01',
    reason: 'Near expiry',
  },
];

const orderData = [
  {
    id: 1,
    hospitalId: 10,
    medicineId: 20,
    supplierName: 'ABC Medicals',
    quantity: 100,
    status: 'PENDING',
    createdAt: '2026-12-10',
  },
];

const supplierData = [
  {
    supplierName: 'ABC Medicals',
    totalOrders: 10,
    pendingOrders: 2,
    approvedOrders: 3,
    receivedOrders: 4,
    rejectedOrders: 1,
    cancelledOrders: 0,
    totalQuantityOrdered: 500,
    totalQuantityReceived: 400,
  },
];

function setupReports({
  stock = stockData,
  expiry = expiryData,
  orders = orderData,
  suppliers = supplierData,
} = {}) {
  useApi
    .mockReturnValueOnce({
      data: stock,
      loading: false,
      error: null,
    })
    .mockReturnValueOnce({
      data: expiry,
      loading: false,
      error: null,
    })
    .mockReturnValueOnce({
      data: orders,
      loading: false,
      error: null,
    })
    .mockReturnValueOnce({
      data: suppliers,
      loading: false,
      error: null,
    });

  return render(<Reports />);
}

describe('Reports Page', () => {
  beforeEach(() => {
  vi.clearAllMocks();

  URL.createObjectURL = vi.fn().mockReturnValue('blob:test-url');
  URL.revokeObjectURL = vi.fn();
});

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should call all report APIs', () => {
    setupReports();

    expect(useApi).toHaveBeenCalledTimes(4);
    expect(useApi).toHaveBeenNthCalledWith(1, expect.any(Function));
    expect(useApi).toHaveBeenNthCalledWith(2, expect.any(Function));
    expect(useApi).toHaveBeenNthCalledWith(3, expect.any(Function));
    expect(useApi).toHaveBeenNthCalledWith(4, expect.any(Function));
  });

  it('should display loading initially', () => {
    useApi.mockReturnValue({
      data: [],
      loading: true,
      error: null,
    });

    render(<Reports />);

    expect(screen.getByText('Loading reports...')).toBeInTheDocument();
  });

  it('should display an error when an API fails', () => {
    useApi
      .mockReturnValueOnce({ data: [], loading: false, error: null })
      .mockReturnValueOnce({ data: [], loading: false, error: 'Server error' })
      .mockReturnValueOnce({ data: [], loading: false, error: null })
      .mockReturnValueOnce({ data: [], loading: false, error: null });

    render(<Reports />);

    expect(
      screen.getByText('Unable to load reports: Server error')
    ).toBeInTheDocument();
  });

  it('should display the reports heading and description', () => {
    setupReports();

    expect(screen.getByText('Reports & Analytics')).toBeInTheDocument();
    expect(
      screen.getByText('Generate and export MediSync AI operational reports.')
    ).toBeInTheDocument();
  });

  it('should display all four report cards', () => {
    setupReports();

    expect(screen.getByText('Stockout Report')).toBeInTheDocument();
    expect(screen.getByText('Expiry Report')).toBeInTheDocument();
    expect(screen.getByText('Procurement Report')).toBeInTheDocument();
    expect(screen.getByText('Supplier Report')).toBeInTheDocument();
  });
it('should display report counts', () => {
  setupReports();

  expect(
    screen.getAllByText('1', { selector: 'p.text-3xl' })
  ).toHaveLength(4);
});

  it('should display complete report section', () => {
    setupReports();

    expect(screen.getByText('Complete Report')).toBeInTheDocument();
    expect(
      screen.getByText(/combined printable report containing all four/)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Print / Save Complete PDF' })
    ).toBeInTheDocument();
  });

  it('should export stockout CSV', () => {
    setupReports();

    fireEvent.click(screen.getAllByRole('button', { name: 'Export CSV' })[0]);

    expect(URL.createObjectURL).toHaveBeenCalled();

    const blob = URL.createObjectURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
  });

  it('should export expiry CSV', () => {
    setupReports();

    fireEvent.click(screen.getAllByRole('button', { name: 'Export CSV' })[1]);

    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('should export procurement CSV', () => {
    setupReports();

    fireEvent.click(screen.getAllByRole('button', { name: 'Export CSV' })[2]);

    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('should export supplier CSV', () => {
    setupReports();

    fireEvent.click(screen.getAllByRole('button', { name: 'Export CSV' })[3]);

    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('should revoke the generated CSV URL', () => {
    setupReports();

    fireEvent.click(screen.getAllByRole('button', { name: 'Export CSV' })[0]);

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
  });

  it('should handle empty report data', () => {
    setupReports({
      stock: [],
      expiry: [],
      orders: [],
      suppliers: [],
    });

    expect(screen.getAllByText('0', { selector: 'p.text-3xl' })).toHaveLength(4);
  });

  it('should handle null report data', () => {
    setupReports({
      stock: null,
      expiry: null,
      orders: null,
      suppliers: null,
    });

    expect(screen.getAllByText('0', { selector: 'p.text-3xl' })).toHaveLength(4);
  });

  it('should handle a blocked print popup', () => {
    setupReports();

    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    fireEvent.click(
      screen.getByRole('button', { name: 'Print / Save Complete PDF' })
    );

    expect(openSpy).toHaveBeenCalledWith('', '_blank');
    expect(alertSpy).toHaveBeenCalledWith(
      'Please allow pop-ups to print the report.'
    );
  });

  it('should generate the printable report', async () => {
    const write = vi.fn();
    const close = vi.fn();
    const reportWindow = {
      document: { write, close },
    };

    vi.spyOn(window, 'open').mockReturnValue(reportWindow);

    setupReports();

    fireEvent.click(
      screen.getByRole('button', { name: 'Print / Save Complete PDF' })
    );

    expect(write).toHaveBeenCalled();

    const html = write.mock.calls[0][0];

    expect(html).toContain('MediSync AI');
    expect(html).toContain('City Hospital');
    expect(html).toContain('Paracetamol');
    expect(html).toContain('Amoxicillin');
    expect(html).toContain('ABC Medicals');
    expect(close).toHaveBeenCalled();
  });

  it('should escape HTML in printable report data', () => {
    const write = vi.fn();

    vi.spyOn(window, 'open').mockReturnValue({
      document: {
        write,
        close: vi.fn(),
      },
    });

    setupReports({
      stock: [{
        hospitalName: '<script>alert(1)</script>',
        medicineName: 'Test & Medicine',
        riskLevel: 'HIGH',
        daysOfCover: 2,
      }],
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Print / Save Complete PDF' })
    );

    const html = write.mock.calls[0][0];

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Test &amp; Medicine');
  });
});