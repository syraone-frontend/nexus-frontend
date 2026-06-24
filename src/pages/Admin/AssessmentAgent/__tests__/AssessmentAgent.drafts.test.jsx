import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import AssessmentAgent from '../AssessmentAgent';

const drafts = [
  { draft_id: 'draft-1', name: 'WIP Q3', created_at: '2026-06-08T10:00:00Z', updated_at: '2026-06-08T10:00:00Z',
    payload: { assessment_name: 'WIP Q3', candidate_name: 'Sara', candidate_email: 'sara@x.io', gender: 'female',
      age: '31', role_title: 'Analyst', job_level: 'professional_plus', use_case: 'developmental',
      issue_tags: [], issue_free_text: '', force_all_domains: false } },
];

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => {
      if (url === '/assessment-agent/issue-tags') return Promise.resolve({ data: { tags: [] } });
      if (url === '/assessment-agent/saved') return Promise.resolve({ data: { saved: [] } });
      if (url === '/assessment-agent/drafts') return Promise.resolve({ data: { drafts } });
      return Promise.resolve({ data: {} });
    }),
    post: vi.fn(() => Promise.resolve({ data: {} })),
    delete: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

import api from '@/lib/http';

function renderPage() {
  return render(<MemoryRouter><AssessmentAgent /></MemoryRouter>);
}

describe('AssessmentAgent drafts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists drafts in the picker', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('WIP Q3')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^resume$/i })).toBeInTheDocument();
  });

  it('resume fills the role title field from the draft payload', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('WIP Q3')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /^resume$/i }));
    await waitFor(() => expect(screen.getByDisplayValue('Analyst')).toBeInTheDocument());
  });

  it('save-as-draft posts the form to the drafts endpoint', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('WIP Q3')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /save as draft/i }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/assessment-agent/drafts',
        expect.objectContaining({ payload: expect.any(Object) }),
      ),
    );
  });
});
