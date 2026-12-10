import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import StockMovements from './StockMovements.jsx';
const { api } = vi.hoisted(() => ({
  api: {
    hospitals: vi.fn(),
    medicines: vi.fn(),
    stockMovements: vi.fn(),
  },
}));

vi.mock('../services/api.js', () => ({ api }));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { hospitalId: 'h2' },
  }),
}));

vi.mock('../hooks/useApi.js', async () => {
  const React = await import('react');

  return {
    useApi: (fetcher, dependencies = []) => {
      const fetcherRef = React.useRef(fetcher);
      fetcherRef.current = fetcher;

      const [data, setData] = React.useState([]);
      const [loading, setLoading] = React.useState(true);
      const [error, setError] = React.useState('');

      const reload = React.useCallback(async () => {
        setLoading(true);
        setError('');

        try {
          const result = await fetcherRef.current();
          setData(result ?? []);
        } catch (err) {
          setError(err.message || 'Something went wrong');
        } finally {
          setLoading(false);
        }
      }, []);

      React.useEffect(() => {
        reload();
      }, dependencies);

      return { data, loading, error, reload };
    },
  };
});

const hospitals = [
  { id: 'h1', name: 'City Hospital' },
  { id: 'h2', name: 'General Hospital' },
];

const medicines = [
  { id: 'm1', name: 'Paracetamol' },
  { id: 'm2', name: 'Insulin' },
];

const movements = [
  {
    id: '1',
    medicineId: 'm1',
    type: 'RECEIVED',
    quantity: 100,
    batchId: 'BATCH-101',
    performedBy: 'Admin',
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: '2',
    medicineId: 'm2',
    type: 'TRANSFER_IN',
    quantity: 50,
    batchId: 'BATCH-102',
    performedBy: 'Manager',
    createdAt: '2026-12-02T10:00:00Z',
  },
  {
    id: '3',
    medicineId: 'm1',
    type: 'TRANSFER_OUT',
    quantity: -20,
    batchId: 'BATCH-103',
    performedBy: 'Staff',
    createdAt: '2026-12-03T10:00:00Z',
  },
  {
    id: '4',
    medicineId: 'm2',
    type: 'ADJUSTMENT',
    quantity: -5,
    batchId: null,
    performedBy: null,
    createdAt: null,
  },
  {
    id: '5',
    medicineId: 'unknown',
    type: 'OTHER',
    quantity: 0,
    batchId: null,
    performedBy: null,
    createdAt: null,
  },
];

describe('StockMovements Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    api.hospitals.mockResolvedValue(hospitals);
    api.medicines.mockResolvedValue(medicines);
    api.stockMovements.mockResolvedValue(movements);
  });

  it('should display the page heading', async () => {
    render(<StockMovements />);

    expect(
      await screen.findByText('Stock Movement History')
    ).toBeInTheDocument();
  });

  it('should display the page description', async () => {
    render(<StockMovements />);

    expect(
      await screen.findByText(
        'Track all inventory movements and audit records.'
      )
    ).toBeInTheDocument();
  });

  it('should display loading initially', () => {
    api.hospitals.mockReturnValue(new Promise(() => {}));
    api.medicines.mockReturnValue(new Promise(() => {}));

    render(<StockMovements />);

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('should load hospitals and medicines', async () => {
    render(<StockMovements />);

    await waitFor(() => {
      expect(api.hospitals).toHaveBeenCalled();
      expect(api.medicines).toHaveBeenCalled();
    });

    expect(await screen.findByText('Paracetamol')).toBeInTheDocument();
  });

  it('should select the user hospital by default', async () => {
    render(<StockMovements />);

    const hospitalSelect = (await screen.findAllByRole('combobox'))[0];

    await waitFor(() => {
      expect(hospitalSelect.value).toBe('h2');
    });
  });

  it('should display available hospitals', async () => {
    render(<StockMovements />);

    expect(await screen.findByText('City Hospital')).toBeInTheDocument();
    expect(screen.getByText('General Hospital')).toBeInTheDocument();
  });

  it('should display available medicines in the filter', async () => {
    render(<StockMovements />);

    expect(await screen.findByText('All Medicines')).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Paracetamol' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Insulin' })
    ).toBeInTheDocument();
  });

 it('should display the stock movement table headings', async () => {
  render(<StockMovements />);

  // Wait for the selected hospital's movements request.
  await waitFor(() => {
    expect(api.stockMovements).toHaveBeenCalledWith('h2', '');
  });

  // Verify all six table headings.
  const headings = [
    'Date',
    'Medicine',
    'Movement Type',
    'Quantity',
    'Batch ID',
    'Performed By',
  ];

  for (const heading of headings) {
    expect(await screen.findByText(heading, { selector: 'th' }))
      .toBeInTheDocument();
  }
});

  it('should load stock movements for the selected hospital', async () => {
    render(<StockMovements />);

    await waitFor(() => {
      expect(api.stockMovements).toHaveBeenCalledWith('h2', '');
    });

    expect(await screen.findByText('BATCH-101')).toBeInTheDocument();
  });

  it('should display medicine names instead of medicine IDs', async () => {
  render(<StockMovements />);

  await waitFor(() => {
    expect(
      screen.getAllByRole('cell', { name: 'Paracetamol' })
    ).toHaveLength(2);

    expect(
      screen.getAllByRole('cell', { name: 'Insulin' })
    ).toHaveLength(2);
  });
});

  it('should display the medicine ID when its name is unavailable', async () => {
    render(<StockMovements />);

    expect(await screen.findByText('unknown')).toBeInTheDocument();
  });

  it('should display positive quantities with a plus sign', async () => {
    render(<StockMovements />);

    expect(await screen.findByText('+100')).toBeInTheDocument();
    expect(screen.getByText('+50')).toBeInTheDocument();
  });

  it('should display negative quantities correctly', async () => {
    render(<StockMovements />);

    expect(await screen.findByText('-20')).toBeInTheDocument();
    expect(screen.getByText('-5')).toBeInTheDocument();
  });

  it('should display all movement types', async () => {
    render(<StockMovements />);

    expect(await screen.findByText('RECEIVED')).toBeInTheDocument();
    expect(screen.getByText('TRANSFER_IN')).toBeInTheDocument();
    expect(screen.getByText('TRANSFER_OUT')).toBeInTheDocument();
    expect(screen.getByText('ADJUSTMENT')).toBeInTheDocument();
    expect(screen.getByText('OTHER')).toBeInTheDocument();
  });

  it('should display fallback values for missing batch and performer', async () => {
    render(<StockMovements />);

    await screen.findByText('ADJUSTMENT');

    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(4);
  });

it('should display the empty state when there are no movements', async () => {
  api.stockMovements.mockResolvedValue([]);

  render(<StockMovements />);

  await waitFor(() => {
    expect(api.stockMovements).toHaveBeenCalledWith('h2', '');
  });

  expect(
    await screen.findByText('No stock movement records found.')
  ).toBeInTheDocument();
});

  it('should filter movements by medicine', async () => {
    render(<StockMovements />);

    await screen.findByText('BATCH-101');

    fireEvent.change(screen.getAllByRole('combobox')[1], {
      target: { value: 'm1' },
    });

    await waitFor(() => {
      expect(api.stockMovements).toHaveBeenCalledWith('h2', 'm1');
    });
  });

  it('should reload movements when the hospital changes', async () => {
    render(<StockMovements />);

    await screen.findByText('BATCH-101');

    fireEvent.change(screen.getAllByRole('combobox')[0], {
      target: { value: 'h1' },
    });

    await waitFor(() => {
      expect(api.stockMovements).toHaveBeenCalledWith('h1', '');
    });
  });

  it('should refresh movements when Refresh is clicked', async () => {
    render(<StockMovements />);

    await screen.findByText('BATCH-101');

    const initialCalls = api.stockMovements.mock.calls.length;

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => {
      expect(api.stockMovements).toHaveBeenCalledTimes(initialCalls + 1);
    });
  });

  it('should display an error when loading movements fails', async () => {
    api.stockMovements.mockRejectedValue(
      new Error('Unable to load stock movements')
    );

    render(<StockMovements />);

    expect(
      await screen.findByText('Unable to load stock movements')
    ).toBeInTheDocument();
  });
});