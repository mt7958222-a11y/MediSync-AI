import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  waitFor,
  fireEvent,
} from '@testing-library/react';

import Suppliers from './Suppliers.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

vi.mock('../services/api.js', () => ({
  api: {
    suppliers: vi.fn(),
    createSupplier: vi.fn(),
  },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

const mockSuppliers = [
  {
    id: 1,
    name: 'ABC Medicals',
    contactPerson: 'Rahul Sharma',
    email: 'abc@example.com',
    phone: '9876543210',
    address: 'Delhi, India',
    gstNumber: 'GST123456',
    active: true,
  },
  {
    id: 2,
    name: 'XYZ Healthcare',
    contactPerson: 'Amit Kumar',
    email: 'xyz@example.com',
    phone: '9876501234',
    address: 'Mumbai, India',
    gstNumber: 'GST654321',
    active: false,
  },
];

describe('Suppliers Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    useAuth.mockReturnValue({
      user: {
        role: 'ADMIN',
      },
    });

    api.suppliers.mockResolvedValue(mockSuppliers);
    api.createSupplier.mockResolvedValue({});
  });

  // Loading

  it('should display loading initially', () => {
    api.suppliers.mockReturnValue(new Promise(() => {}));

    render(<Suppliers />);

    expect(
      screen.getByText('Loading suppliers...')
    ).toBeInTheDocument();
  });

  // Page rendering

  it('should display page title and description', async () => {
    render(<Suppliers />);

    expect(
      screen.getByText('Supplier Management')
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Manage medicine suppliers and their contact information.'
      )
    ).toBeInTheDocument();

    await screen.findByText('ABC Medicals');
  });

  it('should display Add Supplier form for admin', async () => {
    render(<Suppliers />);

    expect(
      screen.getByText('Add New Supplier')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Add Supplier' })
    ).toBeInTheDocument();

    await screen.findByText('ABC Medicals');
  });

  it('should hide Add Supplier form for non-admin users', async () => {
    useAuth.mockReturnValue({
      user: {
        role: 'USER',
      },
    });

    render(<Suppliers />);

    expect(
      screen.queryByText('Add New Supplier')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Add Supplier' })
    ).not.toBeInTheDocument();

    await screen.findByText('ABC Medicals');
  });

  it('should hide Add Supplier form when user is unavailable', async () => {
    useAuth.mockReturnValue({
      user: null,
    });

    render(<Suppliers />);

    expect(
      screen.queryByText('Add New Supplier')
    ).not.toBeInTheDocument();

    await screen.findByText('ABC Medicals');
  });

  // Supplier directory

  it('should display supplier directory heading', async () => {
    render(<Suppliers />);

    expect(
      screen.getByText('Supplier Directory')
    ).toBeInTheDocument();

    await screen.findByText('ABC Medicals');
  });

  it('should display supplier information', async () => {
    render(<Suppliers />);

    expect(await screen.findByText('ABC Medicals')).toBeInTheDocument();
    expect(screen.getByText('Rahul Sharma')).toBeInTheDocument();
    expect(screen.getByText('abc@example.com')).toBeInTheDocument();
    expect(screen.getByText('9876543210')).toBeInTheDocument();
    expect(screen.getByText('Delhi, India')).toBeInTheDocument();
    expect(screen.getByText('GST123456')).toBeInTheDocument();
  });

  it('should display ACTIVE and INACTIVE supplier statuses', async () => {
    render(<Suppliers />);

    expect(await screen.findByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('INACTIVE')).toBeInTheDocument();
  });

  it('should display all supplier table headings', async () => {
    render(<Suppliers />);

    await screen.findByText('ABC Medicals');

    const headings = [
      'Supplier',
      'Contact Person',
      'Email',
      'Phone',
      'Address',
      'GST Number',
      'Status',
    ];

    headings.forEach((heading) => {
      expect(
        screen.getByRole('columnheader', { name: heading })
      ).toBeInTheDocument();
    });
  });

  it('should display dash for missing supplier information', async () => {
    api.suppliers.mockResolvedValue([
      {
        id: 3,
        name: 'New Medicals',
        contactPerson: '',
        email: null,
        phone: '',
        address: null,
        gstNumber: '',
        active: true,
      },
    ]);

    render(<Suppliers />);

    expect(await screen.findByText('New Medicals')).toBeInTheDocument();

    const row = screen.getByRole('row', {
      name: /New Medicals/,
    });

    expect(row.querySelectorAll('td')).toHaveLength(7);

    expect(
      row.querySelectorAll('td').length
    ).toBe(7);

    expect(
      row.querySelectorAll('td')[1].textContent
    ).toBe('-');

    expect(
      row.querySelectorAll('td')[2].textContent
    ).toBe('-');

    expect(
      row.querySelectorAll('td')[3].textContent
    ).toBe('-');

    expect(
      row.querySelectorAll('td')[4].textContent
    ).toBe('-');

    expect(
      row.querySelectorAll('td')[5].textContent
    ).toBe('-');
  });

  // Empty state

  it('should display empty state when no suppliers exist', async () => {
    api.suppliers.mockResolvedValue([]);

    render(<Suppliers />);

    expect(
      await screen.findByText('No suppliers registered yet.')
    ).toBeInTheDocument();
  });

  it('should handle null supplier data', async () => {
    api.suppliers.mockResolvedValue(null);

    render(<Suppliers />);

    expect(
      await screen.findByText('No suppliers registered yet.')
    ).toBeInTheDocument();
  });

  // API errors

  it('should display error when supplier loading fails', async () => {
    api.suppliers.mockRejectedValue(
      new Error('Failed to load suppliers')
    );

    render(<Suppliers />);

    expect(
      await screen.findByText('Failed to load suppliers')
    ).toBeInTheDocument();
  });

  // Form interactions

  it('should update supplier form fields', async () => {
    render(<Suppliers />);

    await screen.findByText('ABC Medicals');

    const fields = [
      ['Supplier Name *', 'New Medicals'],
      ['Contact Person', 'John Smith'],
      ['Email Address', 'john@example.com'],
      ['Phone Number', '1234567890'],
      ['Address', 'Pune, India'],
      ['GST Number', 'GST987654'],
    ];

    fields.forEach(([placeholder, value]) => {
      fireEvent.change(
        screen.getByPlaceholderText(placeholder),
        {
          target: { value },
        }
      );

      expect(
        screen.getByPlaceholderText(placeholder)
      ).toHaveValue(value);
    });
  });

  it('should create a new supplier successfully', async () => {
    render(<Suppliers />);

    await screen.findByText('ABC Medicals');

    fireEvent.change(
      screen.getByPlaceholderText('Supplier Name *'),
      {
        target: { value: 'New Medicals' },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText('Contact Person'),
      {
        target: { value: 'John Smith' },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText('Email Address'),
      {
        target: { value: 'john@example.com' },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText('Phone Number'),
      {
        target: { value: '1234567890' },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText('Address'),
      {
        target: { value: 'Pune, India' },
      }
    );

    fireEvent.change(
      screen.getByPlaceholderText('GST Number'),
      {
        target: { value: 'GST987654' },
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Add Supplier' })
    );

    await waitFor(() => {
      expect(api.createSupplier).toHaveBeenCalledWith({
        name: 'New Medicals',
        contactPerson: 'John Smith',
        email: 'john@example.com',
        phone: '1234567890',
        address: 'Pune, India',
        gstNumber: 'GST987654',
      });
    });

    expect(
      await screen.findByText('Supplier created successfully!')
    ).toBeInTheDocument();

    expect(api.suppliers).toHaveBeenCalledTimes(2);

    expect(
      screen.getByPlaceholderText('Supplier Name *')
    ).toHaveValue('');
  });

  it('should display saving state while creating supplier', async () => {
    let resolveCreate;

    api.createSupplier.mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve;
      })
    );

    render(<Suppliers />);

    await screen.findByText('ABC Medicals');

    fireEvent.change(
      screen.getByPlaceholderText('Supplier Name *'),
      {
        target: { value: 'New Medicals' },
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Add Supplier' })
    );

    expect(
      await screen.findByRole('button', { name: 'Saving...' })
    ).toBeDisabled();

    resolveCreate({});

    await screen.findByText('Supplier created successfully!');
  });

  it('should display error when supplier creation fails', async () => {
    api.createSupplier.mockRejectedValue(
      new Error('Unable to create supplier')
    );

    render(<Suppliers />);

    await screen.findByText('ABC Medicals');

    fireEvent.change(
      screen.getByPlaceholderText('Supplier Name *'),
      {
        target: { value: 'New Medicals' },
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Add Supplier' })
    );

    expect(
      await screen.findByText('Unable to create supplier')
    ).toBeInTheDocument();
  });

  // Refresh

  it('should reload suppliers when Refresh is clicked', async () => {
    render(<Suppliers />);

    expect(await screen.findByText('ABC Medicals')).toBeInTheDocument();

    expect(api.suppliers).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh' })
    );

    await waitFor(() => {
      expect(api.suppliers).toHaveBeenCalledTimes(2);
    });

    expect(
      await screen.findByText('XYZ Healthcare')
    ).toBeInTheDocument();
  });

  it('should display updated supplier data after refreshing', async () => {
    api.suppliers
      .mockResolvedValueOnce(mockSuppliers)
      .mockResolvedValueOnce([
        {
          id: 3,
          name: 'Updated Medicals',
          contactPerson: 'Updated Person',
          email: 'updated@example.com',
          phone: '1111111111',
          address: 'Jaipur, India',
          gstNumber: 'GST111111',
          active: true,
        },
      ]);

    render(<Suppliers />);

    expect(await screen.findByText('ABC Medicals')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Refresh' })
    );

    expect(
      await screen.findByText('Updated Medicals')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('ABC Medicals')
    ).not.toBeInTheDocument();
  });
});