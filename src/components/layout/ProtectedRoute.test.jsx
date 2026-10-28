import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import '@/i18n';
import ProtectedRoute from './ProtectedRoute.jsx';

// Mock the auth hook; each test controls what it returns.
vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));
import { useAuth } from '@/hooks/useAuth';

function renderAt(path, element) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>LOGIN PAGE</div>} />
        <Route path="/unauthorized" element={<div>FORBIDDEN</div>} />
        <Route path="/secret" element={element} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  useAuth.mockReset();
});

describe('ProtectedRoute', () => {
  it('redirects to /login when not authenticated', () => {
    useAuth.mockReturnValue({ isAuthenticated: false, user: null });
    renderAt('/secret', <ProtectedRoute><div>SECRET</div></ProtectedRoute>);
    expect(screen.getByText('LOGIN PAGE')).toBeInTheDocument();
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });

  it('shows loading state when authed but user not yet fetched', () => {
    useAuth.mockReturnValue({ isAuthenticated: true, user: null });
    renderAt('/secret', <ProtectedRoute><div>SECRET</div></ProtectedRoute>);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });

  it('redirects to /unauthorized when user role is not allowed', () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, role: 'candidate' },
    });
    renderAt(
      '/secret',
      <ProtectedRoute allowedRoles={['admin']}>
        <div>SECRET</div>
      </ProtectedRoute>
    );
    expect(screen.getByText('FORBIDDEN')).toBeInTheDocument();
  });

  it('renders children when authenticated and role allowed', () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, role: 'admin' },
    });
    renderAt(
      '/secret',
      <ProtectedRoute allowedRoles={['admin']}>
        <div>SECRET</div>
      </ProtectedRoute>
    );
    expect(screen.getByText('SECRET')).toBeInTheDocument();
  });

  it('renders children when authenticated and no role restriction', () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, role: 'candidate' },
    });
    renderAt('/secret', <ProtectedRoute><div>SECRET</div></ProtectedRoute>);
    expect(screen.getByText('SECRET')).toBeInTheDocument();
  });

  it('offers a retry instead of spinning forever when loading the user failed', () => {
    const fetchUser = vi.fn();
    useAuth.mockReturnValue({ isAuthenticated: true, user: null, userLoadError: 'Network Error', fetchUser });
    renderAt('/secret', <ProtectedRoute><div>SECRET</div></ProtectedRoute>);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(fetchUser).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });
});
