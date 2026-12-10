import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Predictions from './Predictions.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    stockout: vi.fn(),
    expiry: vi.fn(),
  },
}));

vi.mock('../components/RiskBadge.jsx', () => ({
  default: ({ level }) => <span data-testid="risk-badge">{level}</span>,
}));

vi.mock('../components/WhatIfComparisonChart.jsx', () => ({
  default: ({ originalData, simulatedData }) => (
    <div data-testid="comparison-chart">
      <span>Original: {originalData.length}</span>
      <span>Simulated: {simulatedData.length}</span>
    </div>
  ),
}));

const mockPredictions = [
  {
    hospitalId: 1,
    medicineId: 10,
    medicineName: 'Paracetamol',
    hospitalName: 'Hospital A',
    riskLevel: 'HIGH',
    daysOfCover: 5,
    reason: 'Low stock expected.',
  },
];

const mockExpiry = [
  {
    batchId: 101,
    medicineName: 'Amoxicillin',
    batchNumber: 'BATCH-001',
    hospitalName: 'Hospital B',
    expiryDate: '2027-01-15',
    reason: 'Expiry approaching.',
  },
];

describe('Predictions Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    api.stockout.mockResolvedValue(mockPredictions);
    api.expiry.mockResolvedValue(mockExpiry);
  });

  it('should initially display loading message', () => {
    api.stockout.mockReturnValue(new Promise(() => {}));

    render(<Predictions />);

    expect(screen.getByText('Loading predictions...')).toBeInTheDocument();
  });

  it('should load original, simulated and expiry data', async () => {
    render(<Predictions />);

    await waitFor(() => {
      expect(screen.getByText('Predictions & What-If Simulation')).toBeInTheDocument();
    });

    expect(api.stockout).toHaveBeenCalledWith(1);
    expect(api.stockout).toHaveBeenCalledTimes(2);
    expect(api.expiry).toHaveBeenCalledTimes(1);
  });

  it('should display the demand simulation section', async () => {
    render(<Predictions />);

    expect(await screen.findByText('Demand Simulation')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(
      screen.getByText(/100% represents current demand/)
    ).toBeInTheDocument();
  });

  it('should display the demand range input', async () => {
    render(<Predictions />);

    const slider = await screen.findByRole('slider');

    expect(slider).toHaveAttribute('min', '0.5');
    expect(slider).toHaveAttribute('max', '2');
    expect(slider).toHaveAttribute('step', '0.1');
    expect(slider).toHaveValue('1');
  });

  it('should update the multiplier and reload predictions', async () => {
    render(<Predictions />);

    const slider = await screen.findByRole('slider');

    fireEvent.change(slider, { target: { value: '1.5' } });

    await waitFor(() => {
      expect(screen.getByText('150%')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(api.stockout).toHaveBeenCalledWith(1.5);
    });

    expect(api.stockout).toHaveBeenCalledWith(1);
  });

  it('should render the comparison chart with prediction data', async () => {
    render(<Predictions />);

    expect(await screen.findByTestId('comparison-chart')).toBeInTheDocument();

    expect(screen.getByText('Original: 1')).toBeInTheDocument();
    expect(screen.getByText('Simulated: 1')).toBeInTheDocument();
  });

  it('should display simulated stockout prediction details', async () => {
    render(<Predictions />);

    expect(await screen.findByText('Paracetamol')).toBeInTheDocument();
    expect(screen.getByText(/Hospital A/)).toBeInTheDocument();
    expect(screen.getByText('Low stock expected.')).toBeInTheDocument();
    expect(screen.getByText('5 days of cover')).toBeInTheDocument();
    expect(screen.getByTestId('risk-badge')).toHaveTextContent('HIGH');
  });

  it('should display No demand when daysOfCover is null', async () => {
    api.stockout.mockResolvedValue([
      {
        ...mockPredictions[0],
        daysOfCover: null,
      },
    ]);

    render(<Predictions />);

    expect(await screen.findByText('No demand')).toBeInTheDocument();
  });

  it('should display No demand when daysOfCover is undefined', async () => {
    const item = { ...mockPredictions[0] };
    delete item.daysOfCover;

    api.stockout.mockResolvedValue([item]);

    render(<Predictions />);

    expect(await screen.findByText('No demand')).toBeInTheDocument();
  });

  it('should display empty stockout message when no predictions exist', async () => {
    api.stockout.mockResolvedValue([]);

    render(<Predictions />);

    expect(
      await screen.findByText('No stockout predictions available.')
    ).toBeInTheDocument();
  });

  it('should display expiry alert details', async () => {
    render(<Predictions />);

    expect(await screen.findByText('Expiry Alerts')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
    expect(screen.getByText(/Batch BATCH-001/)).toBeInTheDocument();
    expect(screen.getByText(/Hospital B/)).toBeInTheDocument();
    expect(screen.getByText(/Expires 2027-01-15/)).toBeInTheDocument();
    expect(screen.getByText('Expiry approaching.')).toBeInTheDocument();
  });

  it('should display empty expiry message when no expiry risks exist', async () => {
    api.expiry.mockResolvedValue([]);

    render(<Predictions />);

    expect(await screen.findByText('No expiry risks.')).toBeInTheDocument();
  });

  it('should display error when API request fails', async () => {
    api.stockout.mockRejectedValue(new Error('Server unavailable'));

    render(<Predictions />);

    expect(await screen.findByText('Server unavailable')).toBeInTheDocument();
    expect(screen.queryByTestId('comparison-chart')).not.toBeInTheDocument();
  });

  it('should display fallback error when error has no message', async () => {
    api.stockout.mockRejectedValue({});

    render(<Predictions />);

    expect(
      await screen.findByText('Unable to load predictions.')
    ).toBeInTheDocument();
  });

  it('should handle null API response data', async () => {
    api.stockout.mockResolvedValue(null);
    api.expiry.mockResolvedValue(null);

    render(<Predictions />);

    expect(
      await screen.findByText('No stockout predictions available.')
    ).toBeInTheDocument();

    expect(screen.getByText('No expiry risks.')).toBeInTheDocument();
    expect(screen.getByText('Original: 0')).toBeInTheDocument();
    expect(screen.getByText('Simulated: 0')).toBeInTheDocument();
  });

  it('should not update state after component unmounts', async () => {
    let resolveStockout;

    api.stockout.mockImplementation(
      () => new Promise((resolve) => {
        resolveStockout = resolve;
      })
    );

    const { unmount } = render(<Predictions />);

    unmount();

    resolveStockout?.(mockPredictions);
  });
});