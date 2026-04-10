import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LoadingSpinner from './LoadingSpinner.jsx';

describe('LoadingSpinner', () => {
  it('exposes an accessible status region with default text', () => {
    render(<LoadingSpinner />);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(region).toHaveTextContent('Loading...');
  });

  it('renders custom text when provided', () => {
    render(<LoadingSpinner text="Fetching report…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Fetching report…');
  });
});
