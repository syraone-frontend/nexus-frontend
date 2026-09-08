import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

beforeAll(() => {
  i18n.changeLanguage('en');
});

// Mock useAuth — each test controls role
vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));
import { useAuth } from '@/hooks/useAuth';
import AppLayout from './AppLayout.jsx';

function renderAt(pathname, auth) {
  useAuth.mockReturnValue(auth);
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<div>DASH</div>} />
          <Route path="/admin/users" element={<div>USERS</div>} />
          <Route path="/assessments" element={<div>ASSESSMENTS</div>} />
          <Route path="/reports" element={<div>REPORTS</div>} />
          <Route path="/profile" element={<div>PROFILE</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  useAuth.mockReset();
});

describe('AppLayout', () => {
  it('exposes a skip-to-content link as the first interactive element', () => {
    renderAt('/dashboard', {
      user: { full_name: 'Salma', email: 's@nexus.com', role: 'candidate' },
      logout: vi.fn(),
    });
    const skip = screen.getByRole('link', { name: /skip to main content/i });
    expect(skip).toHaveAttribute('href', '#main-content');
  });

  it('renders candidate nav items for candidate role', () => {
    renderAt('/dashboard', {
      user: { full_name: 'Cand', email: 'c@n.com', role: 'candidate' },
      logout: vi.fn(),
    });
    const sidebar = screen.getByRole('navigation');
    expect(within(sidebar).getByRole('link', { name: /assessments/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: /^reports$/i })).toBeInTheDocument();
    // No admin-only link
    expect(within(sidebar).queryByRole('link', { name: /users/i })).not.toBeInTheDocument();
  });

  it('gives the assessor a link to their saved Assessments (blueprint list)', () => {
    // Assessors create + own blueprints but had no sidebar link back to them.
    renderAt('/dashboard', {
      user: { full_name: 'Asr', email: 'asr@n.com', role: 'assessor' },
      logout: vi.fn(),
    });
    const sidebar = screen.getByRole('navigation');
    const link = within(sidebar).getByRole('link', { name: /^assessments$/i });
    expect(link).toHaveAttribute('href', '/admin/blueprints');
  });

  it('renders admin nav and marks the active link with aria-current', () => {
    renderAt('/admin/users', {
      user: { full_name: 'Ada', email: 'a@n.com', role: 'admin' },
      logout: vi.fn(),
    });
    const sidebar = screen.getByRole('navigation');
    const usersLink = within(sidebar).getByRole('link', { name: /users/i });
    expect(usersLink).toHaveAttribute('aria-current', 'page');
  });

  it('shows Dashboard label in the topbar for /dashboard', () => {
    renderAt('/dashboard', {
      user: { full_name: 'Ada', email: 'a@n.com', role: 'admin' },
      logout: vi.fn(),
    });
    expect(screen.getByRole('heading', { level: 2, name: /dashboard/i })).toBeInTheDocument();
  });

  it('calls logout when Sign Out is clicked', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    const logout = vi.fn();
    renderAt('/dashboard', {
      user: { full_name: 'Ada', email: 'a@n.com', role: 'admin' },
      logout,
    });
    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(logout).toHaveBeenCalledOnce();
  });

  it('exposes the live sidebar width as a CSS var, so full-bleed pages (e.g. the report) can track a fold instead of hardcoding the expanded width', async () => {
    // The report page's fixed ticker bar pins its left edge to the sidebar's
    // width. Folding the rail to its icon-only 88px state must be reflected
    // here, or that bar leaves a stale gap where the expanded 248px rail used
    // to be.
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    renderAt('/dashboard', {
      user: { full_name: 'Ada', email: 'a@n.com', role: 'admin' },
      logout: vi.fn(),
    });
    const root = document.querySelector('[style*="--app-sidebar-w"]');
    expect(root).toHaveStyle('--app-sidebar-w: 248px');

    await user.click(screen.getByRole('button', { name: /collapse sidebar/i }));
    expect(root).toHaveStyle('--app-sidebar-w: 88px');
  });
});
