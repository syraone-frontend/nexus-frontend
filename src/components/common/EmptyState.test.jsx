import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import EmptyState from './EmptyState.jsx';

describe('EmptyState', () => {
  it('renders title and description', () => {
    render(
      <EmptyState
        title="No assessments yet"
        description="Once you run one, it will show up here."
      />
    );
    expect(screen.getByText('No assessments yet')).toBeInTheDocument();
    expect(screen.getByText(/show up here/i)).toBeInTheDocument();
  });

  it('renders the optional action slot', () => {
    render(
      <EmptyState
        title="Empty"
        description=""
        action={<button type="button">Create one</button>}
      />
    );
    expect(screen.getByRole('button', { name: /create one/i })).toBeInTheDocument();
  });
});
