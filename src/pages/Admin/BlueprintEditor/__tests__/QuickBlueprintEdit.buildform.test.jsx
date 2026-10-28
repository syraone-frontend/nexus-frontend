/**
 * QuickBlueprintEdit — owner-driven "Generate assessment form" flow.
 *
 * An assessor's finalized intake leaves a DRAFT with no SessionForm; the old card
 * showed only an "approve to assign" hint, a dead end for the owner. Now the owner
 * can build the form in place (POST /blueprints/:id/build-form). Once a form
 * exists, the card switches to Assign + Customize. An honest 422 (no eligible
 * items) surfaces as an error, not a silent empty assessment.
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
import { toast } from '@/store/toastStore';

const BP = {
  id: 'bp-1',
  role_title: 'Platform Engineer',
  role_level: 'Manager',
  job_family: 'Engineering',
  critical_outcomes: [],
  critical_tasks: [],
  context_flags: {},
  blueprint_quality_score: 0.88,
  approval_status: 'draft',
  dimensions: [
    { dimension_id: 'D1-CE', weight: 3.7, required: true, excluded: false, target_level: null, rationale: '' },
  ],
};

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}{loc.search}</div>;
}

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <LocationProbe />
      <Routes>
        <Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} />
        <Route path="/admin/blueprints" element={<div>BLUEPRINT LIST</div>} />
        <Route path="/admin/session-forms/:id" element={<div>SESSION FORM EDITOR</div>} />
        <Route path="/admin/sessions" element={<div>SESSIONS</div>} />
      </Routes>
    </MemoryRouter>
  );
}

// latestSessionForm: pass `404` to reject (no form), or an object for a 200.
function setupGet(latestSessionForm) {
  mockGet.mockImplementation((url) => {
    if (String(url).includes('/latest-session-form')) {
      if (latestSessionForm === 404) {
        return Promise.reject({ response: { status: 404, data: { detail: 'No assessment form exists for this blueprint yet.' } } });
      }
      return Promise.resolve({ data: latestSessionForm });
    }
    if (String(url).includes('/length-estimate')) {
      return Promise.resolve({ data: { item_count: 40, duration_minutes: 45, domains: ['D1'] } });
    }
    return Promise.resolve({ data: BP });
  });
}

describe('QuickBlueprintEdit build-form flow', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
    toast.success.mockReset();
    toast.error.mockReset();
    toast.warning.mockReset();
    i18n.changeLanguage('en');
  });

  test('no form yet: shows Generate, and building it reveals Assign', async () => {
    setupGet(404);
    mockPost.mockImplementation((url) => {
      if (String(url).includes('/length-estimate')) {
        return Promise.resolve({ data: { total_items: 40, total_minutes: 45, domains: ['D1'] } });
      }
      if (String(url).includes('/build-form')) {
        return Promise.resolve({ data: { session_form_id: 'sf-new', blueprint_id: 'bp-1', created: true } });
      }
      return Promise.resolve({ data: {} });
    });
    renderEdit();

    const genBtn = await screen.findByRole('button', { name: /generate assessment form/i });
    // A draft with no form must NOT offer Assign yet.
    expect(screen.queryByRole('button', { name: /assign to candidates/i })).not.toBeInTheDocument();

    fireEvent.click(genBtn);

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/build-form'),
    );
    // After the form is built, the card flips to Assign.
    await screen.findByRole('button', { name: /assign to candidates/i });
  });

  test('build-form 422 surfaces an honest error and stays on Generate', async () => {
    setupGet(404);
    mockPost.mockImplementation((url) => {
      if (String(url).includes('/length-estimate')) {
        return Promise.resolve({ data: { total_items: 40, total_minutes: 45, domains: ['D1'] } });
      }
      if (String(url).includes('/build-form')) {
        return Promise.reject({ response: { status: 422, data: { detail: 'No eligible items available for D3, D5.' } } });
      }
      return Promise.resolve({ data: {} });
    });
    renderEdit();

    const genBtn = await screen.findByRole('button', { name: /generate assessment form/i });
    fireEvent.click(genBtn);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith(
      'No eligible items available for D3, D5.',
      expect.anything(),
    );
    // No navigation, Assign never appears.
    expect(screen.queryByRole('button', { name: /assign to candidates/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('loc').textContent).toBe('/admin/blueprints/bp-1');
  });

  test('build-form 422 with a validation array toasts text, not the raw array', async () => {
    setupGet(404);
    mockPost.mockImplementation((url) => {
      if (String(url).includes('/length-estimate')) {
        return Promise.resolve({ data: { total_items: 40, total_minutes: 45, domains: ['D1'] } });
      }
      if (String(url).includes('/build-form')) {
        return Promise.reject({
          response: { status: 422, data: { detail: [{ loc: ['body', 'x'], msg: 'field required' }] } },
        });
      }
      return Promise.resolve({ data: {} });
    });
    renderEdit();

    fireEvent.click(await screen.findByRole('button', { name: /generate assessment form/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith('field required', expect.anything());
  });

  test('existing form: shows Assign + Customize, no Generate', async () => {
    setupGet({ session_form_id: 'sf-7', blueprint_id: 'bp-1' });
    renderEdit();

    const assignBtn = await screen.findByRole('button', { name: /assign to candidates/i });
    expect(screen.getByRole('button', { name: /customize the form/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /generate assessment form/i })).not.toBeInTheDocument();

    fireEvent.click(assignBtn);
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toContain('/admin/sessions'));
    const loc = screen.getByTestId('loc').textContent;
    expect(loc).toContain('session_form_id=sf-7');
    expect(loc).toContain('blueprint_id=bp-1');
  });
});
