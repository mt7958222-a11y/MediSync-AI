import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from '@testing-library/react';

import SupplierPerformance from './SupplierPerformance.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    supplierPerformance: vi.fn(),
  },
}));

const mockSuppliers = [
  {
    supplierName: 'ABC Medicals',
    totalOrders: 10,
    pendingOrders: 2,
    approvedOrders: 3,
    receivedOrders: 4,
    rejectedOrders: 1,
    totalQuantityOrdered: 1000,
    totalQuantityReceived: 800,
  },
  {
    supplierName: 'XYZ Healthcare',
    totalOrders: 5,
    pendingOrders: 1,
    approvedOrders: 2,
    receivedOrders: 2,
    rejectedOrders: 0,
    totalQuantityOrdered: 500,
    totalQuantityReceived: 400,
  },
];

describe('SupplierPerformance Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.supplierPerformance.mockResolvedValue(mockSuppliers);
  });

  it('should display loading initially', () => {
    api.supplierPerformance.mockReturnValue(new Promise(() => {}));

    render(<SupplierPerformance />);

    expect(
      screen.getByText('Loading supplier analytics...')
    ).toBeInTheDocument();
  });

  it('should display the page title and description', async () => {
    render(<SupplierPerformance />);

    expect(
      await screen.findByText('Supplier Performance Analytics')
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Monitor supplier orders and delivery performance.'
      )
    ).toBeInTheDocument();
  });

  it('should load and display supplier names', async () => {
    render(<SupplierPerformance />);

    expect(
      await screen.findAllByText('ABC Medicals')
    ).toHaveLength(2);

    expect(
      await screen.findAllByText('XYZ Healthcare')
    ).toHaveLength(2);
  });

  it('should display correct summary statistics', async () => {
    render(<SupplierPerformance />);

    await screen.findAllByText('ABC Medicals');

    expect(screen.getByText('Total Suppliers')).toBeInTheDocument();
    expect(screen.getByText('Total Purchase Orders')).toBeInTheDocument();
    expect(screen.getByText('Pending Orders')).toBeInTheDocument();
    expect(screen.getByText('Quantity Received')).toBeInTheDocument();

    expect(screen.getByText('15', { selector: 'h2' })).toBeInTheDocument();
    expect(screen.getByText('3', { selector: 'h2' })).toBeInTheDocument();
    expect(screen.getByText('1200', { selector: 'h2' })).toBeInTheDocument();
  });

  it('should display supplier quantity comparison', async () => {
    render(<SupplierPerformance />);

    expect(
      await screen.findByText('Supplier Quantity Comparison')
    ).toBeInTheDocument();

    expect(
      await screen.findAllByText('ABC Medicals')
    ).toHaveLength(2);

    expect(screen.getByText('1000 units')).toBeInTheDocument();
    expect(screen.getByText('500 units')).toBeInTheDocument();
  });

  it('should display supplier performance details in the table', async () => {
    render(<SupplierPerformance />);

    expect(
      await screen.findByText('Supplier Performance Details')
    ).toBeInTheDocument();

    const abcRow = screen.getByRole('row', {
      name: /ABC Medicals/,
    });

    expect(within(abcRow).getByText('10')).toBeInTheDocument();
    expect(within(abcRow).getByText('2')).toBeInTheDocument();
    expect(within(abcRow).getByText('3')).toBeInTheDocument();
    expect(within(abcRow).getByText('4')).toBeInTheDocument();
    expect(within(abcRow).getByText('1')).toBeInTheDocument();
    expect(within(abcRow).getByText('1000')).toBeInTheDocument();
    expect(within(abcRow).getByText('800')).toBeInTheDocument();

    const xyzRow = screen.getByRole('row', {
      name: /XYZ Healthcare/,
    });

    expect(within(xyzRow).getByText('5')).toBeInTheDocument();
    expect(within(xyzRow).getByText('500')).toBeInTheDocument();
    expect(within(xyzRow).getByText('400')).toBeInTheDocument();
  });

  it('should display all table column headings', async () => {
    render(<SupplierPerformance />);

    await screen.findAllByText('ABC Medicals');

    const headings = [
      'Supplier',
      'Total Orders',
      'Pending',
      'Approved',
      'Received',
      'Rejected',
      'Ordered Qty',
      'Received Qty',
    ];

    headings.forEach((heading) => {
      expect(
        screen.getByRole('columnheader', { name: heading })
      ).toBeInTheDocument();
    });
  });

  it('should display total quantity ordered across all suppliers', async () => {
    render(<SupplierPerformance />);

    expect(
      await screen.findByText(
        'Total quantity ordered across all suppliers: 1500 units'
      )
    ).toBeInTheDocument();
  });

  it('should display empty state when no suppliers are available', async () => {
    api.supplierPerformance.mockResolvedValue([]);

    render(<SupplierPerformance />);

    expect(
      await screen.findByText('No supplier data available.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('No supplier performance records found.')
    ).toBeInTheDocument();

    expect(screen.getAllByText('0', { selector: 'h2' })).toHaveLength(4);

    expect(
      screen.getByText(
        'Total quantity ordered across all suppliers: 0 units'
      )
    ).toBeInTheDocument();
  });

  it('should handle null supplier data', async () => {
    api.supplierPerformance.mockResolvedValue(null);

    render(<SupplierPerformance />);

    expect(
      await screen.findByText('No supplier data available.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('No supplier performance records found.')
    ).toBeInTheDocument();
  });

  it('should display API error message', async () => {
    api.supplierPerformance.mockRejectedValue(
      new Error('Unable to fetch supplier data')
    );

    render(<SupplierPerformance />);

    expect(
      await screen.findByText('Unable to fetch supplier data')
    ).toBeInTheDocument();
  });

  it('should display default error message when error has no message', async () => {
    api.supplierPerformance.mockRejectedValue({
      message: '',
    });

    render(<SupplierPerformance />);

    expect(
      await screen.findByText('Failed to load supplier analytics')
    ).toBeInTheDocument();
  });

  it('should reload supplier data when Refresh is clicked', async () => {
    api.supplierPerformance
      .mockResolvedValueOnce(mockSuppliers)
      .mockResolvedValueOnce([
        {
          supplierName: 'New Supplier',
          totalOrders: 8,
          pendingOrders: 2,
          approvedOrders: 2,
          receivedOrders: 3,
          rejectedOrders: 1,
          totalQuantityOrdered: 700,
          totalQuantityReceived: 600,
        },
      ]);

    render(<SupplierPerformance />);

    expect(
      await screen.findAllByText('ABC Medicals')
    ).toHaveLength(2);

    expect(api.supplierPerformance).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findAllByText('New Supplier')
    ).toHaveLength(2);

    await waitFor(() => {
      expect(api.supplierPerformance).toHaveBeenCalledTimes(2);
    });

    expect(screen.queryAllByText('ABC Medicals')).toHaveLength(0);
  });

  it('should update supplier data after refreshing', async () => {
    const updatedSuppliers = [
      {
        supplierName: 'New Supplier',
        totalOrders: 20,
        pendingOrders: 5,
        approvedOrders: 5,
        receivedOrders: 8,
        rejectedOrders: 2,
        totalQuantityOrdered: 2000,
        totalQuantityReceived: 1500,
      },
    ];

    api.supplierPerformance
      .mockResolvedValueOnce(mockSuppliers)
      .mockResolvedValueOnce(updatedSuppliers);

    render(<SupplierPerformance />);

    expect(
      await screen.findAllByText('ABC Medicals')
    ).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findAllByText('New Supplier')
    ).toHaveLength(2);

    expect(
      screen.queryAllByText('ABC Medicals')
    ).toHaveLength(0);

    expect(
      screen.getByText(
        'Total quantity ordered across all suppliers: 2000 units'
      )
    ).toBeInTheDocument();
  });
});