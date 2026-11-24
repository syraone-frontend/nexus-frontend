/**
 * B8: removing an outcome line in the advanced editor must carry the
 * dimensions' positional addressed_demands along, so the PUT never sends an
 * index past the end of critical_outcomes (dev answers that with a 422).
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, beforeEach, test, expect } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/pages/Admin/Blueprints/GateReportPanel', () => ({ GateReportPanel: () => null }));
vi.mock('@/components/ValidityTierPill', () => ({ ValidityTierPill: () => null }));
vi.mock('@/api/blueprints', () => ({ gateCheck: vi.fn() }));

const BP = {
  id: 'bp-1',
  blueprint_code: 'TST-001',
  role_title: 'Test Role',
  role_level: 'IC',
  job_family: 'Engineering',
  critical_outcomes: ['O1', 'O2', 'O3'],
  critical_tasks: ['T1', 'T2'],
  evidence_sources: [],
  context_flags: { regulated: false, innovation_heavy: false, high_stakes: false, customer_facing: false },
  dimensions: [
    { dimension_id: 'D1-CE', weight: 1, target_level: 3, rationale: 'Core', excluded: false,
      addressed_demands: [{ source: 'outcome', index: 0 }, { source: 'outcome', index: 2 }, { source: 'task', index: 1 }] },
  ],
  excluded_dimensions: [],
  approval_status: 'draft',
};

vi.mock('@/lib/http', () => {
  const get = vi.fn().mockImplementation((url) => {
    if (url.includes('/reviewers')) return Promise.resolve({ data: [] });
    if (url.includes('/agreement')) return Promise.resolve({ data: null });
    return Promise.resolve({ data: BP });
  });
  const put = vi.fn().mockResolvedValue({ data: {} });
  return { translateError: (e) => e?.message || 'error', default: { get, put, defaults: { headers: { common: {} } } } };
});

import api from '@/lib/http';
import BlueprintEditor from '../BlueprintEditor';

function stepButton(n) {
  return screen.getAllByRole('button').find((b) => b.textContent.trim() === String(n));
}

beforeEach(() => {
  i18n.changeLanguage('en');
  vi.clearAllMocks();
});

test('deleting an outcome line re-indexes addressed_demands before saving', async () => {
  render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <Routes>
        <Route path="/admin/blueprints/:id" element={<BlueprintEditor />} />
        <Route path="/admin/blueprints" element={<div>list</div>} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() => expect(stepButton(7)).toBeTruthy());

  // Find the step that renders the outcomes textarea.
  let textarea = null;
  for (let n = 1; n <= 7 && !textarea; n += 1) {
    fireEvent.click(stepButton(n));
    textarea = await waitFor(() => screen.queryByDisplayValue(/O1\s+O2\s+O3/)).catch(() => null);
  }
  expect(textarea).toBeTruthy();
  fireEvent.change(textarea, { target: { value: 'O2\nO3' } }); // delete O1

  fireEvent.click(stepButton(7));
  fireEvent.click(await screen.findByRole('button', { name: /update/i }));

  await waitFor(() => expect(api.put).toHaveBeenCalled());
  const payload = api.put.mock.calls[0][1];
  expect(payload.critical_outcomes).toEqual(['O2', 'O3']);
  expect(payload.dimensions[0].addressed_demands).toEqual([
    { source: 'outcome', index: 1 },
    { source: 'task', index: 1 },
  ]);
});
