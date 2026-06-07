import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ActiveChips from '../ActiveChips';

const CHIPS = [
  { key: 'status', label: 'STATUS', valueLabel: 'Completed' },
  { key: 'useCase', label: 'USE CASE', valueLabel: 'Hiring support' },
];
const LABELS = { active: 'Active', clearAll: 'Clear all', remove: 'Remove filter' };

describe('ActiveChips', () => {
  it('renders nothing when there are no chips', () => {
    const { container } = render(<ActiveChips chips={[]} labels={LABELS} onRemove={() => {}} onClear={() => {}} />);
    expect(container.textContent).toBe('');
  });
  it('renders a chip per active filter and fires remove + clear', () => {
    const onRemove = vi.fn();
    const onClear = vi.fn();
    render(<ActiveChips chips={CHIPS} labels={LABELS} onRemove={onRemove} onClear={onClear} />);
    expect(screen.getByText('Completed')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove filter' })[0]);
    expect(onRemove).toHaveBeenCalledWith('status');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onClear).toHaveBeenCalled();
  });
});
