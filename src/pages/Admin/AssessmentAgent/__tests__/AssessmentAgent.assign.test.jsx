import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import AssessmentAgent from '../AssessmentAgent';

const created = {
  form_id: 'form-1', blueprint_id: 'bp-1', blueprint_auto_generated: true,
  coverage_report: { total_items: 10, behavioral_count: 6, cognitive_count: 4, stop_reason: 'done', dimensions: {} },
  items_summary: { by_domain: {}, by_method: {} }, agent_context: {},
};
const users = [
  { id: 'u1', email: 'known@co.example', full_name: 'Known Candidate', role: 'candidate' },
];

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => {
      if (url === '/assessment-agent/issue-tags') return Promise.resolve({ data: { tags: [] } });
      if (url === '/assessment-agent/saved') return Promise.resolve({ data: { saved: [] } });
      if (url === '/assessment-agent/drafts') return Promise.resolve({ data: { drafts: [] } });
      if (url === '/admin/users') return Promise.resolve({ data: users });
      return Promise.resolve({ data: {} });
    }),
    post: vi.fn((url) => {
      if (url === '/assessment-agent/create') return Promise.resolve({ data: created });
      return Promise.resolve({ data: { session_id: 'sess-1' } });
    }),
    delete: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

import api from '@/lib/http';

async function generateAndOpenModal(candidateEmail) {
  render(<MemoryRouter><AssessmentAgent /></MemoryRouter>);
  fireEvent.change(screen.getByPlaceholderText('Mohamed Youssef'), { target: { value: 'Someone' } });
  fireEvent.change(screen.getByPlaceholderText('candidate@company.com'), { target: { value: candidateEmail } });
  fireEvent.change(screen.getByPlaceholderText('Sales Manager'), { target: { value: 'Analyst' } });
  fireEvent.click(screen.getByRole('button', { name: /generate assessment/i }));
  await waitFor(() => expect(screen.getByRole('button', { name: /approve & assign/i })).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: /approve & assign/i }));
  await waitFor(() => expect(screen.getByText('Known Candidate')).toBeInTheDocument());
}

describe('AssessmentAgent assign modal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('no longer offers a free-typed emails box', async () => {
    await generateAndOpenModal('known@co.example');
    expect(screen.queryByPlaceholderText('alice@co.com, bob@co.com')).not.toBeInTheDocument();
    expect(screen.queryByText(/additional emails/i)).not.toBeInTheDocument();
  });

  it('pre-ticks the form candidate only when that account exists', async () => {
    await generateAndOpenModal('nobody@co.example');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('button', { name: /assign to 0/i })).toBeInTheDocument();
  });

  it('assigns only to ticked existing users', async () => {
    await generateAndOpenModal('known@co.example');
    expect(screen.getByRole('checkbox')).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /assign to 1/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/assessment-agent/assign/form-1', expect.objectContaining({ candidate_email: 'known@co.example' }),
    ));
    const assignCalls = api.post.mock.calls.filter(([u]) => u.startsWith('/assessment-agent/assign/'));
    expect(assignCalls).toHaveLength(1);
  });
});
