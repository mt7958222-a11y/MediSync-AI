import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Redistribution from './Redistribution.jsx';
import { useApi } from '../hooks/useApi.js';
import { api } from '../services/api.js';

vi.mock('../hooks/useApi.js', () => ({
  useApi: vi.fn(),
}));

vi.mock('../services/api.js', () => ({
  api: {
    recommendations: vi.fn(),
    proposals: vi.fn(),
    hospitals: vi.fn(),
    medicines: vi.fn(),
    inventory: vi.fn(),
    createProposal: vi.fn(),
  },
}));

vi.mock('../components/ProposalReview.jsx', () => ({
  default: ({ proposal, label, onDecided }) => (
    <div data-testid="proposal-review">
      <span>{proposal.id}</span>
      <span>{label.medicine}</span>
      <span>{label.source}</span>
      <span>{label.destination}</span>
      <button onClick={onDecided}>Decide</button>
    </div>
  ),
}));

const recommendation = {
  sourceHospitalId: 'hospital1',
  destinationHospitalId: 'hospital2',
  medicineId: 'medicine1',
  batchId: 'batch1',
  quantity: 10,
  reason: 'Surplus stock available',
  medicineName: 'Paracetamol',
  batchNumber: 'B001',
  sourceHospitalName: 'City Hospital',
  destinationHospitalName: 'General Hospital',
};

const hospitals = [
  { id: 'hospital1', name: 'City Hospital' },
  { id: 'hospital2', name: 'General Hospital' },
  { id: 'hospital3', name: 'Central Hospital' },
];

const medicines = [
  { id: 'medicine1', name: 'Paracetamol' },
  { id: 'medicine2', name: 'Amoxicillin' },
];

const proposals = [
  {
    id: 'proposal1',
    medicineId: 'medicine1',
    sourceHospitalId: 'hospital1',
    destinationHospitalId: 'hospital2',
  },
];

const inventory = [
  {
    id: 'batch1',
    medicineId: 'medicine1',
    batchNumber: 'B001',
    quantity: 100,
    status: 'AVAILABLE',
  },
  {
    id: 'batch2',
    medicineId: 'medicine1',
    batchNumber: 'B002',
    quantity: 50,
    status: 'AVAILABLE',
  },
  {
    id: 'batch3',
    medicineId: 'medicine1',
    batchNumber: 'B003',
    quantity: 0,
    status: 'AVAILABLE',
  },
  {
    id: 'batch4',
    medicineId: 'medicine1',
    batchNumber: 'B004',
    quantity: 20,
    status: 'EXPIRED',
  },
  {
    id: 'batch5',
    medicineId: 'medicine2',
    batchNumber: 'B005',
    quantity: 30,
    status: 'AVAILABLE',
  },
];

function setup({
  recs = [recommendation],
  proposalData = proposals,
  hospitalData = hospitals,
  medicineData = medicines,
  recsError = null,
  inventoryData = inventory,
} = {}) {
  const hookResults = [
    {
      data: recs,
      loading: false,
      error: recsError,
      reload: vi.fn(),
    },
    {
      data: proposalData,
      loading: false,
      error: null,
      reload: vi.fn(),
    },
    {
      data: hospitalData,
      loading: false,
      error: null,
      reload: vi.fn(),
    },
    {
      data: medicineData,
      loading: false,
      error: null,
      reload: vi.fn(),
    },
  ];

  let callIndex = 0;

  useApi.mockImplementation(() => {
    const result = hookResults[callIndex % 4];
    callIndex++;
    return result;
  });

  api.inventory.mockResolvedValue(inventoryData);

  return render(<Redistribution />);
}

function getSelects() {
  return screen.getAllByRole('combobox');
}

function openForm() {
  fireEvent.click(
    screen.getByRole('button', { name: '+ Create New Proposal' })
  );
}

function getProposalForm() {
  return screen
    .getByRole('button', { name: 'Submit Proposal' })
    .closest('form');
}

async function fillValidForm() {
  // Source hospital
  fireEvent.change(getSelects()[0], {
    target: { value: 'hospital1' },
  });

  await waitFor(() => {
    expect(api.inventory).toHaveBeenCalledWith('hospital1');
  });

  // Destination hospital
  fireEvent.change(getSelects()[1], {
    target: { value: 'hospital2' },
  });

  // Medicine
  fireEvent.change(getSelects()[2], {
    target: { value: 'medicine1' },
  });

  // Wait for matching batches
  await waitFor(() => {
    expect(
      screen.getByRole('option', {
        name: 'B001 — 100 available',
      })
    ).toBeInTheDocument();
  });

  // Select batch
  fireEvent.change(getSelects()[3], {
    target: { value: 'batch1' },
  });

  // Quantity
  fireEvent.change(
    screen.getByPlaceholderText('Enter quantity'),
    {
      target: { value: '20' },
    }
  );

  // Reason
  fireEvent.change(
    screen.getByPlaceholderText('Enter reason for redistribution...'),
    {
      target: { value: 'Surplus stock available' },
    }
  );
}

describe('Redistribution Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.createProposal.mockResolvedValue({});
  });

  it('should display the page heading', () => {
    setup();

    expect(screen.getByText('Smart Redistribution')).toBeInTheDocument();
  });

  it('should display the page description', () => {
    setup();

    expect(
      screen.getByText(/Transfer proposals require authorization/)
    ).toBeInTheDocument();
  });

  it('should display the create proposal button', () => {
    setup();

    expect(
      screen.getByRole('button', { name: '+ Create New Proposal' })
    ).toBeInTheDocument();
  });

  it('should display AI recommendations', () => {
    setup();

    expect(screen.getByText('AI Recommended Transfers')).toBeInTheDocument();
    expect(screen.getAllByText(/Paracetamol/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/City Hospital/).length).toBeGreaterThan(0);
  });

  it('should display the no recommendations message', () => {
    setup({ recs: [] });

    expect(screen.getByText('No transfer matches.')).toBeInTheDocument();
  });

  it('should display recommendation API errors', () => {
    setup({ recsError: 'Recommendation service unavailable' });

    expect(
      screen.getByText('Recommendation service unavailable')
    ).toBeInTheDocument();
  });

  it('should display existing proposals', () => {
    setup();

    expect(screen.getByTestId('proposal-review')).toBeInTheDocument();
    expect(screen.getByText('proposal1')).toBeInTheDocument();
  });

  it('should display the no proposals message', () => {
    setup({ proposalData: [] });

    expect(
      screen.getByText('No proposals created yet.')
    ).toBeInTheDocument();
  });

  it('should open the manual proposal form', () => {
    setup();

    openForm();

    expect(
      screen.getByText('Create New Redistribution Proposal')
    ).toBeInTheDocument();
  });

  it('should close the form when the create button is clicked again', () => {
    setup();

    openForm();

    fireEvent.click(
      screen.getByRole('button', { name: '+ Create New Proposal' })
    );

    expect(
      screen.queryByText('Create New Redistribution Proposal')
    ).not.toBeInTheDocument();
  });

  it('should display hospital and medicine options', () => {
    setup();

    openForm();

    expect(getSelects()[0].querySelector('option[value="hospital1"]')).toHaveTextContent('City Hospital');
    expect(getSelects()[1].querySelector('option[value="hospital2"]')).toHaveTextContent('General Hospital');
    expect(getSelects()[2].querySelector('option[value="medicine1"]')).toHaveTextContent('Paracetamol');
  });

  it('should load inventory when source hospital is selected', async () => {
    setup();

    openForm();

    fireEvent.change(getSelects()[0], {
      target: { value: 'hospital1' },
    });

    await waitFor(() => {
      expect(api.inventory).toHaveBeenCalledWith('hospital1');
    });
  });

  it('should display only available batches with positive quantities', async () => {
    setup();

    openForm();

    fireEvent.change(getSelects()[0], {
      target: { value: 'hospital1' },
    });

    await waitFor(() => {
      expect(api.inventory).toHaveBeenCalledWith('hospital1');
    });

    fireEvent.change(getSelects()[2], {
      target: { value: 'medicine1' },
    });

    await waitFor(() => {
      expect(
        screen.getByRole('option', {
          name: 'B001 — 100 available',
        })
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('option', {
        name: 'B002 — 50 available',
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('option', {
        name: 'B003 — 0 available',
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('option', {
        name: 'B004 — 20 available',
      })
    ).not.toBeInTheDocument();
  });

  it('should display available batch quantity', async () => {
    setup();

    openForm();
    await fillValidForm();

    expect(
      screen.getByPlaceholderText('Select a batch first')
    ).toHaveValue('100');
  });

  it('should reset batch and quantity when medicine changes', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.change(getSelects()[2], {
      target: { value: 'medicine2' },
    });

    expect(getSelects()[3]).toHaveValue('');

    expect(
      screen.getByPlaceholderText('Enter quantity')
    ).toHaveValue(null);
  });

  // UPDATED VALIDATION TEST 1
  it('should reject identical source and destination hospitals', async () => {
    setup();

    openForm();
    await fillValidForm();

    // Change source to match the selected destination
    fireEvent.change(getSelects()[0], {
      target: { value: 'hospital2' },
    });

    await waitFor(() => {
      expect(api.inventory).toHaveBeenCalledWith('hospital2');
    });

    // Submit directly to bypass native browser validation
    fireEvent.submit(getProposalForm());

    expect(
      await screen.findByText(
        'Source and destination hospitals must be different.'
      )
    ).toBeInTheDocument();

    expect(api.createProposal).not.toHaveBeenCalled();
  });

  // UPDATED VALIDATION TEST 2
  it('should reject an invalid batch', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.change(getSelects()[3], {
      target: { value: '' },
    });

    fireEvent.submit(getProposalForm());

    expect(
      await screen.findByText('Please select a valid medicine batch.')
    ).toBeInTheDocument();

    expect(api.createProposal).not.toHaveBeenCalled();
  });

  // UPDATED VALIDATION TEST 3
  it('should reject a non-positive or decimal quantity', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity'),
      {
        target: { value: '2.5' },
      }
    );

    fireEvent.submit(getProposalForm());

    expect(
      await screen.findByText(
        'Transfer quantity must be a positive whole number.'
      )
    ).toBeInTheDocument();

    expect(api.createProposal).not.toHaveBeenCalled();
  });

  // UPDATED VALIDATION TEST 4
  it('should reject a quantity greater than available stock', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity'),
      {
        target: { value: '150' },
      }
    );

    fireEvent.submit(getProposalForm());

    expect(
      await screen.findByText(
        'Transfer quantity exceeds available batch stock.'
      )
    ).toBeInTheDocument();

    expect(api.createProposal).not.toHaveBeenCalled();
  });

  it('should create a manual proposal successfully', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.click(
      screen.getByRole('button', { name: 'Submit Proposal' })
    );

    await waitFor(() => {
      expect(api.createProposal).toHaveBeenCalledWith({
        sourceHospitalId: 'hospital1',
        destinationHospitalId: 'hospital2',
        medicineId: 'medicine1',
        batchId: 'batch1',
        quantity: 20,
        reason: 'Surplus stock available',
      });
    });

    expect(
      await screen.findByText(
        'New redistribution proposal created successfully!'
      )
    ).toBeInTheDocument();
  });

  it('should trim the reason before creating a proposal', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.change(
      screen.getByPlaceholderText('Enter reason for redistribution...'),
      {
        target: { value: '  Emergency requirement  ' },
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Submit Proposal' })
    );

    await waitFor(() => {
      expect(api.createProposal).toHaveBeenCalledWith(
        expect.objectContaining({
          reason: 'Emergency requirement',
        })
      );
    });
  });

  it('should display an error when manual proposal creation fails', async () => {
    setup();

    api.createProposal.mockRejectedValueOnce(
      new Error('Creation failed')
    );

    openForm();
    await fillValidForm();

    fireEvent.click(
      screen.getByRole('button', { name: 'Submit Proposal' })
    );

    expect(
      await screen.findByText('Creation failed')
    ).toBeInTheDocument();
  });

  it('should cancel and reset the manual form', async () => {
    setup();

    openForm();
    await fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(
      screen.queryByText('Create New Redistribution Proposal')
    ).not.toBeInTheDocument();
  });

  it('should convert an AI recommendation into a proposal', async () => {
    setup();

    fireEvent.click(
      screen.getByRole('button', { name: 'Create Proposal' })
    );

    await waitFor(() => {
      expect(api.createProposal).toHaveBeenCalledWith({
        sourceHospitalId: 'hospital1',
        destinationHospitalId: 'hospital2',
        medicineId: 'medicine1',
        batchId: 'batch1',
        quantity: 10,
        reason: 'Surplus stock available',
      });
    });

    expect(
      await screen.findByText(
        'Recommendation converted into a proposal successfully!'
      )
    ).toBeInTheDocument();
  });

  it('should display an error when AI proposal creation fails', async () => {
    setup();

    api.createProposal.mockRejectedValueOnce(
      new Error('AI proposal failed')
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Create Proposal' })
    );

    expect(
      await screen.findByText('AI proposal failed')
    ).toBeInTheDocument();
  });

  it('should reload data when an existing proposal is decided', () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: 'Decide' }));

    expect(screen.getByTestId('proposal-review')).toBeInTheDocument();
  });

  it('should use fallback hospital and medicine names when unavailable', () => {
    setup({
      hospitalData: [],
      medicineData: [],
      proposalData: [
        {
          id: 'proposal2',
          medicineId: 'medicine123456',
          sourceHospitalId: 'hospital123456',
          destinationHospitalId: 'destination123456',
        },
      ],
    });

    expect(screen.getAllByText('123456')).toHaveLength(2);
  });
});