import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProposalReview from './ProposalReview.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    decideProposal: vi.fn(),
  },
}));

describe('ProposalReview Component', () => {
  const proposal = {
    id: 'proposal-1',
    quantity: 50,
    status: 'PROPOSED',
    reason: 'Excess stock available at source facility',
  };

  const label = {
    medicine: 'Paracetamol',
    source: 'Hospital A',
    destination: 'Hospital B',
  };

  const onDecided = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    api.decideProposal.mockResolvedValue({});
  });

  it('should display proposal details', () => {
  render(
    <ProposalReview
      proposal={proposal}
      label={label}
      onDecided={onDecided}
    />
  );

  expect(screen.getByText('50')).toBeInTheDocument();
  expect(screen.getByText(/Paracetamol/)).toBeInTheDocument();
  expect(screen.getByText(/Hospital A/)).toBeInTheDocument();
  expect(screen.getByText(/Hospital B/)).toBeInTheDocument();
  expect(screen.getByText('PROPOSED')).toBeInTheDocument();
});

  it('should display the proposal reason when provided', () => {
    render(
      <ProposalReview
        proposal={proposal}
        label={label}
        onDecided={onDecided}
      />
    );

    expect(
      screen.getByText('Excess stock available at source facility')
    ).toBeInTheDocument();
  });

  it('should not display a reason when none is provided', () => {
    const proposalWithoutReason = {
      ...proposal,
      reason: null,
    };

    render(
      <ProposalReview
        proposal={proposalWithoutReason}
        label={label}
        onDecided={onDecided}
      />
    );

    expect(
      screen.queryByText('Excess stock available at source facility')
    ).not.toBeInTheDocument();
  });

  it('should display Approve and Reject buttons for proposed status', () => {
    render(
      <ProposalReview
        proposal={proposal}
        label={label}
        onDecided={onDecided}
      />
    );

    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });

  it('should approve a proposal and call onDecided', async () => {
    render(
      <ProposalReview
        proposal={proposal}
        label={label}
        onDecided={onDecided}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(api.decideProposal).toHaveBeenCalledWith(
        'proposal-1',
        'APPROVED'
      );
      expect(onDecided).toHaveBeenCalledTimes(1);
    });
  });

  it('should reject a proposal and call onDecided', async () => {
    render(
      <ProposalReview
        proposal={proposal}
        label={label}
        onDecided={onDecided}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    await waitFor(() => {
      expect(api.decideProposal).toHaveBeenCalledWith(
        'proposal-1',
        'REJECTED'
      );
      expect(onDecided).toHaveBeenCalledTimes(1);
    });
  });

  it('should hide decision buttons when proposal is already approved', () => {
    render(
      <ProposalReview
        proposal={{ ...proposal, status: 'APPROVED' }}
        label={label}
        onDecided={onDecided}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Approve' })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Reject' })
    ).not.toBeInTheDocument();
  });

  it('should hide decision buttons when proposal is rejected', () => {
    render(
      <ProposalReview
        proposal={{ ...proposal, status: 'REJECTED' }}
        label={label}
        onDecided={onDecided}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Approve' })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Reject' })
    ).not.toBeInTheDocument();
  });

  it('should display an error when the API request fails', async () => {
    api.decideProposal.mockRejectedValue(
      new Error('Unable to update proposal')
    );

    render(
      <ProposalReview
        proposal={proposal}
        label={label}
        onDecided={onDecided}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    expect(
      await screen.findByText('Unable to update proposal')
    ).toBeInTheDocument();

    expect(onDecided).not.toHaveBeenCalled();
  });

  it('should re-enable buttons after an API request fails', async () => {
    api.decideProposal.mockRejectedValue(new Error('Request failed'));

    render(
      <ProposalReview
        proposal={proposal}
        label={label}
        onDecided={onDecided}
      />
    );

    const approveButton = screen.getByRole('button', { name: 'Approve' });

    fireEvent.click(approveButton);

    await screen.findByText('Request failed');

    expect(approveButton).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).not.toBeDisabled();
  });
});