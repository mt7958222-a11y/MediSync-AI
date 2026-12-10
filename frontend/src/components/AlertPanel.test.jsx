import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AlertPanel from './AlertPanel.jsx';

describe('AlertPanel Component Tests', () => {
  it('should display the heading', () => {
    render(<AlertPanel predictions={[]} />);

    expect(
      screen.getByText('Stockout alerts')
    ).toBeInTheDocument();
  });

  it('should display message when there are no urgent risks', () => {
    render(<AlertPanel predictions={[]} />);

    expect(
      screen.getByText('No critical or high risks.')
    ).toBeInTheDocument();
  });

  it('should display critical and high risk predictions', () => {
    const predictions = [
      {
        hospitalId: 'H001',
        medicineId: 'M001',
        medicineName: 'Paracetamol',
        hospitalName: 'City Hospital',
        riskLevel: 'CRITICAL',
        reason: 'Stock is critically low'
      },
      {
        hospitalId: 'H002',
        medicineId: 'M002',
        medicineName: 'Amoxicillin',
        hospitalName: 'Central Hospital',
        riskLevel: 'HIGH',
        reason: 'High consumption detected'
      }
    ];

    render(<AlertPanel predictions={predictions} />);

    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
    expect(screen.getByText(/City Hospital/)).toBeInTheDocument();
    expect(screen.getByText(/Central Hospital/)).toBeInTheDocument();
    expect(screen.getByText('Stock is critically low')).toBeInTheDocument();
    expect(screen.getByText('High consumption detected')).toBeInTheDocument();
  });

  it('should exclude MEDIUM and LOW risk predictions', () => {
    const predictions = [
      {
        hospitalId: 'H001',
        medicineId: 'M001',
        medicineName: 'Medicine A',
        hospitalName: 'Hospital A',
        riskLevel: 'MEDIUM',
        reason: 'Medium risk'
      },
      {
        hospitalId: 'H002',
        medicineId: 'M002',
        medicineName: 'Medicine B',
        hospitalName: 'Hospital B',
        riskLevel: 'LOW',
        reason: 'Low risk'
      }
    ];

    render(<AlertPanel predictions={predictions} />);

    expect(screen.queryByText('Medicine A')).not.toBeInTheDocument();
    expect(screen.queryByText('Medicine B')).not.toBeInTheDocument();
    expect(
      screen.getByText('No critical or high risks.')
    ).toBeInTheDocument();
  });

  it('should display a maximum of six urgent predictions', () => {
    const predictions = Array.from({ length: 8 }, (_, index) => ({
      hospitalId: `H${index}`,
      medicineId: `M${index}`,
      medicineName: `Medicine ${index}`,
      hospitalName: `Hospital ${index}`,
      riskLevel: 'CRITICAL',
      reason: `Reason ${index}`
    }));

    render(<AlertPanel predictions={predictions} />);

    expect(screen.getByText('Medicine 0')).toBeInTheDocument();
    expect(screen.getByText('Medicine 5')).toBeInTheDocument();
    expect(screen.queryByText('Medicine 6')).not.toBeInTheDocument();
    expect(screen.queryByText('Medicine 7')).not.toBeInTheDocument();
  });

  it('should handle undefined predictions safely', () => {
    render(<AlertPanel />);

    expect(
      screen.getByText('No critical or high risks.')
    ).toBeInTheDocument();
  });
});