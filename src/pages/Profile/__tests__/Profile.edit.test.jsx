import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
import api from '@/lib/http';
import Profile from '../Profile.jsx';

const USER = {
  full_name: 'Old Name',
  email: 's@nexus.com',
  role: 'assessor',
  created_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  useAuth.mockReset();
  api.patch.mockReset();
  useAuth.mockReturnValue({ user: USER, fetchUser: vi.fn() });
});

describe('Profile — editing details', () => {
  it('offers an edit control', () => {
    render(<Profile />);
    expect(screen.getByRole('button', { name: /edit profile/i })).toBeInTheDocument();
  });

  it('saves a new name to PATCH /auth/me and confirms', async () => {
    const user = userEvent.setup();
    api.patch.mockResolvedValue({ data: { ...USER, full_name: 'New Name' } });
    render(<Profile />);

    await user.click(screen.getByRole('button', { name: /edit profile/i }));

    const nameField = screen.getByLabelText(/full name/i);
    await user.clear(nameField);
    await user.type(nameField, 'New Name');
    await user.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/auth/me', { full_name: 'New Name' });
    });
    expect(await screen.findByText(/profile updated/i)).toBeInTheDocument();
  });

  it('keeps email read-only — it is the login identity', async () => {
    const user = userEvent.setup();
    render(<Profile />);
    await user.click(screen.getByRole('button', { name: /edit profile/i }));
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });
});
