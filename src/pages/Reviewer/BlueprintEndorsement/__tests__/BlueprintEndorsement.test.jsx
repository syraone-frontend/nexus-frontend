import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import i18n from '@/i18n';
import BlueprintEndorsement from '../BlueprintEndorsement';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: (e) => e?.message || 'error',
}));

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('ar');
});

function renderAt(id) {
  return render(
    <MemoryRouter initialEntries={[`/reviewer/blueprints/${id}`]}>
      <Routes>
        <Route path="/reviewer/blueprints/:id" element={<BlueprintEndorsement />} />
      </Routes>
    </MemoryRouter>
  );
}

test('translates job_family and role_level in the header instead of printing them raw', async () => {
  api.get.mockImplementation((url) => {
    if (url.endsWith('/blueprints/bp1')) {
      return Promise.resolve({
        data: {
          id: 'bp1',
          role_title: 'Electrical Site Engineer',
          blueprint_code: 'agent-e7fa4103',
          job_family: 'engineering',
          role_level: 'professional',
          dimensions: [],
        },
      });
    }
    if (url.endsWith('/reviewers')) {
      return Promise.resolve({ data: [{ user_id: 'u1', status: 'submitted' }] });
    }
    if (url.endsWith('/auth/me')) {
      return Promise.resolve({ data: { id: 'u1' } });
    }
    if (url.endsWith('/agreement')) {
      return Promise.reject(new Error('not available'));
    }
    return Promise.reject(new Error(`unexpected url ${url}`));
  });

  renderAt('bp1');

  await waitFor(() => expect(screen.getByText(/agent-e7fa4103/)).toBeInTheDocument());
  expect(screen.getByText(/الهندسة/)).toBeInTheDocument();
  expect(screen.getByText(/اختصاصي/)).toBeInTheDocument();
  expect(screen.queryByText(/engineering/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/professional/i)).not.toBeInTheDocument();
});
