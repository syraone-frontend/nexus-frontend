import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

// Initialize i18n before importing the component so useTranslation has resources.
import i18n from '@/i18n';
import LoadingSpinner from './LoadingSpinner.jsx';

beforeEach(() => {
  i18n.changeLanguage('en');
});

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
