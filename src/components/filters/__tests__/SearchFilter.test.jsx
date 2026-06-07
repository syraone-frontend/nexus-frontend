import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SearchFilter from '../SearchFilter';

describe('SearchFilter', () => {
  it('renders the placeholder and shows the controlled value', () => {
    render(<SearchFilter value="omar" onChange={() => {}} placeholder="Search…" />);
    expect(screen.getByPlaceholderText('Search…').value).toBe('omar');
  });
  it('debounces onChange (fires once after typing settles)', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<SearchFilter value="" onChange={onChange} placeholder="Search…" />);
    const input = screen.getByPlaceholderText('Search…');
    fireEvent.change(input, { target: { value: 'o' } });
    fireEvent.change(input, { target: { value: 'om' } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('om');
    vi.useRealTimers();
  });
  it('re-syncs the draft when the value prop changes externally (e.g. reset)', () => {
    const { rerender } = render(<SearchFilter value="abc" onChange={() => {}} placeholder="Search…" />);
    expect(screen.getByPlaceholderText('Search…').value).toBe('abc');
    rerender(<SearchFilter value="" onChange={() => {}} placeholder="Search…" />);
    expect(screen.getByPlaceholderText('Search…').value).toBe('');
  });
});
