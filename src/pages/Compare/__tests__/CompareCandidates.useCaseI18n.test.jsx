import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';
import CompareCandidates from '../CompareCandidates';

// The candidate cards printed the raw API enum (`hiring_support_validated_blueprint`
// → "hiring support validated blueprint") on every card, in every language.
vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || '',
  default: {
    get: vi.fn((url) => {
      if (url === '/reports') {
        return Promise.resolve({
          data: [
            { session_id: 'aaaaaaaa1', subject_name: 'Omar Farouk', use_case: 'coaching' },
            { session_id: 'bbbbbbbb2', subject_name: 'Layla Hassan', use_case: 'hiring_support_validated_blueprint' },
          ],
        });
      }
      return Promise.resolve({ data: {} });
    }),
  },
}));

vi.mock('@/api/sessionReport', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, getBestSessionReport: vi.fn(() => Promise.resolve({ layer_b: { dimensions: [] } })) };
});

const renderPage = () =>
  render(<MemoryRouter initialEntries={['/compare']}><CompareCandidates /></MemoryRouter>);

describe('CompareCandidates — use-case labels are translated', () => {
  beforeEach(() => vi.clearAllMocks());
  afterAll(async () => { await i18n.changeLanguage('en'); });

  it('shows the Arabic use-case label, never the raw enum', async () => {
    await i18n.changeLanguage('ar');
    renderPage();

    expect(await screen.findByText('Omar Farouk')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/التدريب/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/coaching/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/hiring support validated blueprint/i)).not.toBeInTheDocument();
  });

  it('shows the English use-case label in English', async () => {
    await i18n.changeLanguage('en');
    renderPage();

    expect(await screen.findByText('Omar Farouk')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Coaching/i)).toBeInTheDocument();
    });
  });
});
