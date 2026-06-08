import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import AssessmentAgent from '../AssessmentAgent';

const saved = [
  { form_id: 'form-123', name: 'Q2 Sales Leadership', item_count: 80,
    created_at: '2026-06-08T00:00:00Z',
    recipe: { inputs: { role_title: 'Sales Manager', job_level: 'manager_plus', use_case: 'developmental', issue_tags: [], issue_free_text: '', force_all_domains: false }, blueprint_id: null, agent_context: {} } },
];

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/assessment-agent/issue-tags') return Promise.resolve({ data: { tags: [] } });
      if (url === '/assessment-agent/saved') return Promise.resolve({ data: { saved } });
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

describe('AssessmentAgent saved assessments', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists saved assessments in the picker', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Q2 Sales Leadership')).toBeInTheDocument());
  });

  it('load settings fills the role title field from the recipe', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Q2 Sales Leadership')).toBeInTheDocument());
    fireEvent.click(screen.getByText(/load settings/i));
    await waitFor(() => expect(screen.getByDisplayValue('Sales Manager')).toBeInTheDocument());
  });
});
