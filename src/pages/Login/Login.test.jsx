import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

// Initialize i18n before importing Login so useTranslation has resources.
import i18n from '@/i18n';

// Mock react-router-dom navigate
const navigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigate };
});

// Mock useAuth
const login = vi.fn();
const authState = { login, isLoading: false, error: null };
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => authState,
}));

// The Spline 3D robot can't mount in jsdom (no WebGL/ResizeObserver) and is
// irrelevant to the auth flow — stub it out.
vi.mock('@/components/ui/spline-scene', () => ({
  SplineScene: () => null,
}));

import Login from './Login.jsx';

function renderLogin() {
  return render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>
  );
}

beforeEach(() => {
  navigate.mockReset();
  login.mockReset();
  authState.isLoading = false;
  authState.error = null;
  // Tests assert on default English copy.
  i18n.changeLanguage('en');
});

describe('Login page', () => {
  it('renders email + password fields and submit button', () => {
    renderLogin();
    expect(screen.getByLabelText(/operator email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/access key/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enter platform/i })).toBeInTheDocument();
  });

  it('submits credentials and navigates to /dashboard on success', async () => {
    const user = userEvent.setup();
    login.mockResolvedValueOnce(undefined);
    renderLogin();

    await user.type(screen.getByLabelText(/operator email/i), 'admin@nexus.com');
    await user.type(screen.getByLabelText(/access key/i), 'hunter2');
    await user.click(screen.getByRole('button', { name: /enter platform/i }));

    expect(login).toHaveBeenCalledWith('admin@nexus.com', 'hunter2');
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  // Shared report links send anonymous visitors here with ?next=/shared/<token>
  it.each([
    ['/login?next=%2Fshared%2Ftok', '/shared/tok'],
    ['/login?next=%2F%2Fevil.example.com', '/dashboard'],
    ['/login?next=https%3A%2F%2Fevil.example.com', '/dashboard'],
  ])('after login from %s goes to %s', async (entry, target) => {
    const user = userEvent.setup();
    login.mockResolvedValueOnce(undefined);
    render(
      <MemoryRouter initialEntries={[entry]}>
        <Login />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/operator email/i), 'a@b.c');
    await user.type(screen.getByLabelText(/access key/i), 'pw');
    await user.click(screen.getByRole('button', { name: /enter platform/i }));

    expect(navigate).toHaveBeenCalledWith(target);
  });

  it('swallows login rejection without navigating', async () => {
    const user = userEvent.setup();
    login.mockRejectedValueOnce(new Error('bad'));
    renderLogin();

    await user.type(screen.getByLabelText(/operator email/i), 'a@b.c');
    await user.type(screen.getByLabelText(/access key/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /enter platform/i }));

    expect(login).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('displays the auth error from the store', () => {
    authState.error = 'Invalid credentials';
    renderLogin();
    expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
  });

  // The http client sends a deactivated user here with ?reason=deactivated
  it('explains a deactivated-account sign-out', () => {
    render(
      <MemoryRouter initialEntries={['/login?reason=deactivated']}>
        <Login />
      </MemoryRouter>
    );
    expect(screen.getByText(i18n.t('errors:ACCOUNT_DEACTIVATED'))).toBeInTheDocument();
  });

  it('prefers a fresh login error over the deactivated notice', () => {
    authState.error = 'Invalid credentials';
    render(
      <MemoryRouter initialEntries={['/login?reason=deactivated']}>
        <Login />
      </MemoryRouter>
    );
    expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('errors:ACCOUNT_DEACTIVATED'))).not.toBeInTheDocument();
  });

  it('disables submit button and shows Authenticating… while loading', () => {
    authState.isLoading = true;
    renderLogin();
    const btn = screen.getByRole('button', { name: /authenticating/i });
    expect(btn).toBeDisabled();
  });
});
