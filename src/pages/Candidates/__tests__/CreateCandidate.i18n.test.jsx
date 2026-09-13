import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import i18n from '@/i18n';
import CreateCandidate from '../CreateCandidate';
import api from '@/lib/http';

// This bug (#59) is about the Candidates page's Assessment/Role dropdown
// labels: job_family/role_level are enum-like blueprint metadata values
// (as opposed to candidate names, which are genuine free-text user data
// and correctly left untranslated). BlueprintList already runs these
// through the admin:contextForm glossary via nsLabel; CreateCandidate's
// own `blueprintLabel` helper did not, so it leaked the raw English
// backend values ("Professional", "Engineering") into Arabic mode.
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: vi.fn(() => 'translated:ERROR'),
}));

function renderPage() {
  return render(<MemoryRouter><CreateCandidate /></MemoryRouter>);
}

describe('CreateCandidate — Arabic blueprint metadata (#59)', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((url) => {
      if (url.startsWith('/forms')) return Promise.resolve({ data: [] });
      if (url.startsWith('/admin/users')) return Promise.resolve({ data: [] });
      if (url.startsWith('/blueprints')) return Promise.resolve({
        data: [
          { id: 'bp1', role_title: 'Software Engineer', role_level: 'Professional', job_family: 'Engineering', approval_status: 'validated' },
        ],
      });
      return Promise.resolve({ data: [] });
    });
  });

  afterAll(async () => { await i18n.changeLanguage('en'); });

  it('localizes job_family and role_level in the Assessment picker instead of showing raw English', async () => {
    await i18n.changeLanguage('ar');
    renderPage();

    fireEvent.click(await screen.findByLabelText('التقييم'));

    // role_title (free text, admin-authored) stays as written.
    expect(await screen.findByText(/Software Engineer/)).toBeInTheDocument();
    // role_level + job_family are enum-like metadata and must be localized.
    expect(screen.getByText(/اختصاصي/)).toBeInTheDocument();
    expect(screen.getByText(/الهندسة/)).toBeInTheDocument();
    expect(screen.queryByText(/Professional/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Engineering/)).not.toBeInTheDocument();
  });

  it('localizes job_family and role_level in the Role filter option list too', async () => {
    await i18n.changeLanguage('ar');
    renderPage();

    fireEvent.click(await screen.findByLabelText('الدور الوظيفي'));

    expect(await screen.findByText(/اختصاصي/)).toBeInTheDocument();
    expect(screen.getByText(/الهندسة/)).toBeInTheDocument();
    expect(screen.queryByText(/Professional/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Engineering/)).not.toBeInTheDocument();
  });
});
