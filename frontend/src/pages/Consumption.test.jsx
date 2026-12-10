import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Consumption from './Consumption.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    hospitals: vi.fn(),
    medicines: vi.fn(),
    consumption: vi.fn(),
    saveConsumption: vi.fn(),
  },
}));

const hospitals = [
  { id: 1, name: 'Hospital A', active: true },
  { id: 2, name: 'Hospital B', active: false },
];

const medicines = [
  { id: 10, name: 'Paracetamol' },
  { id: 20, name: 'Amoxicillin' },
];

const records = [
  {
    id: 100,
    hospitalId: 1,
    medicineId: 10,
    date: '2026-12-09',
    quantityUsed: 50,
  },
];

describe('Consumption Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    api.hospitals.mockResolvedValue(hospitals);
    api.medicines.mockResolvedValue(medicines);
    api.consumption.mockResolvedValue(records);
    api.saveConsumption.mockResolvedValue({});
  });

  it('should display loading message initially', () => {
    api.hospitals.mockReturnValue(new Promise(() => {}));

    render(<Consumption />);

    expect(screen.getByText('Loading consumption data…')).toBeInTheDocument();
  });

  it('should load hospitals, medicines and consumption records', async () => {
    render(<Consumption />);

    expect(await screen.findByText('Medicine Consumption')).toBeInTheDocument();

    expect(api.hospitals).toHaveBeenCalled();
    expect(api.medicines).toHaveBeenCalled();
    expect(api.consumption).toHaveBeenCalled();
  });

  it('should display only active hospitals', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    const options = screen.getAllByRole('option');

    expect(options.some(option => option.textContent === 'Hospital A')).toBe(true);
    expect(options.some(option => option.textContent === 'Hospital B')).toBe(false);
  });

  it('should display available medicines', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
  });

  it('should display consumption history', async () => {
    render(<Consumption />);

    expect(await screen.findByText('Hospital ID')).toBeInTheDocument();
    expect(screen.getByText('Medicine ID')).toBeInTheDocument();
    expect(screen.getByText('2026-12-09')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
  });

  it('should display empty history message', async () => {
    api.consumption.mockResolvedValue([]);

    render(<Consumption />);

    expect(
      await screen.findByText('No consumption records found.')
    ).toBeInTheDocument();
  });

  it('should display loading error when API request fails', async () => {
    api.hospitals.mockRejectedValue(new Error('Unable to connect'));

    render(<Consumption />);

    expect(await screen.findByText('Unable to connect')).toBeInTheDocument();
  });

  it('should display fallback loading error', async () => {
    api.hospitals.mockRejectedValue({});

    render(<Consumption />);

    expect(
      await screen.findByText('Unable to load consumption data.')
    ).toBeInTheDocument();
  });

  it('should handle null API responses', async () => {
    api.hospitals.mockResolvedValue(null);
    api.medicines.mockResolvedValue(null);
    api.consumption.mockResolvedValue(null);

    render(<Consumption />);

    expect(
      await screen.findByText('No consumption records found.')
    ).toBeInTheDocument();
  });

  it('should update form fields', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    const selects = screen.getAllByRole('combobox');
    const dateInput = document.querySelector('input[name="date"]');
    const quantityInput = screen.getByPlaceholderText('Enter quantity consumed');

    fireEvent.change(selects[0], { target: { value: '1' } });
    fireEvent.change(selects[1], { target: { value: '20' } });
    fireEvent.change(dateInput, { target: { value: '2026-12-08' } });
    fireEvent.change(quantityInput, { target: { value: '25' } });

    expect(selects[0]).toHaveValue('1');
    expect(selects[1]).toHaveValue('20');
    expect(dateInput).toHaveValue('2026-12-08');
    expect(quantityInput).toHaveValue(25);
  });

  it('should save valid consumption details', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    const quantityInput = screen.getByPlaceholderText('Enter quantity consumed');
    fireEvent.change(quantityInput, { target: { value: '25' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save Consumption' }));

    await waitFor(() => {
      expect(api.saveConsumption).toHaveBeenCalledWith({
  hospitalId: 1,
  medicineId: 10,
  date: new Date().toISOString().slice(0, 10),
  quantityUsed: 25,
});
    });

    expect(
      await screen.findByText('Consumption record saved successfully.')
    ).toBeInTheDocument();
  });

  it('should clear quantity after successful save', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    const quantityInput = screen.getByPlaceholderText('Enter quantity consumed');

    fireEvent.change(quantityInput, { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Consumption' }));

    await waitFor(() => {
      expect(quantityInput).toHaveValue(null);
    });
  });

  it('should reject zero quantity', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity consumed'),
      { target: { value: '0' } }
    );

    fireEvent.submit(screen.getByRole('button', { name: 'Save Consumption' }).closest('form'));

    expect(
      await screen.findByText('Please enter valid consumption details.')
    ).toBeInTheDocument();

    expect(api.saveConsumption).not.toHaveBeenCalled();
  });

  it('should reject decimal quantity', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity consumed'),
      { target: { value: '2.5' } }
    );

    fireEvent.submit(screen.getByRole('button', { name: 'Save Consumption' }).closest('form'));

    expect(
      await screen.findByText('Please enter valid consumption details.')
    ).toBeInTheDocument();
  });

  it('should reject future consumption dates', async () => {
    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const futureDate = tomorrow.toISOString().slice(0, 10);

    fireEvent.change(document.querySelector('input[name="date"]'), {
      target: { value: futureDate },
    });

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity consumed'),
      { target: { value: '10' } }
    );

    fireEvent.submit(screen.getByRole('button', { name: 'Save Consumption' }).closest('form'));

    expect(
      await screen.findByText('Consumption date cannot be in the future.')
    ).toBeInTheDocument();

    expect(api.saveConsumption).not.toHaveBeenCalled();
  });

  it('should display save error from API', async () => {
    api.saveConsumption.mockRejectedValue(new Error('Save failed'));

    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity consumed'),
      { target: { value: '15' } }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save Consumption' }));

    expect(await screen.findByText('Save failed')).toBeInTheDocument();
  });

  it('should display fallback save error', async () => {
    api.saveConsumption.mockRejectedValue({});

    render(<Consumption />);

    await screen.findByText('Medicine Consumption');

    fireEvent.change(
      screen.getByPlaceholderText('Enter quantity consumed'),
      { target: { value: '15' } }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save Consumption' }));

    expect(
      await screen.findByText('Failed to save consumption record.')
    ).toBeInTheDocument();
  });
});