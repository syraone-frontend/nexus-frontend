import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

// Stub IntersectionObserver — jsdom doesn't ship one and useReveal in util.js
// already falls back gracefully when it's undefined, but some environments
// throw on construction. A no-op stub is the safest guard.
vi.stubGlobal('IntersectionObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

import CinematicHero from '../CinematicHero';

const defaultProps = {
  composite: 64,
  bands: { strong: 14, moderate: 2, developing: 4 },
  total: 20,
  subjectName: 'Jane Doe',
  useCase: 'developmental',
  sessionId: '4bf665ab-0000-0000-0000-000000000000',
};

describe('CinematicHero — subjectName display', () => {
  it('renders the candidate name in the title em', () => {
    render(
      <MemoryRouter>
        <CinematicHero {...defaultProps} />
      </MemoryRouter>
    );
    // Subject name appears in the <em> inside the hero title and the SUBJECT meta row
    const matches = screen.getAllByText('Jane Doe');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders the candidate name in the SUBJECT meta row', () => {
    render(
      <MemoryRouter>
        <CinematicHero {...defaultProps} />
      </MemoryRouter>
    );
    // The SUBJECT row in hero-meta shows subjectName via <strong>
    const strongs = document.querySelectorAll('.hero-meta .row strong');
    const names = Array.from(strongs).map((el) => el.textContent);
    expect(names).toContain('Jane Doe');
  });

  it('falls back to i18n emphasis text when subjectName is absent', () => {
    const { container } = render(
      <MemoryRouter>
        <CinematicHero {...defaultProps} subjectName={undefined} />
      </MemoryRouter>
    );
    // The <em> inside .hero-title must not be empty
    const em = container.querySelector('.hero-title em');
    expect(em).toBeTruthy();
    expect(em.textContent.trim().length).toBeGreaterThan(0);
  });

  it('resolves the cinematic report translation keys', () => {
    const { container } = render(
      <MemoryRouter>
        <CinematicHero {...defaultProps} />
      </MemoryRouter>
    );

    expect(container.textContent).toContain('Nexus Assessment Report');
    expect(container.textContent).not.toContain('cinematic.hero');
    expect(container.textContent).not.toContain('admin.cinematic.hero');
  });
});
