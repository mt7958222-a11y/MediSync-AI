import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import InventoryTable from './InventoryTable.jsx';

describe('InventoryTable Component Tests', () => {
  const medicineName = vi.fn((id) => {
    if (id === 'M001') return 'Paracetamol';
    return id;
  });

  it('should display table headings', () => {
    render(<InventoryTable batches={[]} medicineName={medicineName} />);

    expect(screen.getByText('Medicine')).toBeInTheDocument();
    expect(screen.getByText('Batch')).toBeInTheDocument();
    expect(screen.getByText('Quantity')).toBeInTheDocument();
    expect(screen.getByText('Expiry')).toBeInTheDocument();
    expect(screen.getByText('Status')).toBeInTheDocument();
  });

  it('should display no batches message when inventory is empty', () => {
    render(<InventoryTable batches={[]} medicineName={medicineName} />);

    expect(screen.getByText('No batches.')).toBeInTheDocument();
  });

  it('should display inventory batch details', () => {
    const batches = [
      {
        id: 'B001',
        medicineId: 'M001',
        batchNumber: 'BATCH001',
        quantity: 100,
        expiryDate: '2027-12-31',
        status: 'AVAILABLE'
      }
    ];

    render(
      <InventoryTable batches={batches} medicineName={medicineName} />
    );

    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    expect(screen.getByText('BATCH001')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('2027-12-31')).toBeInTheDocument();
    expect(screen.getByText('AVAILABLE')).toBeInTheDocument();
  });

  it('should display multiple inventory batches', () => {
    const batches = [
      {
        id: 'B001',
        medicineId: 'M001',
        batchNumber: 'BATCH001',
        quantity: 100,
        expiryDate: '2027-12-31',
        status: 'AVAILABLE'
      },
      {
        id: 'B002',
        medicineId: 'M002',
        batchNumber: 'BATCH002',
        quantity: 50,
        expiryDate: '2028-06-30',
        status: 'LOW'
      }
    ];

    render(
      <InventoryTable batches={batches} medicineName={medicineName} />
    );

    expect(screen.getByText('BATCH001')).toBeInTheDocument();
    expect(screen.getByText('BATCH002')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText('M002')).toBeInTheDocument();
  });
});