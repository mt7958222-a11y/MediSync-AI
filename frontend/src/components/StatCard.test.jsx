import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatCard from './StatCard.jsx';

describe('StatCard Component Tests', () => {
  it('should display label and value', () => {
    render(<StatCard label="Total Medicines" value="250" />);

    expect(screen.getByText('Total Medicines')).toBeInTheDocument();
    expect(screen.getByText('250')).toBeInTheDocument();
  });

  it('should apply danger styling', () => {
    render(<StatCard label="Critical Stock" value="5" tone="danger" />);

    expect(screen.getByText('5')).toHaveClass('text-red-700');
  });

  it('should apply warning styling', () => {
    render(<StatCard label="Low Stock" value="12" tone="warn" />);

    expect(screen.getByText('12')).toHaveClass('text-amber-600');
  });
});