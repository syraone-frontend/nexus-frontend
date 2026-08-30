import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';
import Sessions from '../Sessions';

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn(() => Promise.resolve({ data: [] })),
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

    // Assign to one candidate by typing an email into the assign panel.
    const emailInput = await screen.findByPlaceholderText(/@/);
    fireEvent.change(emailInput, { target: { value: 'jane@x.com' } });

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
