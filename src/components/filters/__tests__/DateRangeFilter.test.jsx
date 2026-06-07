import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DateRangeFilter from '../DateRangeFilter';

const LABELS = { label: 'Created', any: 'Any time', d1: 'Last 24 hours', d7: 'Last 7 days', d30: 'Last 30 days' };

describe('DateRangeFilter', () => {
  it('renders the current preset label', () => {
    render(<DateRangeFilter value="d7" labels={LABELS} onChange={() => {}} />);
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
  });
  it('calls onChange with the chosen preset key', () => {
    const onChange = vi.fn();
    render(<DateRangeFilter value="any" labels={LABELS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText('Last 30 days'));
    expect(onChange).toHaveBeenCalledWith('d30');
  });
});
