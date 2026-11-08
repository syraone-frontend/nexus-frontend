import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';
import Sessions from '../Sessions';

// Sessions reads the role to decide which row actions render
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => Promise.resolve({
      data: url === '/admin/users'
        ? [{ id: 'u1', email: 'jane@x.example', full_name: 'Jane', role: 'candidate' }]
        : [],
    })),
    post: vi.fn(() => Promise.resolve({ data: { id: 'sess-new' } })),
    delete: vi.fn(),
    patch: vi.fn(),
  },
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/sessions?form_id=form-1']}>
      <Sessions />
    </MemoryRouter>
  );
}

beforeEach(() => { vi.clearAllMocks(); i18n.changeLanguage('en'); });
afterEach(() => { i18n.changeLanguage('en'); });

describe('Assignment success message follows the active language', () => {
  it('re-translates when the language changes after assigning', async () => {
    renderPage();

    // Assign to one candidate by ticking them in the assign panel (there is no
    // free-typed email box: only existing accounts can be assigned).
    fireEvent.click(await screen.findByLabelText(/jane@x\.example/));

    const assignBtn = screen.getByRole('button', { name: /^Assign to \d+ user/i });
    fireEvent.click(assignBtn);

    const english = await screen.findByText(/Assigned to 1 user/i);
    expect(english).toBeInTheDocument();

    await act(async () => { await i18n.changeLanguage('ar'); });

    await waitFor(() => {
      expect(screen.getByText(/تم التعيين إلى 1 مستخدم/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Assigned to 1 user/i)).not.toBeInTheDocument();
  });
});
