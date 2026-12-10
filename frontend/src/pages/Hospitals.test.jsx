import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Hospitals from './Hospitals.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    hospitals: vi.fn(),
    createHospital: vi.fn(),
  },
}));

vi.mock('../components/FacilityMap.jsx', () => ({
  default: ({ hospitals }) => (
    <div data-testid="facility-map">
      Map showing {hospitals.length} hospitals
    </div>
  ),
}));

const hospitalData = [
  {
    id: 1,
    name: 'City Hospital',
    facilityCode: 'HOSP-001',
    address: 'Lucknow',
    latitude: 26.8467,
    longitude: 80.9462,
    active: true,
  },
  {
    id: 2,
    name: 'General Hospital',
    facilityCode: 'HOSP-002',
    address: 'Kanpur',
    latitude: 26.4499,
    longitude: 80.3319,
    active: false,
  },
];

describe('Hospitals Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.hospitals.mockResolvedValue(hospitalData);
    api.createHospital.mockResolvedValue({});
  });

  it('should display loading initially', () => {
    api.hospitals.mockReturnValue(new Promise(() => {}));

    render(<Hospitals />);

    expect(screen.getByText('Loading facilities...')).toBeInTheDocument();
  });

  it('should load and display hospitals', async () => {
    render(<Hospitals />);

    expect(await screen.findByText('City Hospital')).toBeInTheDocument();
    expect(screen.getByText('General Hospital')).toBeInTheDocument();
    expect(api.hospitals).toHaveBeenCalled();
  });

  it('should display hospital details', async () => {
    render(<Hospitals />);

    expect(await screen.findByText('HOSP-001')).toBeInTheDocument();
    expect(screen.getByText('Lucknow')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('should display the facility map', async () => {
    render(<Hospitals />);

    expect(await screen.findByTestId('facility-map')).toHaveTextContent(
      'Map showing 2 hospitals'
    );
  });

  it('should display empty state when no hospitals exist', async () => {
    api.hospitals.mockResolvedValue([]);

    render(<Hospitals />);

    expect(await screen.findByText('No hospitals found.')).toBeInTheDocument();
    expect(screen.getByTestId('facility-map')).toHaveTextContent(
      'Map showing 0 hospitals'
    );
  });

  it('should display API error when loading fails', async () => {
    api.hospitals.mockRejectedValue(new Error('Network error'));

    render(<Hospitals />);

    expect(await screen.findByText('Network error')).toBeInTheDocument();
  });

  it('should display fallback error when loading fails without a message', async () => {
    api.hospitals.mockRejectedValue({});

    render(<Hospitals />);

    expect(
      await screen.findByText('Unable to load facilities')
    ).toBeInTheDocument();
  });

  it('should open the registration form', async () => {
    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    expect(screen.getByText('Register New Hospital')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter hospital name')).toBeInTheDocument();
  });

  it('should close the registration form using Cancel', async () => {
    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByText('Register New Hospital')).not.toBeInTheDocument();
  });

  it('should update form fields', async () => {
    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.change(screen.getByPlaceholderText('Enter hospital name'), {
      target: { value: 'New Hospital' },
    });

    expect(screen.getByPlaceholderText('Enter hospital name')).toHaveValue(
      'New Hospital'
    );
  });

  it('should reject missing required fields', async () => {
    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.submit(
      screen.getByRole('button', { name: 'Save Hospital' }).closest('form')
    );

    expect(
      await screen.findByText('Please fill in all required fields.')
    ).toBeInTheDocument();

    expect(api.createHospital).not.toHaveBeenCalled();
  });

  it('should reject invalid latitude', async () => {
    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.change(screen.getByPlaceholderText('Enter hospital name'), {
      target: { value: 'New Hospital' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. HOSP-001'), {
      target: { value: 'HOSP-003' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Enter complete hospital address'),
      { target: { value: 'Delhi' } }
    );
    fireEvent.change(screen.getByPlaceholderText('e.g. 26.8467'), {
      target: { value: '91' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 80.9462'), {
      target: { value: '80' },
    });

    fireEvent.submit(
      screen.getByRole('button', { name: 'Save Hospital' }).closest('form')
    );

    expect(
      await screen.findByText(
        'Enter valid latitude (-90 to 90) and longitude (-180 to 180).'
      )
    ).toBeInTheDocument();

    expect(api.createHospital).not.toHaveBeenCalled();
  });

  it('should reject invalid longitude', async () => {
    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.change(screen.getByPlaceholderText('Enter hospital name'), {
      target: { value: 'New Hospital' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. HOSP-001'), {
      target: { value: 'HOSP-003' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Enter complete hospital address'),
      { target: { value: 'Delhi' } }
    );
    fireEvent.change(screen.getByPlaceholderText('e.g. 26.8467'), {
      target: { value: '26' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 80.9462'), {
      target: { value: '181' },
    });

    fireEvent.submit(
      screen.getByRole('button', { name: 'Save Hospital' }).closest('form')
    );

    expect(
      await screen.findByText(
        'Enter valid latitude (-90 to 90) and longitude (-180 to 180).'
      )
    ).toBeInTheDocument();
  });

  it('should successfully create a hospital', async () => {
    api.hospitals
      .mockResolvedValueOnce(hospitalData)
      .mockResolvedValueOnce([
        ...hospitalData,
        {
          id: 3,
          name: 'New Hospital',
          facilityCode: 'HOSP-003',
          address: 'Delhi',
          active: true,
        },
      ]);

    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.change(screen.getByPlaceholderText('Enter hospital name'), {
      target: { value: ' New Hospital ' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. HOSP-001'), {
      target: { value: ' HOSP-003 ' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Enter complete hospital address'),
      { target: { value: ' Delhi ' } }
    );
    fireEvent.change(screen.getByPlaceholderText('e.g. 26.8467'), {
      target: { value: '28.6139' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 80.9462'), {
      target: { value: '77.2090' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Hospital' }));

    expect(
      await screen.findByText('Hospital added successfully!')
    ).toBeInTheDocument();

    expect(api.createHospital).toHaveBeenCalledWith({
      name: 'New Hospital',
      facilityCode: 'HOSP-003',
      address: 'Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      active: true,
    });

    expect(await screen.findByText('New Hospital')).toBeInTheDocument();
  });

  it('should display API error when hospital creation fails', async () => {
    api.createHospital.mockRejectedValue(new Error('Creation failed'));

    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.change(screen.getByPlaceholderText('Enter hospital name'), {
      target: { value: 'New Hospital' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. HOSP-001'), {
      target: { value: 'HOSP-003' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Enter complete hospital address'),
      { target: { value: 'Delhi' } }
    );
    fireEvent.change(screen.getByPlaceholderText('e.g. 26.8467'), {
      target: { value: '28' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 80.9462'), {
      target: { value: '77' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Hospital' }));

    expect(await screen.findByText('Creation failed')).toBeInTheDocument();
  });

  it('should display fallback error when hospital creation fails without a message', async () => {
    api.createHospital.mockRejectedValue({});

    render(<Hospitals />);

    await screen.findByText('City Hospital');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    fireEvent.change(screen.getByPlaceholderText('Enter hospital name'), {
      target: { value: 'New Hospital' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. HOSP-001'), {
      target: { value: 'HOSP-003' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Enter complete hospital address'),
      { target: { value: 'Delhi' } }
    );
    fireEvent.change(screen.getByPlaceholderText('e.g. 26.8467'), {
      target: { value: '28' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 80.9462'), {
      target: { value: '77' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Hospital' }));

    expect(
      await screen.findByText('Unable to add hospital')
    ).toBeInTheDocument();
  });

  it('should clear previous messages when opening the form', async () => {
    api.hospitals.mockRejectedValueOnce(new Error('Network error'));

    render(<Hospitals />);

    await screen.findByText('Network error');

    fireEvent.click(screen.getByRole('button', { name: '+ Add Hospital' }));

    expect(screen.queryByText('Network error')).not.toBeInTheDocument();
  });
});