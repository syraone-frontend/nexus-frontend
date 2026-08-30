import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';

beforeAll(() => { i18n.changeLanguage('en'); });

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('@/lib/http', () => ({
  default: { post: vi.fn(), patch: vi.fn() },
  translateError: (e) => e?.message || '',
}));

import { useAuth } from '@/hooks/useAuth';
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
