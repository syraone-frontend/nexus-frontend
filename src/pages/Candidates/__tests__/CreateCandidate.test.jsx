import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CreateCandidate from '../CreateCandidate';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.name ? `${k}:${o.name}` : k), i18n: { language: 'en' } }),
}));

function renderPage() {
  return render(<MemoryRouter><CreateCandidate /></MemoryRouter>);
}

describe('CreateCandidate', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
  });

  it('creates a candidate then assigns an assessment (happy path)', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.resolve({ data: { id: 'sess-1' } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');

    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ role: 'candidate', email: 'jane@x.com' })));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/sessions/assign', expect.objectContaining({ candidate_email: 'jane@x.com', form_id: 'f1' })));
    await screen.findByText(/result.success/);
  });

  it('shows a partial-failure message when assignment fails', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.reject({ response: { data: { detail: 'boom' } } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');
    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));
    fireEvent.click(screen.getByText('form.submit'));
    await screen.findByText(/result.partial/);
  });

  it('lists only approved/validated roles and sends role_blueprint_id on register', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      if (url.startsWith('/blueprints')) return Promise.resolve({ data: [
        { id: 'bp1', role_title: 'Software Engineer', role_level: 'Professional', job_family: 'Engineering', approval_status: 'validated' },
        { id: 'bp2', role_title: 'Draft Role', role_level: 'IC', job_family: 'Product', approval_status: 'draft' },
      ] });
      return Promise.resolve({ data: [] });
    });
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.resolve({ data: { id: 'sess-1' } });
      return Promise.reject(new Error('unexpected'));
    });
    renderPage();
    await screen.findByText('form.assessment');

    fireEvent.change(screen.getByLabelText('form.email'), { target: { value: 'jane@x.com' } });
    fireEvent.change(screen.getByLabelText('form.fullName'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByLabelText('form.password'), { target: { value: 'pw123456' } });
    fireEvent.click(screen.getByLabelText('form.assessment'));
    fireEvent.click(await screen.findByText('Form One · v1'));

    // Open the role dropdown: only the validated blueprint is listed.
    fireEvent.click(screen.getByLabelText('form.role'));
    expect(screen.queryByText('Draft Role · IC · Product')).toBeNull();
    fireEvent.click(await screen.findByText('Software Engineer · Professional · Engineering'));

    fireEvent.click(screen.getByText('form.submit'));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register',
      expect.objectContaining({ role: 'candidate', email: 'jane@x.com', role_blueprint_id: 'bp1' })));
  });

  it('shows each candidate role and filters the list by role', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [] });
      if (url.startsWith('/blueprints')) return Promise.resolve({ data: [] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [
        { id: 'u1', full_name: 'Alice', email: 'alice@x.com', role_blueprint_id: 'bp1', role_title: 'Software Engineer' },
        { id: 'u2', full_name: 'Bob', email: 'bob@x.com', role_blueprint_id: 'bp2', role_title: 'Data Scientist' },
        { id: 'u3', full_name: 'Carol', email: 'carol@x.com', role_blueprint_id: null, role_title: null },
      ] });
      return Promise.resolve({ data: [] });
    });
    renderPage();

    // All three candidates visible, each role rendered.
    await screen.findByText('Alice');
    expect(screen.getByText('Software Engineer')).toBeTruthy();
    expect(screen.getByText('Data Scientist')).toBeTruthy();

    // Filter to "Software Engineer" → only Alice remains.
    fireEvent.click(screen.getByLabelText('list.filterByRole'));
    fireEvent.click(await screen.findByText('Software Engineer · 1'));
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.queryByText('Bob')).toBeNull();
    expect(screen.queryByText('Carol')).toBeNull();
  });
});
