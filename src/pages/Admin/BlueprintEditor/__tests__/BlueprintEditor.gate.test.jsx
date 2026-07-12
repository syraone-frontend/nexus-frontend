/**
 * Focused gate test: asserts that the "Request Review" button is disabled
 * and the hint text is visible when the latest dry-run report is blocked.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// Initialize i18n before importing BlueprintEditor so useTranslation has resources.
import i18n from '@/i18n';

// ── Mock CSS-importing sub-components ──────────────────────────────────────
vi.mock('@/pages/Admin/Blueprints/GateReportPanel', () => ({
  GateReportPanel: ({ report, loading }) => (
    <div data-testid="gate-report-panel">
      {loading && <span>Running…</span>}
      {report && <span>{report.overall_passed ? 'PASSED' : 'BLOCKED'}</span>}
    </div>
  ),
}));

vi.mock('@/components/ValidityTierPill', () => ({
  ValidityTierPill: ({ tier }) => <span data-testid="validity-pill">{tier}</span>,
}));

// ── Mock the API service ────────────────────────────────────────────────────
const mockBlueprintData = {
  id: 'bp-1',
  blueprint_code: 'TST-001',
  role_title: 'Test Role',
  role_level: 'IC',
  job_family: 'Engineering',
  critical_outcomes: ['Deliver'],
  critical_tasks: ['Code review'],
  evidence_sources: ['SME interview', 'Survey'],
  confidence_score: 0.8,
  context_flags: { regulated: false, innovation_heavy: false, high_stakes: false, customer_facing: false },
  dimensions: [
    { dimension_id: 'D1-CE', weight: 1, target_level: 3, rationale: 'Core', excluded: false, addressed_demands: [] },
    { dimension_id: 'D2-AR', weight: 1, target_level: 3, rationale: 'Core', excluded: false, addressed_demands: [] },
    { dimension_id: 'D2-LA', weight: 1, target_level: 3, rationale: 'Core', excluded: false, addressed_demands: [] },
  ],
  excluded_dimensions: [],
  approval_status: 'draft',
};

vi.mock('@/lib/http', () => {
  const get = vi.fn().mockImplementation((url) => {
    if (url.includes('/reviewers')) return Promise.resolve({ data: [] });
    if (url.includes('/agreement')) return Promise.resolve({ data: null });
    return Promise.resolve({ data: mockBlueprintData });
  });
  const put = vi.fn().mockResolvedValue({ data: {} });
  return { translateError: (e) => e?.message || 'error', default: { get, put, defaults: { headers: { common: {} } } } };
});

// ── Mock gateCheck to return a blocked report ───────────────────────────────
vi.mock('@/api/blueprints', () => ({
  gateCheck: vi.fn().mockResolvedValue({
    overall_passed: false,
    validity_tier: 'blocked',
    checks: [],
    relevance_mean: 0.1,
    agreement_mean: null,
    evidence_quality_e: null,
  }),
}));

import BlueprintEditor from '../BlueprintEditor';
import { gateCheck } from '@/api/blueprints';

function renderEditor(id = 'bp-1') {
  return render(
    <MemoryRouter initialEntries={[`/admin/blueprints/${id}`]}>
      <Routes>
        <Route path="/admin/blueprints/:id" element={<BlueprintEditor />} />
        <Route path="/admin/blueprints" element={<div>list</div>} />
      </Routes>
    </MemoryRouter>
  );
}

// Navigate to last step by clicking step button labelled "7"
async function goToReviewStep() {
  // Wait for stepper to appear (buttons 1–7)
  const stepBtn = await waitFor(() =>
    screen.getAllByRole('button').find((b) => b.textContent.trim() === '7')
  );
  fireEvent.click(stepBtn);
}

beforeEach(() => {
  // Tests assert on default English copy.
  i18n.changeLanguage('en');
});

test('Request Review is enabled when no gate report exists', async () => {
  renderEditor();
  await goToReviewStep();
  await waitFor(() => screen.getByText('Request Review'));
  const btn = screen.getByText('Request Review');
  expect(btn).not.toBeDisabled();
});

test('Request Review is disabled and hint shown after a blocked gate report', async () => {
  renderEditor();
  await goToReviewStep();
  const runBtn = await waitFor(() => screen.getByRole('button', { name: /run gate check/i }));

  fireEvent.click(runBtn);
  expect(gateCheck).toHaveBeenCalledWith('bp-1');

  await waitFor(() => screen.getByText('Fix failing gates before submitting'));
  expect(screen.getByText('Request Review').closest('button')).toBeDisabled();
  expect(screen.getByText('Fix failing gates before submitting')).toBeInTheDocument();
});
