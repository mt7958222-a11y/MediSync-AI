import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Inventory from './Inventory.jsx';

const { mockApi, mockUseApi, mockHookStates } = vi.hoisted(() => ({
  mockApi: {
    hospitals: vi.fn(),
    medicines: vi.fn(),
    inventory: vi.fn(),
    saveBatch: vi.fn()
  },
  mockUseApi: vi.fn(),
  mockHookStates: []
}));

vi.mock('../services/api.js', () => ({
  api: mockApi
}));

vi.mock('../hooks/useApi.js', () => ({
  useApi: mockUseApi
}));

vi.mock('../components/InventoryTable.jsx', () => ({
  default: ({ batches }) => (
    <div data-testid="inventory-table">
      Inventory batches: {batches.length}
    </div>
  )
}));

describe('Inventory Page Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockHookStates.length = 0;

    mockHookStates.push(
      {
        data: [{ id: 'H001', name: 'City Hospital' }],
        loading: false,
        error: null
      },
      {
        data: [{ id: 'M001', name: 'Paracetamol' }],
        loading: false,
        error: null
      },
      {
        data: [],
        loading: false,
        error: null,
        reload: vi.fn()
      }
    );

    let callCount = 0;

    mockUseApi.mockImplementation(() => {
      const state = mockHookStates[callCount % 3];
      callCount++;
      return state;
    });
  });

  it('should display loading state', () => {
    mockHookStates[0].loading = true;

    render(<Inventory />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('should display inventory heading', async () => {
    render(<Inventory />);

    expect(
      screen.getByRole('heading', { name: 'Inventory' })
    ).toBeInTheDocument();
  });

  it('should display hospital and medicine options', async () => {
    render(<Inventory />);

    expect(screen.getByText('City Hospital')).toBeInTheDocument();
    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
  });

  it('should display inventory table', () => {
    render(<Inventory />);

    expect(screen.getByTestId('inventory-table')).toBeInTheDocument();
  });

  it('should save a new inventory batch', async () => {
    mockApi.saveBatch.mockResolvedValueOnce({});

    render(<Inventory />);

    fireEvent.change(screen.getByPlaceholderText('Batch no.'), {
      target: { value: 'BATCH001' }
    });

    fireEvent.change(screen.getByRole('spinbutton'), {
      target: { value: '100' }
    });

    fireEvent.change(screen.getByDisplayValue(''), {
      target: { value: '2027-12-31' }
    });

    fireEvent.click(
      screen.getByRole('button', { name: /add \/ update batch/i })
    );

    await waitFor(() => {
      expect(mockApi.saveBatch).toHaveBeenCalledWith(
        expect.objectContaining({
          medicineId: '',
          batchNumber: 'BATCH001',
          quantity: 100,
          hospitalId: 'H001'
        })
      );
    });

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
  });

  it('should display an error when saving fails', async () => {
    mockApi.saveBatch.mockRejectedValueOnce(
      new Error('Unable to save batch')
    );

    render(<Inventory />);

    fireEvent.click(
      screen.getByRole('button', { name: /add \/ update batch/i })
    );

    expect(
      await screen.findByText('Unable to save batch')
    ).toBeInTheDocument();
  });
});