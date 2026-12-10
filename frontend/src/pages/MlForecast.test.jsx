import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import MlForecast from './MlForecast';

const { mockApi } = vi.hoisted(() => ({
  mockApi: {
    medicines: vi.fn(),
    hospitals: vi.fn(),
    actualDataSummary: vi.fn(),
    mlForecast: vi.fn(),
    mlEvaluation: vi.fn(),
    geminiInsights: vi.fn(),
  },
}));

vi.mock('../services/api.js', () => ({
  api: mockApi,
}));

vi.mock('react-chartjs-2', () => ({
  Bar: () => <div data-testid="bar-chart">Chart</div>,
}));

vi.mock('react-markdown', () => ({
  default: ({ children }) => <div>{children}</div>,
}));

describe('MlForecast Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockApi.medicines.mockResolvedValue([
      { id: 'm1', name: 'Paracetamol', strength: '500mg' },
      { id: 'm2', name: 'Insulin', strength: '10ml' },
    ]);

    mockApi.hospitals.mockResolvedValue([
      { id: 'h1', name: 'City Hospital', active: true },
      { id: 'h2', name: 'General Hospital', active: true },
      { id: 'h3', name: 'Closed Hospital', active: false },
    ]);

    mockApi.actualDataSummary.mockResolvedValue({
      records: [
        {
          hospitalId: 'h1',
          medicineId: 'm1',
          date: '2026-12-01',
          quantityUsed: 100,
          sourceRecords: 5,
        },
      ],
    });
  });

  it('should display loading initially', () => {
    mockApi.medicines.mockReturnValue(new Promise(() => {}));
    mockApi.hospitals.mockReturnValue(new Promise(() => {}));
    mockApi.actualDataSummary.mockReturnValue(new Promise(() => {}));

    render(<MlForecast />);

    expect(
      screen.getByText('Loading forecast dashboard...')
    ).toBeInTheDocument();
  });

  it('should display the page heading after loading', async () => {
    render(<MlForecast />);

    expect(
      await screen.findByText('AI Medicine Demand Forecast')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Forecast Configuration')
    ).toBeInTheDocument();
  });

  it('should load medicines, hospitals and historical records', async () => {
    render(<MlForecast />);

    await screen.findByText('AI Medicine Demand Forecast');

    expect(mockApi.medicines).toHaveBeenCalledTimes(1);
    expect(mockApi.hospitals).toHaveBeenCalledTimes(1);
    expect(mockApi.actualDataSummary).toHaveBeenCalledTimes(1);

    expect(screen.getAllByText('City Hospital').length).toBeGreaterThan(0);
    expect(screen.getByText('Paracetamol 500mg')).toBeInTheDocument();

    expect(screen.getByText('Historical Medicine Consumption')).toBeInTheDocument();
    expect(screen.getByText('2026-12-01')).toBeInTheDocument();
    expect(screen.getAllByText('100')).toHaveLength(2);
  });

  it('should handle empty API responses', async () => {
    mockApi.medicines.mockResolvedValue([]);
    mockApi.hospitals.mockResolvedValue([]);
    mockApi.actualDataSummary.mockResolvedValue({
      records: [],
    });

    render(<MlForecast />);

    await screen.findByText('AI Medicine Demand Forecast');

    expect(
      screen.getByText('No actual historical consumption records available.')
    ).toBeInTheDocument();
  });
    it('should generate and display a successful forecast', async () => {
    mockApi.mlForecast.mockResolvedValue({
      status: 'SUCCESS',
      availableDailyRecords: 15,
      requiredDailyRecords: 10,
    });

    render(<MlForecast />);

    await screen.findByText('AI Medicine Demand Forecast');

    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[0], { target: { value: 'h1' } });
    fireEvent.change(selects[1], { target: { value: 'm1' } });
    fireEvent.change(selects[2], { target: { value: '14' } });

    fireEvent.click(screen.getByRole('button', {
      name: 'Generate Forecast',
    }));

    await waitFor(() => {
      expect(mockApi.mlForecast).toHaveBeenCalledWith('m1', 'h1', 14);
    });

    expect(await screen.findByText('Historical Data Availability')).toBeInTheDocument();
    expect(screen.getByText('Data readiness').parentElement)
  .toHaveTextContent('100%');
  });

  it('should display an error when forecast generation fails', async () => {
    mockApi.mlForecast.mockRejectedValue(
      new Error('Forecast service unavailable')
    );

    render(<MlForecast />);

    await screen.findByText('AI Medicine Demand Forecast');

    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[0], { target: { value: 'h1' } });
    fireEvent.change(selects[1], { target: { value: 'm1' } });

    fireEvent.click(screen.getByRole('button', {
      name: 'Generate Forecast',
    }));

    expect(
      await screen.findByText('Forecast service unavailable')
    ).toBeInTheDocument();
  });
    it('should evaluate the ML model successfully', async () => {
    mockApi.mlEvaluation.mockResolvedValue({
      status: 'SUCCESS',
      mae: 2.345,
      rmse: 3.456,
      testRecordCount: 2,
      comparison: [
        {
          date: '2026-12-01',
          actual: 100,
          predicted: 98,
        },
        {
          date: '2026-12-02',
          actual: 120,
          predicted: 118,
        },
      ],
    });

    render(<MlForecast />);

    await screen.findByText('AI Medicine Demand Forecast');

    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[0], { target: { value: 'h1' } });
    fireEvent.change(selects[1], { target: { value: 'm1' } });

    fireEvent.click(
      screen.getByRole('button', { name: 'Evaluate ML Model' })
    );

    expect(await screen.findByText('ML Model Evaluation')).toBeInTheDocument();

    expect(mockApi.mlEvaluation).toHaveBeenCalledWith('m1', 'h1');

    expect(screen.getByText('Evaluation Successful')).toBeInTheDocument();
    expect(screen.getByText('2.35')).toBeInTheDocument();
    expect(screen.getByText('3.46')).toBeInTheDocument();
    expect(screen.getByText('Actual vs Predicted Consumption')).toBeInTheDocument();
    expect(screen.getAllByTestId('bar-chart')).toHaveLength(2);
  });

  it('should display insufficient data when model evaluation cannot proceed', async () => {
    mockApi.mlEvaluation.mockResolvedValue({
      status: 'INSUFFICIENT_DATA',
      message: 'More historical records are required.',
      availableDailyRecords: 5,
      requiredDailyRecords: 15,
    });

    render(<MlForecast />);

    await screen.findByText('AI Medicine Demand Forecast');

    const selects = screen.getAllByRole('combobox');

    fireEvent.change(selects[0], { target: { value: 'h1' } });
    fireEvent.change(selects[1], { target: { value: 'm1' } });

    fireEvent.click(
      screen.getByRole('button', { name: 'Evaluate ML Model' })
    );

    expect(
      await screen.findByText('Insufficient Actual Data for Evaluation')
    ).toBeInTheDocument();

    expect(screen.getByText('More historical records are required.')).toBeInTheDocument();
    expect(screen.getAllByText('5').length).toBeGreaterThan(0);
    expect(screen.getAllByText('15').length).toBeGreaterThan(0);
  });
});