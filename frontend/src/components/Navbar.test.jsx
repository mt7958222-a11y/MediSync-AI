import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import Navbar from './Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  api: {
    stockout: vi.fn(),
    expiry: vi.fn(),
    purchaseOrders: vi.fn(),
  },
}));

describe('Navbar Component Tests', () => {
  const mockLogout = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    useAuth.mockReturnValue({
      user: {
        name: 'Test User',
        role: 'ADMIN',
      },
      logout: mockLogout,
    });

    api.stockout.mockResolvedValue([]);
    api.expiry.mockResolvedValue([]);
    api.purchaseOrders.mockResolvedValue([]);
  });

  it('should render application name and demo label', () => {
    render(<Navbar />);

    expect(screen.getByText(/MediSync AI/)).toBeInTheDocument();
    expect(screen.getByText('simulated demo data')).toBeInTheDocument();
  });

  it('should display logged-in user details', () => {
    render(<Navbar />);

    expect(screen.getByText('Test User')).toBeInTheDocument();
    expect(screen.getByText('(ADMIN)')).toBeInTheDocument();
  });

  it('should call logout when Sign out is clicked', () => {
    render(<Navbar />);

    fireEvent.click(screen.getByRole('button', {
      name: /sign out/i,
    }));

    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('should display unread notification count', async () => {
    api.stockout.mockResolvedValue([
      {
        hospitalId: 1,
        medicineId: 10,
        riskLevel: 'HIGH',
      },
      {
        hospitalId: 2,
        medicineId: 20,
        riskLevel: 'LOW',
      },
    ]);

    api.expiry.mockResolvedValue([
      { batchId: 101 },
      { batchId: 102 },
    ]);

    api.purchaseOrders.mockResolvedValue([
      { id: 1, status: 'PENDING_APPROVAL' },
      { id: 2, status: 'APPROVED' },
    ]);

    render(<Navbar />);

    await waitFor(() => {
      expect(screen.getByText('4')).toBeInTheDocument();
    });
  });

  it('should exclude previously read notifications', async () => {
    localStorage.setItem(
      'medisync.readNotifications',
      JSON.stringify(['expiry-101'])
    );

    api.expiry.mockResolvedValue([
      { batchId: 101 },
      { batchId: 102 },
    ]);

    render(<Navbar />);

    await waitFor(() => {
      expect(screen.getByText('1')).toBeInTheDocument();
    });
  });

  it('should handle failed API requests gracefully', async () => {
    api.stockout.mockRejectedValue(new Error('API Error'));
    api.expiry.mockResolvedValue([
      { batchId: 101 },
    ]);
    api.purchaseOrders.mockRejectedValue(
      new Error('API Error')
    );

    render(<Navbar />);

    await waitFor(() => {
      expect(screen.getByText('1')).toBeInTheDocument();
    });
  });

  it('should update notification count when update event fires', async () => {
    api.expiry.mockResolvedValue([]);

    render(<Navbar />);

    await waitFor(() => {
      expect(api.expiry).toHaveBeenCalled();
    });

    api.expiry.mockResolvedValue([
      { batchId: 101 },
      { batchId: 102 },
    ]);

    fireEvent(
      window,
      new Event('medisync-notifications-updated')
    );

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  it('should display 99+ when unread notifications exceed 99', async () => {
    api.expiry.mockResolvedValue(
      Array.from({ length: 105 }, (_, index) => ({
        batchId: index + 1,
      }))
    );

    render(<Navbar />);

    await waitFor(() => {
      expect(screen.getByText('99+')).toBeInTheDocument();
    });
  });

  it('should handle invalid localStorage notification data', async () => {
    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    localStorage.setItem(
      'medisync.readNotifications',
      'invalid-json'
    );

    render(<Navbar />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith(
        'Notification count error:',
        expect.any(Error)
      );
    });

    consoleSpy.mockRestore();
  });

  it('should not display notification badge when count is zero', async () => {
    render(<Navbar />);

    await waitFor(() => {
      expect(api.stockout).toHaveBeenCalled();
    });

    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});