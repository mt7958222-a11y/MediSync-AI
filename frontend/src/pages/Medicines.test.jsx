import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Medicines from './Medicines.jsx';

const { mockUseApi, mockMedicines } = vi.hoisted(() => ({
  mockUseApi: vi.fn(),
  mockMedicines: vi.fn()
}));

vi.mock('../hooks/useApi.js', () => ({
  useApi: mockUseApi
}));

vi.mock('../services/api.js', () => ({
  api: {
    medicines: mockMedicines
  }
}));

describe('Medicines Page Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should display loading state', () => {
    mockUseApi.mockReturnValue({
      data: null,
      loading: true,
      error: null
    });

    render(<Medicines />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('should display error when medicines fail to load', () => {
    mockUseApi.mockReturnValue({
      data: null,
      loading: false,
      error: 'Unable to load medicines'
    });

    render(<Medicines />);

    expect(
      screen.getByText('Unable to load medicines')
    ).toBeInTheDocument();
  });

  it('should display medicine catalogue and records', () => {
    mockUseApi.mockReturnValue({
      data: [
        {
          id: 'M001',
          name: 'Paracetamol',
          strength: '500mg',
          dosageForm: 'Tablet',
          category: 'Analgesic',
          supplierLeadTimeDays: 5,
          safetyStockDays: 10
        },
        {
          id: 'M002',
          name: 'Amoxicillin',
          strength: '250mg',
          dosageForm: 'Capsule',
          category: 'Antibiotic',
          supplierLeadTimeDays: 7,
          safetyStockDays: 14
        }
      ],
      loading: false,
      error: null
    });

    render(<Medicines />);

    expect(
      screen.getByRole('heading', { name: 'Medicine catalogue' })
    ).toBeInTheDocument();

    expect(screen.getByText('Paracetamol 500mg')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin 250mg')).toBeInTheDocument();
    expect(screen.getByText('Tablet')).toBeInTheDocument();
    expect(screen.getByText('Capsule')).toBeInTheDocument();
    expect(screen.getByText('Analgesic')).toBeInTheDocument();
    expect(screen.getByText('Antibiotic')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('should display table headings when catalogue is empty', () => {
    mockUseApi.mockReturnValue({
      data: [],
      loading: false,
      error: null
    });

    render(<Medicines />);51

    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Form')).toBeInTheDocument();
    expect(screen.getByText('Category')).toBeInTheDocument();
    expect(screen.getByText('Lead time (d)')).toBeInTheDocument();
    expect(screen.getByText('Safety (d)')).toBeInTheDocument();

    expect(screen.queryByText('Paracetamol')).not.toBeInTheDocument();
  });
});