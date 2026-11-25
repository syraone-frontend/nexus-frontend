import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

const { getMock, auth } = vi.hoisted(() => ({ getMock: vi.fn(), auth: { user: { role: 'admin' } } }));
vi.mock('@/lib/http', () => ({ default: { get: getMock, post: vi.fn() }, translateError: () => 'error' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

import ReportViewer from '../ReportViewer';

const REPORT = {
  id: 'r1', session_id: 's1', generated_at: '2026-11-25T01:00:00Z', subject_name: 'Sam',
  layer_a: { title: 'Report', quality_metrics: {}, quality_thresholds: {} },
  layer_b: { dimensions: [{ dimension_id: 'D2-SST', domain_id: 'D2', standardized_score: 60, output_state: 'VISIBLE' }] },
  layer_c: { domain_summaries: [] }, layer_d: { facet_details: [] }, layer_e: {},
  narrative_blocks: [], disclaimers: [],
};

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  getMock.mockImplementation((url) => Promise.resolve({ data: url.includes('/pdf/domains') ? { domains: [] } : REPORT }));
});

// BUG-33: an admin opening the Candidate tab saw a "COMPOSITE INDEX" ring.
it('shows no composite ring when staff open the candidate view', async () => {
  auth.user = { role: 'admin' };
  const { container } = render(
    <MemoryRouter initialEntries={['/reports/s1/candidate']}>
      <Routes><Route path="/reports/:sessionId/:audience" element={<ReportViewer />} /></Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Sam')).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/composite/i);
});
