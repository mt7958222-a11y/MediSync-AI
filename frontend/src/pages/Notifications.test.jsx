import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';

import Notifications from './Notifications.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    stockout: vi.fn(),
    expiry: vi.fn(),
    purchaseOrders: vi.fn(),
  },
}));

const stockoutData = [
  {
    hospitalId: 1,
    medicineId: 10,
    medicineName: 'Paracetamol',
    hospitalName: 'City Hospital',
    riskLevel: 'CRITICAL',
    reason: 'Stock critically low',
  },
  {
    hospitalId: 2,
    medicineId: 20,
    medicineName: 'Amoxicillin',
    hospitalName: 'General Hospital',
    riskLevel: 'LOW',
    reason: 'Low risk',
  },
  {
    hospitalId: 3,
    medicineId: 30,
    medicineName: 'Insulin',
    hospitalName: 'Central Hospital',
    riskLevel: 'HIGH',
    reason: 'Insufficient stock',
  },
];

const expiryData = [
  {
    batchId: 101,
    medicineName: 'Cetirizine',
    hospitalName: 'City Hospital',
    expired: true,
    expiryDate: '2026-12-01',
    reason: 'Batch expired',
  },
  {
    batchId: 102,
    medicineName: 'Vitamin C',
    hospitalName: 'General Hospital',
    expired: false,
    expiryDate: '2026-12-20',
    reason: 'Expiring soon',
  },
];

const purchaseOrderData = [
  {
    id: 201,
    status: 'PENDING_APPROVAL',
    quantity: 100,
    supplierName: 'ABC Pharma',
    hospitalId: 1,
    createdAt: '2026-12-09',
  },
  {
    id: 202,
    status: 'APPROVED',
    quantity: 50,
    supplierName: 'XYZ Pharma',
    hospitalId: 2,
    createdAt: '2026-12-08',
  },
];

describe('Notifications Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    api.stockout.mockResolvedValue(stockoutData);
    api.expiry.mockResolvedValue(expiryData);
    api.purchaseOrders.mockResolvedValue(purchaseOrderData);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('should display the notification center heading', async () => {
    render(<Notifications />);

    expect(
      screen.getByText('Notification Center')
    ).toBeInTheDocument();

    expect(
      await screen.findByText('Stockout Risk: Paracetamol')
    ).toBeInTheDocument();
  });

  it('should load notifications from all APIs', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    expect(api.stockout).toHaveBeenCalled();
    expect(api.expiry).toHaveBeenCalled();
    expect(api.purchaseOrders).toHaveBeenCalled();
  });

  it('should display stockout notifications except LOW risk', async () => {
    render(<Notifications />);

    expect(
      await screen.findByText('Stockout Risk: Paracetamol')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Stockout Risk: Insulin')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Stockout Risk: Amoxicillin')
    ).not.toBeInTheDocument();
  });

  it('should display expiry notifications', async () => {
    render(<Notifications />);

    expect(
      await screen.findByText('Expiry Alert: Cetirizine')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Expiry Alert: Vitamin C')
    ).toBeInTheDocument();

    expect(screen.getByText('EXPIRED')).toBeInTheDocument();
    expect(screen.getByText('WARNING')).toBeInTheDocument();
  });

  it('should display only pending purchase orders', async () => {
    render(<Notifications />);

    expect(
      await screen.findByText('Purchase Order Awaiting Approval')
    ).toBeInTheDocument();

    expect(
      screen.getByText('100 units requested from ABC Pharma.')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('50 units requested from XYZ Pharma.')
    ).not.toBeInTheDocument();
  });

  it('should sort notifications by priority', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    const titles = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);

    expect(titles).toEqual([
      'Expiry Alert: Cetirizine',
      'Stockout Risk: Paracetamol',
      'Stockout Risk: Insulin',
      'Expiry Alert: Vitamin C',
      'Purchase Order Awaiting Approval',
    ]);
  });

  it('should display correct notification summary counts', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    expect(screen.getByText('Total Notifications')).toBeInTheDocument();
    expect(screen.getByText('Unread Notifications')).toBeInTheDocument();
    expect(screen.getByText('Read Notifications')).toBeInTheDocument();

    expect(
      screen.getAllByText('5', { selector: 'p' })
    ).toHaveLength(2);
  });

  it('should display empty state when there are no notifications', async () => {
    api.stockout.mockResolvedValue([]);
    api.expiry.mockResolvedValue([]);
    api.purchaseOrders.mockResolvedValue([]);

    render(<Notifications />);

    expect(
      await screen.findByText('No notifications')
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'There are currently no active alerts or pending approvals.'
      )
    ).toBeInTheDocument();
  });

  it('should display an error when all APIs fail', async () => {
    api.stockout.mockRejectedValue(new Error('Stock API failed'));
    api.expiry.mockRejectedValue(new Error('Expiry API failed'));
    api.purchaseOrders.mockRejectedValue(new Error('Orders API failed'));

    render(<Notifications />);

    expect(
      await screen.findByText(
        'Unable to load notifications. Please check the backend.'
      )
    ).toBeInTheDocument();
  });

  it('should still display notifications when one API fails', async () => {
    api.stockout.mockRejectedValue(new Error('Stock API failed'));

    render(<Notifications />);

    expect(
      await screen.findByText('Expiry Alert: Cetirizine')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Purchase Order Awaiting Approval')
    ).toBeInTheDocument();
  });

  it('should use fallback messages when notification reasons are missing', async () => {
    api.stockout.mockResolvedValue([
      {
        hospitalId: 1,
        medicineId: 10,
        medicineName: 'Paracetamol',
        riskLevel: 'HIGH',
      },
    ]);

    api.expiry.mockResolvedValue([
      {
        batchId: 103,
        medicineName: 'Aspirin',
      },
    ]);

    api.purchaseOrders.mockResolvedValue([]);

    render(<Notifications />);

    expect(
      await screen.findByText(
        'Medicine stockout risk detected.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Medicine batch requires expiry review.'
      )
    ).toBeInTheDocument();
  });

  it('should mark an individual notification as read', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    fireEvent.click(screen.getAllByText('Mark as Read')[0]);

    await waitFor(() => {
      expect(screen.getByText('Read')).toBeInTheDocument();
    });

    expect(screen.getByText('4')).toBeInTheDocument();

    expect(
      localStorage.getItem('medisync.readNotifications')
    ).not.toBeNull();
  });

  it('should dispatch an event when a notification is marked as read', async () => {
    const eventHandler = vi.fn();

    window.addEventListener(
      'medisync-notifications-updated',
      eventHandler
    );

    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    fireEvent.click(screen.getAllByText('Mark as Read')[0]);

    expect(eventHandler).toHaveBeenCalled();

    window.removeEventListener(
      'medisync-notifications-updated',
      eventHandler
    );
  });

  it('should mark all notifications as read', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    fireEvent.click(
      screen.getByRole('button', { name: 'Mark All Read' })
    );

    await waitFor(() => {
      expect(screen.getAllByText('Read')).toHaveLength(5);
    });

    expect(
      localStorage.getItem('medisync.readNotifications')
    ).not.toBeNull();

    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('should restore previously read notifications from localStorage', async () => {
    localStorage.setItem(
      'medisync.readNotifications',
      JSON.stringify(['stockout-1-10'])
    );

    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    expect(screen.getByText('Read')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('should handle invalid localStorage JSON', async () => {
    localStorage.setItem(
      'medisync.readNotifications',
      'invalid-json'
    );

    render(<Notifications />);

    expect(
      await screen.findByText('Stockout Risk: Paracetamol')
    ).toBeInTheDocument();

    expect(
      screen.getAllByText('5', { selector: 'p' })
    ).toHaveLength(2);
  });

  it('should refresh notifications when Refresh is clicked', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    expect(api.stockout).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh' })
    );

    await waitFor(() => {
      expect(api.stockout).toHaveBeenCalledTimes(2);
    });
  });

  it('should show facility and category information', async () => {
    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    expect(
      screen.getAllByText('Facility: City Hospital')
    ).toHaveLength(2);

    expect(
  screen.getAllByText('Category: STOCKOUT')
).toHaveLength(2);

    expect(
      screen.getByText('Date: 2026-12-01')
    ).toBeInTheDocument();
  });

  it('should disable Mark All Read when all notifications are read', async () => {
    localStorage.setItem(
      'medisync.readNotifications',
      JSON.stringify([
        'expiry-101',
        'stockout-1-10',
        'stockout-3-30',
        'expiry-102',
        'order-201',
      ])
    );

    render(<Notifications />);

    await screen.findByText('Stockout Risk: Paracetamol');

    expect(
      screen.getByRole('button', { name: 'Mark All Read' })
    ).toBeDisabled();
  });
});