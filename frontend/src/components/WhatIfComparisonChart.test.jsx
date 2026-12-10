import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WhatIfComparisonChart from './WhatIfComparisonChart.jsx';
import { Bar } from 'react-chartjs-2';

vi.mock('react-chartjs-2', () => ({
  Bar: vi.fn(() => <div data-testid="bar-chart" />),
}));

describe('WhatIfComparisonChart Component', () => {
  const originalData = [
    {
      hospitalId: 1,
      medicineId: 101,
      medicineName: 'Paracetamol',
      hospitalName: 'City Hospital',
      daysOfCover: 10,
      riskLevel: 'HIGH',
    },
    {
      hospitalId: 2,
      medicineId: 102,
      medicineName: 'Amoxicillin',
      hospitalName: 'Central Hospital',
      daysOfCover: 20,
      riskLevel: 'LOW',
    },
  ];

  const simulatedData = [
    {
      hospitalId: 1,
      medicineId: 101,
      daysOfCover: 30,
      riskLevel: 'LOW',
    },
    {
      hospitalId: 2,
      medicineId: 102,
      daysOfCover: 15,
      riskLevel: 'CRITICAL',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should display the empty state when original data is empty', () => {
    render(
      <WhatIfComparisonChart
        originalData={[]}
        simulatedData={simulatedData}
      />
    );

    expect(
      screen.getByText('What-If Comparison Chart')
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'No matching prediction data is available for comparison.'
      )
    ).toBeInTheDocument();

    expect(screen.queryByTestId('bar-chart')).not.toBeInTheDocument();
  });

  it('should display the empty state when there are no matching predictions', () => {
    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={[]}
      />
    );

    expect(
      screen.getByText(
        'No matching prediction data is available for comparison.'
      )
    ).toBeInTheDocument();
  });

  it('should render both comparison charts when matching data exists', () => {
    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={simulatedData}
      />
    );

    expect(screen.getAllByTestId('bar-chart')).toHaveLength(2);

    expect(
      screen.getByText('Original vs Simulated Stock Coverage')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Original vs Simulated Stockout Risk')
    ).toBeInTheDocument();
  });

  it('should display the risk scale explanation', () => {
    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={simulatedData}
      />
    );

    expect(
      screen.getByText(
        'Risk scale: Low = 1, Medium = 2, High = 3, Critical = 4.'
      )
    ).toBeInTheDocument();
  });

  it('should include only matching hospital and medicine combinations', () => {
    const simulatedWithUnmatched = [
      ...simulatedData,
      {
        hospitalId: 99,
        medicineId: 999,
        daysOfCover: 50,
        riskLevel: 'LOW',
      },
    ];

    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={simulatedWithUnmatched}
      />
    );

    const daysChart = Bar.mock.calls[0][0];

    expect(daysChart.data.labels).toEqual([
      'Paracetamol (City Hospital)',
      'Amoxicillin (Central Hospital)',
    ]);

    expect(daysChart.data.datasets[0].data).toEqual([10, 20]);
    expect(daysChart.data.datasets[1].data).toEqual([30, 15]);
  });

  it('should convert all supported risk levels into numeric values', () => {
    const riskOriginal = [
      ...['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((riskLevel, index) => ({
        hospitalId: index + 1,
        medicineId: index + 101,
        medicineName: `Medicine ${index + 1}`,
        hospitalName: `Hospital ${index + 1}`,
        daysOfCover: 10,
        riskLevel,
      })),
    ];

    const riskSimulated = riskOriginal.map((item, index) => ({
      hospitalId: item.hospitalId,
      medicineId: item.medicineId,
      daysOfCover: 20,
      riskLevel: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'][index],
    }));

    render(
      <WhatIfComparisonChart
        originalData={riskOriginal}
        simulatedData={riskSimulated}
      />
    );

    const riskChart = Bar.mock.calls[1][0];

    expect(riskChart.data.datasets[0].data).toEqual([1, 2, 3, 4]);
    expect(riskChart.data.datasets[1].data).toEqual([4, 3, 2, 1]);
  });

  it('should use zero for missing days and unknown risk levels', () => {
    const original = [
      {
        hospitalId: 1,
        medicineId: 101,
        medicineName: 'Paracetamol',
        hospitalName: 'City Hospital',
        daysOfCover: null,
        riskLevel: 'UNKNOWN',
      },
    ];

    const simulated = [
      {
        hospitalId: 1,
        medicineId: 101,
        daysOfCover: undefined,
        riskLevel: 'UNKNOWN',
      },
    ];

    render(
      <WhatIfComparisonChart
        originalData={original}
        simulatedData={simulated}
      />
    );

    const daysChart = Bar.mock.calls[0][0];
    const riskChart = Bar.mock.calls[1][0];

    expect(daysChart.data.datasets[0].data).toEqual([0]);
    expect(daysChart.data.datasets[1].data).toEqual([0]);

    expect(riskChart.data.datasets[0].data).toEqual([0]);
    expect(riskChart.data.datasets[1].data).toEqual([0]);
  });

  it('should format the days chart tooltip correctly', () => {
    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={simulatedData}
      />
    );

    const daysOptions = Bar.mock.calls[0][0].options;

    const result = daysOptions.plugins.tooltip.callbacks.label({
      dataset: { label: 'Original Days of Stock' },
      raw: 10,
    });

    expect(result).toBe('Original Days of Stock: 10 days');
  });

  it('should format risk chart tooltips for all risk levels', () => {
    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={simulatedData}
      />
    );

    const riskOptions = Bar.mock.calls[1][0].options;
    const labelCallback = riskOptions.plugins.tooltip.callbacks.label;

    expect(
      labelCallback({
        dataset: { label: 'Original Risk' },
        raw: 1,
      })
    ).toBe('Original Risk: Low');

    expect(
      labelCallback({
        dataset: { label: 'Original Risk' },
        raw: 2,
      })
    ).toBe('Original Risk: Medium');

    expect(
      labelCallback({
        dataset: { label: 'Original Risk' },
        raw: 3,
      })
    ).toBe('Original Risk: High');

    expect(
      labelCallback({
        dataset: { label: 'Original Risk' },
        raw: 4,
      })
    ).toBe('Original Risk: Critical');

    expect(
      labelCallback({
        dataset: { label: 'Original Risk' },
        raw: 0,
      })
    ).toBe('Original Risk: Unknown');
  });

  it('should configure chart titles and responsive options', () => {
    render(
      <WhatIfComparisonChart
        originalData={originalData}
        simulatedData={simulatedData}
      />
    );

    const daysOptions = Bar.mock.calls[0][0].options;
    const riskOptions = Bar.mock.calls[1][0].options;

    expect(daysOptions.responsive).toBe(true);
    expect(daysOptions.maintainAspectRatio).toBe(false);

    expect(daysOptions.plugins.title.text).toBe(
      'Days of Stock Remaining'
    );

    expect(riskOptions.plugins.title.text).toBe(
      'Stockout Risk Comparison'
    );

    expect(daysOptions.scales.y.beginAtZero).toBe(true);
    expect(riskOptions.scales.y.beginAtZero).toBe(true);
  });
});