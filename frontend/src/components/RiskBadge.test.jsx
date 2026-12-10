import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import RiskBadge from './RiskBadge.jsx';

describe('RiskBadge Component Tests', () => {
  it('should display CRITICAL risk', () => {
    render(<RiskBadge level="CRITICAL" />);
    expect(screen.getByText('CRITICAL')).toHaveClass('bg-red-100');
  });

  it('should display HIGH risk', () => {
    render(<RiskBadge level="HIGH" />);
    expect(screen.getByText('HIGH')).toHaveClass('bg-orange-100');
  });

  it('should display MEDIUM risk', () => {
    render(<RiskBadge level="MEDIUM" />);
    expect(screen.getByText('MEDIUM')).toHaveClass('bg-amber-100');
  });

  it('should display LOW risk', () => {
    render(<RiskBadge level="LOW" />);
    expect(screen.getByText('LOW')).toHaveClass('bg-emerald-100');
  });

  it('should use default styling for unknown risk', () => {
    render(<RiskBadge level="UNKNOWN" />);
    expect(screen.getByText('UNKNOWN')).toHaveClass('bg-slate-100');
  });
});