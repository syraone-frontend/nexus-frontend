import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ToggleFilter from '../ToggleFilter';

describe('ToggleFilter', () => {
  it('reflects checked state via role=switch + aria-checked', () => {
    const { rerender } = render(<ToggleFilter label="Unread only" checked={false} onChange={() => {}} />);
    const sw = screen.getByRole('switch', { name: /unread only/i });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    rerender(<ToggleFilter label="Unread only" checked={true} onChange={() => {}} />);
    expect(screen.getByRole('switch', { name: /unread only/i }).getAttribute('aria-checked')).toBe('true');
  });
  it('calls onChange with the toggled boolean', () => {
    const onChange = vi.fn();
    render(<ToggleFilter label="Unread only" checked={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
