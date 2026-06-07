import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SortControl from '../SortControl';

const OPTIONS = [{ value: 'newest', label: 'Newest first' }, { value: 'name', label: 'Name A–Z' }];

describe('SortControl', () => {
  it('renders the current sort label', () => {
    render(<SortControl label="Sort" value="name" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByText('Name A–Z')).toBeInTheDocument();
  });
  it('calls onChange with the chosen sort key', () => {
    const onChange = vi.fn();
    render(<SortControl label="Sort" value="newest" options={OPTIONS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText('Name A–Z'));
    expect(onChange).toHaveBeenCalledWith('name');
  });
});
