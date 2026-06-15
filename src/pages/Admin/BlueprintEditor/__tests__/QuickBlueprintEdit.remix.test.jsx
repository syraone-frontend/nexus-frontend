/**
 * Remix guard: saving a blueprint that has assigned candidates must NOT PUT
 * (which would mutate the assessment in place). It shows the Remix modal; on
 * confirm it POSTs /remix and navigates to the new version.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
vi.mock('@/lib/http', () => ({
  default: {
    get: (...a) => mockGet(...a),
    post: (...a) => mockPost(...a),
    put: (...a) => mockPut(...a),
  },
}));
vi.mock('@/store/toastStore', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import QuickBlueprintEdit from '../QuickBlueprintEdit';

const BP = {
  id: 'bp-1',
  role_title: 'Platform Engineer',
  role_level: 'Manager',
  job_family: 'Engineering',
  critical_outcomes: [],
  critical_tasks: [],
  context_flags: {},
  blueprint_quality_score: 0.88,
  approval_status: 'approved',
  dimensions: [
    { dimension_id: 'D1-CE', weight: 2.0, required: true, excluded: false, target_level: null, rationale: '' },
  ],
};

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <LocationProbe />
      <Routes>
        <Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} />
        <Route path="/admin/blueprints" element={<div>BLUEPRINT LIST</div>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockGet.mockReset(); mockPost.mockReset(); mockPut.mockReset();
  mockGet.mockImplementation((url) => {
    if (url === '/blueprints/bp-1') return Promise.resolve({ data: BP });
    if (url === '/blueprints/bp-1/usage') return Promise.resolve({ data: { assigned_count: 3, in_use: true } });
    if (url.includes('/length-estimate')) return Promise.resolve({ data: { items: 90, minutes: 60, domains: [] } });
    return Promise.resolve({ data: {} });
  });
  mockPost.mockImplementation((url) => {
    if (url === '/blueprints/bp-1/remix') return Promise.resolve({ data: { ...BP, id: 'bp-2' } });
    return Promise.resolve({ data: {} });
  });
});

test('saving an in-use blueprint shows the Remix modal and does not PUT', async () => {
  renderEdit();
  await screen.findByDisplayValue('Platform Engineer');
  fireEvent.click(screen.getByRole('button', { name: i18n.t('admin:blueprint.quickEdit.saveChanges') }));
  await screen.findByText(i18n.t('admin:blueprint.quickEdit.remixConfirm'));
  expect(mockPut).not.toHaveBeenCalled();
});

test('confirming Remix POSTs /remix and navigates to the new version', async () => {
  renderEdit();
  await screen.findByDisplayValue('Platform Engineer');
  fireEvent.click(screen.getByRole('button', { name: i18n.t('admin:blueprint.quickEdit.saveChanges') }));
  fireEvent.click(await screen.findByRole('button', { name: i18n.t('admin:blueprint.quickEdit.remixConfirm') }));
  await waitFor(() =>
    expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/remix', expect.any(Object)),
  );
  await waitFor(() =>
    expect(screen.getByTestId('loc').textContent).toBe('/admin/blueprints/bp-2'),
  );
});
