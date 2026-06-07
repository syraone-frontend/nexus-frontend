import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SegmentedFilter from '../SegmentedFilter';

const OPTIONS = [{ value: 'all', label: 'All' }, { value: 'completed', label: 'Completed' }];

describe('SegmentedFilter', () => {
  it('marks the active option with aria-pressed', () => {
    render(<SegmentedFilter value="completed" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Completed' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('false');
  });
  it('calls onChange with the clicked value', () => {
    const onChange = vi.fn();
    render(<SegmentedFilter value="all" options={OPTIONS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    expect(onChange).toHaveBeenCalledWith('completed');
  });
});
