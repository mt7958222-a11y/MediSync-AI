import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FacilityMap from './FacilityMap.jsx';

describe('FacilityMap Component', () => {
  const hospitals = [
    {
      id: 1,
      name: 'City Hospital',
      latitude: 28.6139,
      longitude: 77.2090,
    },
    {
      id: 2,
      name: 'Central Medical Center',
      latitude: 19.0760,
      longitude: 72.8777,
    },
  ];

  it('should render all hospital names', () => {
    render(<FacilityMap hospitals={hospitals} />);

    expect(screen.getByText(/City Hospital/)).toBeInTheDocument();
    expect(screen.getByText(/Central Medical Center/)).toBeInTheDocument();
  });

  it('should display latitude and longitude rounded to three decimal places', () => {
    render(<FacilityMap hospitals={hospitals} />);

    expect(
      screen.getByText('City Hospital: 28.614, 77.209')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Central Medical Center: 19.076, 72.878')
    ).toBeInTheDocument();
  });

  it('should render one list item for each hospital', () => {
    const { container } = render(<FacilityMap hospitals={hospitals} />);

    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  it('should render an empty list when there are no hospitals', () => {
    const { container } = render(<FacilityMap hospitals={[]} />);

    expect(container.querySelectorAll('li')).toHaveLength(0);
  });

  it('should render the list inside an unordered list', () => {
    const { container } = render(<FacilityMap hospitals={hospitals} />);

    expect(container.querySelector('ul')).toBeInTheDocument();
  });
});