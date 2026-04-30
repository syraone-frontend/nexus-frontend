import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Initialize i18n before importing the component so useTranslation has resources.
import i18n from '@/i18n';
import ErrorBoundary from './ErrorBoundary.jsx';

// Silence the expected console noise from React's error logging
let errSpy;
beforeEach(() => {
  errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  i18n.changeLanguage('en');
});
afterEach(() => {
  errSpy.mockRestore();
});

function Bomb({ message = 'boom' }) {
  throw new Error(message);
}

describe('ErrorBoundary', () => {
  it('renders children when no error', () => {
    render(
      <ErrorBoundary>
        <div>happy path</div>
      </ErrorBoundary>
    );
    expect(screen.getByText('happy path')).toBeInTheDocument();
  });

  it('shows fallback with the error message when a child throws', () => {
    render(
      <ErrorBoundary>
        <Bomb message="kaboom" />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/kaboom/)).toBeInTheDocument();
  });

  it('clears the error state when "Try again" is clicked', async () => {
    const user = userEvent.setup();

    // Flip a flag so the re-render after reset succeeds
    let shouldThrow = true;
    function Flaky() {
      if (shouldThrow) throw new Error('transient');
      return <div>recovered</div>;
    }

    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(screen.getByText('recovered')).toBeInTheDocument();
  });
});
