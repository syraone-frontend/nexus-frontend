import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

const auth = vi.hoisted(() => ({ user: { id: 'u1', role: 'admin' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: (err) => err?.response?.data?.detail || 'error',
}));

import api from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import OutcomesPage from '../OutcomesPage';
import { validateOutcomeForm } from '../outcomeForm';

const SID = '11111111-2222-3333-4444-555555555555';
const RECORD = {
  id: 'o1', blueprint_id: 'bp1', candidate_session_id: SID, performance_metric: 'Annual rating',
  performance_value: 0.75, observed_at: '2026-10-01T12:00:00Z', notes: null, recorded_by: 'u1', created_at: '2026-10-02T00:00:00Z',
};

function mockGets({ records = [RECORD] } = {}) {
  api.get.mockImplementation((url) => {
    if (url === '/blueprints') return Promise.resolve({ data: [{ id: 'bp1', role_title: 'Senior Analyst', role_title_ar: 'محلل أول' }] });
    if (url === '/sessions/admin/all') return Promise.resolve({ data: [{ id: SID, candidate_name: 'Lina Haddad', form_name: 'Analyst form' }] });
    if (url === '/outcomes') return Promise.resolve({ data: records });
    return Promise.resolve({ data: [] });
  });
}

const renderPage = () => render(<MemoryRouter><OutcomesPage /></MemoryRouter>);

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: 'u1', role: 'admin' };
  mockGets();
  api.post.mockResolvedValue({ data: { id: 'o2' } });
});

describe('validateOutcomeForm', () => {
  it('flags every invalid field', () => {
    expect(validateOutcomeForm({ blueprint_id: '', candidate_session_id: 'nope', performance_metric: ' ', performance_value: '1.5' }))
      .toEqual({ blueprint_id: 'blueprint', candidate_session_id: 'session', performance_metric: 'metric', performance_value: 'value' });
    expect(validateOutcomeForm({ blueprint_id: 'bp', candidate_session_id: SID, performance_metric: 'x', performance_value: '0' })).toEqual({});
    expect(validateOutcomeForm({ blueprint_id: 'bp', candidate_session_id: SID, performance_metric: 'x', performance_value: '' }).performance_value).toBe('value');
  });
});

describe('OutcomesPage', () => {
  it('lists outcomes with the blueprint name and a 0..1 value', async () => {
    renderPage();
    expect(await screen.findByText('Annual rating')).toBeInTheDocument();
    expect(screen.getAllByText('Senior Analyst').length).toBeGreaterThan(0);
    expect(screen.getByText('0.75')).toBeInTheDocument();
  });

  it('filters the list by blueprint', async () => {
    renderPage();
    await screen.findByText('Annual rating');
    fireEvent.change(screen.getByLabelText('Blueprint', { selector: '#w3o-filter' }), { target: { value: 'bp1' } });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/outcomes', { params: { blueprint_id: 'bp1' } }));
  });

  it('hides the record form from assessors (read-only, backend is admin/governance)', async () => {
    auth.user = { id: 'u2', role: 'assessor' };
    renderPage();
    await screen.findByText('Annual rating');
    expect(screen.queryByRole('button', { name: 'Record outcome' })).not.toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/limited to admins and governance/);
  });

  it('shows validation errors instead of posting a bad form', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Record outcome' }));
    expect(await screen.findByText('Select a blueprint.')).toBeInTheDocument();
    expect(screen.getByText('Enter a value between 0 and 1.')).toBeInTheDocument();
    expect(confirmDialog).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  async function fillValid() {
    renderPage();
    await screen.findByText('Lina Haddad · Analyst form');
    fireEvent.change(screen.getByLabelText('Blueprint', { selector: '#w3o-bp' }), { target: { value: 'bp1' } });
    fireEvent.change(screen.getByLabelText('Candidate session'), { target: { value: SID } });
    fireEvent.change(screen.getByLabelText('Performance metric'), { target: { value: 'Annual rating' } });
    fireEvent.change(screen.getByLabelText('Performance value (0 to 1)'), { target: { value: '0.9' } });
    fireEvent.change(screen.getByLabelText('Observed on'), { target: { value: '2026-11-01' } });
  }

  it('records an outcome only after the confirm step', async () => {
    confirmDialog.mockResolvedValue(true);
    await fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Record outcome' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/outcomes', {
      blueprint_id: 'bp1', candidate_session_id: SID, performance_metric: 'Annual rating',
      performance_value: 0.9, observed_at: '2026-11-01T12:00:00Z',
    }));
    expect(confirmDialog).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Outcome recorded.')).toBeInTheDocument();
  });

  it('does not post when the confirm is cancelled', async () => {
    confirmDialog.mockResolvedValue(false);
    await fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Record outcome' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the server error when recording fails', async () => {
    confirmDialog.mockResolvedValue(true);
    api.post.mockRejectedValue({ response: { status: 404, data: { detail: 'This blueprint no longer exists' } } });
    await fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Record outcome' }));
    expect(await screen.findByText('This blueprint no longer exists')).toBeInTheDocument();
  });

  it('lets governance type a session ID (it cannot list sessions)', async () => {
    auth.user = { id: 'g', role: 'governance' };
    renderPage();
    expect(await screen.findByLabelText('Candidate session ID')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/sessions/admin/all', expect.anything());
  });

  it('renders in Arabic with the Arabic blueprint title', async () => {
    await i18n.changeLanguage('ar');
    try {
      renderPage();
      expect(await screen.findByText('نتائج التوظيف')).toBeInTheDocument();
      expect(screen.getAllByText('محلل أول').length).toBeGreaterThan(0);
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('warns when the blueprint or session pickers fail to load', async () => {
    api.get.mockImplementation((url) => (url === '/outcomes'
      ? Promise.resolve({ data: [] })
      : Promise.reject(new Error('down'))));
    renderPage();
    expect(await screen.findByText('Could not load the blueprint or session lists. Reload the page to try again.')).toBeInTheDocument();
  });
});
