import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';

beforeAll(() => { i18n.changeLanguage('en'); });

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('@/lib/http', () => ({
  default: { post: vi.fn(), patch: vi.fn() },
  translateError: (e) => e?.message || '',
  storeTokens: vi.fn(),
}));

import { useAuth } from '@/hooks/useAuth';
import api, { storeTokens } from '@/lib/http';
import Profile from '../Profile.jsx';

const USER = {
  full_name: 'Salma Elmarsfawy',
  email: 's@nexus.com',
  role: 'assessor',
  created_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  useAuth.mockReset();
  useAuth.mockReturnValue({ user: USER, refresh: vi.fn() });
});

describe('Change Password — visibility toggle', () => {
  it('masks all three password fields by default', () => {
    render(<Profile />);
    const toggles = screen.getAllByRole('button', { name: /show password/i });
    expect(toggles).toHaveLength(3);
  });

  it('reveals a field when its toggle is pressed and re-masks it', async () => {
    const user = userEvent.setup();
    render(<Profile />);

    const toggles = screen.getAllByRole('button', { name: /show password/i });
    const field = toggles[0].closest('div').querySelector('input');
    expect(field).toHaveAttribute('type', 'password');

    await user.click(toggles[0]);
    expect(field).toHaveAttribute('type', 'text');

    await user.click(screen.getAllByRole('button', { name: /hide password/i })[0]);
    expect(field).toHaveAttribute('type', 'password');
  });
});

describe('Change Password — token rotation', () => {
  it('stores the new token pair the server returns so the user stays signed in', async () => {
    const pair = { access_token: 'new-a', refresh_token: 'new-r', token_type: 'bearer', expires_in: 900 };
    api.post.mockResolvedValueOnce({ data: pair });
    const user = userEvent.setup();
    render(<Profile />);

    await user.type(screen.getByPlaceholderText(/enter current password/i), 'OldPass!1');
    await user.type(screen.getByPlaceholderText(/enter new password/i), 'NewPass!12');
    await user.type(screen.getByPlaceholderText(/^confirm new password/i), 'NewPass!12');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(api.post).toHaveBeenCalledWith('/auth/me/password', {
      current_password: 'OldPass!1',
      new_password: 'NewPass!12',
    });
    expect(storeTokens).toHaveBeenCalledWith(pair);
    expect(await screen.findByRole('status')).toHaveTextContent(/password updated/i);
  });
});
