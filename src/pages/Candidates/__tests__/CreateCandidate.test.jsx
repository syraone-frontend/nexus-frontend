import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CreateCandidate from '../CreateCandidate';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: vi.fn((err) => {
    const code = err?.response?.data?.error_code;
    if (code) return `translated:${code}`;
    return err?.response?.data?.detail || err?.message || 'translated:GENERIC_ERROR';
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k, o) => (o?.name ? `${k}:${o.name}` : o?.reason != null ? `${k}:${o.reason}` : k),
    i18n: { language: 'en' },
  }),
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

  it('shows a translated partial-failure message when assignment fails (error_code wins over raw detail)', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.resolve({ data: { full_name: 'Jane', email: 'jane@x.com' } });
      if (url === '/sessions/assign') return Promise.reject({ response: { status: 404, data: { detail: 'boom', error_code: 'FORM_NOT_FOUND' } } });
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
    // Reason must be the translateError output, never the raw backend detail.
    await screen.findByText('result.partial:translated:FORM_NOT_FOUND');
    expect(screen.queryByText(/boom/)).toBeNull();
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

  it('shows the translated EMAIL_TAKEN error on a coded register 409 (not the quota message)', async () => {
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.reject({ response: { status: 409, data: { detail: 'Email already registered', error_code: 'EMAIL_TAKEN' } } });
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
    await screen.findByText('result.createFailed:translated:EMAIL_TAKEN');
  });

  it('keeps the localized quota message for a codeless 409 when the cap is known (status fallback)', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [{ id: 'f1', name: 'Form One', version: '1' }] });
      if (url.startsWith('/auth/me/candidate-quota')) return Promise.resolve({ data: { limit: 2, used: 1, remaining: 1 } });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
    api.post.mockImplementation((url) => {
      if (url === '/auth/register') return Promise.reject({ response: { status: 409, data: { detail: 'Candidate limit reached (2/2).' } } });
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
    await screen.findByText('result.createFailed:quota.limitReached');
  });
});
