import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SelectFilter from '../SelectFilter';

const OPTIONS = [
  { value: 'any', label: 'Any use case' },
  { value: 'hiring', label: 'Hiring support' },
  { value: 'coaching', label: 'Coaching' },
];

describe('SelectFilter', () => {
  it('shows the label eyebrow and the current value', () => {
    render(<SelectFilter label="Use case" value="hiring" options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByText('Use case')).toBeInTheDocument();
    expect(screen.getByText('Hiring support')).toBeInTheDocument();
  });
  it('opens on click and calls onChange when an option is picked', () => {
    const onChange = vi.fn();
    render(<SelectFilter label="Use case" value="any" options={OPTIONS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText('Coaching'));
    expect(onChange).toHaveBeenCalledWith('coaching');
  });
  it('closes the popover after a selection', () => {
    render(<SelectFilter label="Use case" value="any" options={OPTIONS} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Coaching'));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
  it('closes on Escape and on outside click', () => {
    render(<SelectFilter label="Use case" value="any" options={OPTIONS} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
