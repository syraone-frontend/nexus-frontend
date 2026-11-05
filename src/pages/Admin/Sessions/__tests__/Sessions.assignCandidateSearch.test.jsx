import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';
import api from '@/lib/http';
import Sessions from '../Sessions';

// /admin/users now answers with a paginated object, not an array: the shape
// that made the assign panel say "No candidate users found".
const PAGE_1 = {
  users: [
    { id: 'c07bdc4e', email: 'nagham@zedny.com', full_name: 'Test', role: 'candidate', is_active: true },
    { id: 'ce60f1ae', email: 'nagham@mail.com', full_name: 'Nagham Essam', role: 'candidate', is_active: true },
    { id: 'admin-1', email: 'boss@x.com', full_name: 'Boss', role: 'admin', is_active: true },
  ],
  total: 4, page: 1, limit: 3, pages: 2,
};
const PAGE_2 = {
  users: [{ id: 'z9', email: 'omar@corp.io', full_name: 'Omar Farouk', role: 'candidate', is_active: true }],
  total: 4, page: 2, limit: 3, pages: 2,
};

// Sessions reads the role to decide which row actions render
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn(), patch: vi.fn() },
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/sessions?session_form_id=sf-1&blueprint_id=bp-1']}>
      <Sessions />
    </MemoryRouter>,
  );
}

const search = (value) => fireEvent.change(screen.getByPlaceholderText(/Search by name or email/i), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  i18n.changeLanguage('en');
  api.get.mockImplementation((url, config) => {
    if (url === '/admin/users') return Promise.resolve({ data: config?.params?.page === 2 ? PAGE_2 : PAGE_1 });
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 'sess-new' } });
});

describe('Assign panel: candidate search', () => {
  it('lists candidates from every page of the paginated response, and no admins', async () => {
    renderPage();
    expect(await screen.findByText('Nagham Essam')).toBeInTheDocument();
    expect(screen.getByText('nagham@mail.com')).toBeInTheDocument();
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument(); // page 2
    expect(screen.queryByText('Boss')).not.toBeInTheDocument();
    expect(screen.queryByText(/No candidate users found/i)).not.toBeInTheDocument();
  });

  it('finds by name or email, partial or full, in any letter case', async () => {
    renderPage();
    await screen.findByText('Nagham Essam');

    search('nagham'); // name and both emails
    expect(screen.getByText('Nagham Essam')).toBeInTheDocument();
    expect(screen.getByText('Test')).toBeInTheDocument();
    expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument();

    search('NAGHAM@MAIL.COM'); // full email, other case
    expect(screen.getByText('Nagham Essam')).toBeInTheDocument();
    expect(screen.queryByText('Test')).not.toBeInTheDocument();

    search('essam');
    expect(screen.getByText('Nagham Essam')).toBeInTheDocument();

    search('   '); // empty search shows everyone
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument();
  });

  it('says there is no match, not that there are no candidates', async () => {
    renderPage();
    await screen.findByText('Nagham Essam');
    search('nobody');
    expect(screen.getByText(/No candidates match "nobody"/)).toBeInTheDocument();
    expect(screen.queryByText(/No candidate users found/i)).not.toBeInTheDocument();
  });

  it('selects by user id once and assigns with that user\'s email', async () => {
    renderPage();
    await screen.findByText('Nagham Essam');
    search('nagham@mail');
    const box = screen.getByRole('checkbox', { name: /nagham@mail\.com/ });
    fireEvent.click(box);
    expect(screen.getByText(/Select users \(1 selected\)/)).toBeInTheDocument();

    // Searching again keeps the one selection, no duplicates
    search('Nagham');
    expect(screen.getByText(/Select users \(1 selected\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Assign to 1 user/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith('/sessions/assign', expect.objectContaining({
      candidate_email: 'nagham@mail.com',
      session_form_id: 'sf-1',
      role_blueprint_id: 'bp-1',
    }));
  });

  it('shows a load failure as an error instead of "no candidates"', async () => {
    api.get.mockImplementation((url) => (url === '/admin/users'
      ? Promise.reject(new Error('Network down'))
      : Promise.resolve({ data: [] })));
    renderPage();
    expect(await screen.findByText(/Could not load candidates: Network down/)).toBeInTheDocument();
    expect(screen.queryByText(/No candidate users found/i)).not.toBeInTheDocument();
  });
});
