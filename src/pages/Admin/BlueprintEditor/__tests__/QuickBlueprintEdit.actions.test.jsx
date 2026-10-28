/**
 * QuickBlueprintEdit header/readout actions + dimension weight slider.
 *
 * Audit fixes:
 *   F — "Customize the form" must open the SESSION-FORM editor (clone-from-blueprint
 *       flow), not duplicate "Switch to advanced editor".
 *   G — a Back control returns to the blueprints list.
 *   H — the dimension weight slider uses 0.1 precision so the slider thumb and the
 *       numeric readout agree (a 3.7 weight no longer snaps the slider to 3.5).
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      get: (...a) => mockGet(...a),
      post: (...a) => mockPost(...a),
      put: (...a) => mockPut(...a),
    },
  };
});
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
    // weight 3.7 is NOT on a 0.5 grid — the old step=0.5 slider mismatched the readout.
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
        <Route path="/admin/blueprints/:id/advanced" element={<div>ADVANCED EDITOR</div>} />
        <Route path="/admin/session-forms/:id" element={<div>SESSION FORM EDITOR</div>} />
        <Route path="/admin/sessions" element={<div>SESSIONS</div>} />
      </Routes>
    </MemoryRouter>
  );
}

function setupGet(latestSessionForm) {
  mockGet.mockImplementation((url) => {
    if (String(url).includes('/latest-session-form')) {
      return Promise.resolve({ data: latestSessionForm });
    }
    if (String(url).includes('/length-estimate')) {
      return Promise.resolve({ data: { item_count: 40, duration_minutes: 45, domains: ['D1'] } });
    }
    return Promise.resolve({ data: BP }); // GET /blueprints/:id
  });
}

describe('QuickBlueprintEdit actions', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
    toast.error.mockReset();
    toast.warning.mockReset();
    i18n.changeLanguage('en');
  });

  test('F: Customize the form reuses an existing session form and opens the form editor', async () => {
    setupGet({ session_form_id: 'sf-existing', base_form_id: 'form-9' });
    renderEdit();
    await screen.findByRole('button', { name: /customize the form/i });

    fireEvent.click(screen.getByRole('button', { name: /customize the form/i }));

    await screen.findByText('SESSION FORM EDITOR');
    expect(screen.getByTestId('loc').textContent).toBe('/admin/session-forms/sf-existing');
    // reused an existing form, did not clone (the estimate POST is unrelated)
    expect(mockPost).not.toHaveBeenCalledWith('/session-forms/', expect.anything());
  });

  // The "no form yet" path no longer routes through Customize — it is the
  // owner-driven "Generate assessment form" flow, covered end-to-end in
  // QuickBlueprintEdit.buildform.test.jsx.

  test('G: Back returns to the blueprints list', async () => {
    setupGet({ session_form_id: 'sf-existing' });
    renderEdit();
    await screen.findByRole('button', { name: /back to blueprints/i });

    fireEvent.click(screen.getByRole('button', { name: /back to blueprints/i }));

    await screen.findByText('BLUEPRINT LIST');
    expect(screen.getByTestId('loc').textContent).toBe('/admin/blueprints');
  });

  test('H: dimension weight slider uses 0.1 precision and matches the readout', async () => {
    setupGet({ session_form_id: 'sf-existing' });
    const { container } = renderEdit();
    await screen.findByRole('button', { name: /customize the form/i });

    const sliders = Array.from(container.querySelectorAll('input[type="range"]'));
    const weightSlider = sliders.find((s) => s.step === '0.1');
    expect(weightSlider).toBeTruthy(); // the weight slider must offer 0.1 precision
    expect(weightSlider.value).toBe('3.7'); // slider thumb agrees with the 3.7 readout
  });

  test('H: an unset decision slider is rendered as visibly unset (not a misleading 3)', async () => {
    setupGet({ session_form_id: 'sf-existing' });
    const { container } = renderEdit();
    await screen.findByRole('button', { name: /customize the form/i });

    // BP carries no decision_scope evidence → those sliders are unset (null).
    expect(container.querySelectorAll('.qbe-sld--unset').length).toBeGreaterThan(0);
  });
});

describe('QuickBlueprintEdit perfection fixes', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
    toast.error.mockReset();
    toast.warning.mockReset();
    // Estimate now POSTs in-flight dims; clone POSTs to /session-forms/.
    mockPost.mockImplementation((url) => {
      if (String(url).includes('/length-estimate')) {
        return Promise.resolve({ data: { total_items: 40, total_minutes: 45, domains: ['D1'] } });
      }
      return Promise.resolve({ data: { id: 'sf-new' } });
    });
    i18n.changeLanguage('en');
  });

  test('F3: dimension toggle is a true 3-state cycle that can reach Excluded', async () => {
    setupGet({ session_form_id: 'sf-existing' });
    const { container } = renderEdit();
    await screen.findByRole('button', { name: /customize the form/i });

    const tog = container.querySelector('.qbe-tog');
    expect(tog.textContent.trim()).toBe('required'); // D1-CE starts required
    fireEvent.click(tog);
    expect(tog.textContent.trim()).toBe('excluded'); // required → EXCLUDED (was unreachable)
    fireEvent.click(tog);
    expect(tog.textContent.trim()).toBe('included'); // excluded → included
    fireEvent.click(tog);
    expect(tog.textContent.trim()).toBe('required'); // included → required
  });

  test('F1: saving a non-draft blueprint follows the new version id', async () => {
    const approved = { ...BP, approval_status: 'approved' };
    mockGet.mockImplementation((url) => {
      if (String(url).includes('/latest-session-form')) return Promise.resolve({ data: {} });
      return Promise.resolve({ data: approved });
    });
    mockPut.mockResolvedValue({ data: { id: 'bp-2', approval_status: 'draft' } });
    renderEdit();
    await screen.findByRole('button', { name: /save changes/i });

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(screen.getByTestId('loc').textContent).toBe('/admin/blueprints/bp-2'),
    );
  });

  test('F9: editing a dimension previews the length from the PENDING dims (POST)', async () => {
    setupGet({ session_form_id: 'sf-existing' });
    const { container } = renderEdit();
    await screen.findByRole('button', { name: /customize the form/i });

    const weight = Array.from(container.querySelectorAll('input[type="range"]')).find((s) => s.step === '0.1');
    fireEvent.change(weight, { target: { value: '2' } });

    await waitFor(
      () =>
        expect(mockPost).toHaveBeenCalledWith(
          expect.stringContaining('/length-estimate'),
          expect.objectContaining({
            dimensions: expect.arrayContaining([
              expect.objectContaining({ dimension_id: 'D1-CE', weight: 2 }),
            ]),
          }),
        ),
      { timeout: 1500 },
    );
  });

  test('Assign: approved blueprint shows Assign and routes to Sessions with the form', async () => {
    const approved = { ...BP, approval_status: 'approved' };
    mockGet.mockImplementation((url) => {
      if (String(url).includes('/latest-session-form')) {
        return Promise.resolve({ data: { session_form_id: 'sf-9', blueprint_id: 'bp-1' } });
      }
      return Promise.resolve({ data: approved });
    });
    renderEdit();
    const assignBtn = await screen.findByRole('button', { name: /assign to candidates/i });

    fireEvent.click(assignBtn);

    await waitFor(() => expect(screen.getByTestId('loc').textContent).toContain('/admin/sessions'));
    const loc = screen.getByTestId('loc').textContent;
    expect(loc).toContain('session_form_id=sf-9');
    expect(loc).toContain('blueprint_id=bp-1');
  });

  test('Assign: a draft with no form shows Generate (owner-finishable), not Assign', async () => {
    // A finalized draft has no SessionForm yet. The owner builds it in place via
    // "Generate assessment form" — assignment unlocks once a form exists.
    mockGet.mockImplementation((url) => {
      if (String(url).includes('/latest-session-form')) {
        return Promise.reject({ response: { status: 404, data: { detail: 'No assessment form exists for this blueprint yet.' } } });
      }
      if (String(url).includes('/length-estimate')) {
        return Promise.resolve({ data: { item_count: 40, duration_minutes: 45, domains: ['D1'] } });
      }
      return Promise.resolve({ data: BP }); // draft
    });
    renderEdit();
    await screen.findByRole('button', { name: /generate assessment form/i });

    expect(screen.queryByRole('button', { name: /assign to candidates/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /customize the form/i })).not.toBeInTheDocument();
  });

  test('F8: navigating away with unsaved edits prompts and can be cancelled', async () => {
    const confirmSpy = confirmDialog.mockResolvedValue(false);
    setupGet({ session_form_id: 'sf-existing' });
    renderEdit();
    const titleInput = await screen.findByDisplayValue('Platform Engineer');

    fireEvent.change(titleInput, { target: { value: 'Platform Engineer 2' } });
    fireEvent.click(screen.getByRole('button', { name: /back to blueprints/i }));

    await waitFor(() => expect(confirmSpy).toHaveBeenCalled());
    // declined → stayed on the editor
    expect(screen.getByTestId('loc').textContent).toBe('/admin/blueprints/bp-1');
    confirmSpy.mockReset();
  });

  test('F8: confirming the unsaved-edits prompt leaves the editor', async () => {
    confirmDialog.mockResolvedValue(true);
    setupGet({ session_form_id: 'sf-existing' });
    renderEdit();
    const titleInput = await screen.findByDisplayValue('Platform Engineer');

    fireEvent.change(titleInput, { target: { value: 'Platform Engineer 2' } });
    fireEvent.click(screen.getByRole('button', { name: /back to blueprints/i }));

    await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('/admin/blueprints'));
    confirmDialog.mockReset();
  });

  test('F: save failure uses translateError (error_code wins over raw detail)', async () => {
    // Verify that save uses translateError (not raw detail) when an error_code is present.
    i18n.addResourceBundle(
      'en',
      'errors',
      { VALIDATION_ERROR: 'TRANSLATED VALIDATION_ERROR' },
      true,
      true,
    );
    setupGet({ session_form_id: 'sf-existing' });
    mockPut.mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          detail: 'raw validation message',
          error_code: 'VALIDATION_ERROR',
        },
      },
    });
    renderEdit();
    await screen.findByRole('button', { name: /save changes/i });

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    // The toast text is the i18n mapping of the error_code, NOT the raw backend detail.
    expect(toast.error).toHaveBeenCalledWith(
      'TRANSLATED VALIDATION_ERROR',
      expect.objectContaining({ title: expect.any(String) }),
    );
    expect(toast.error).not.toHaveBeenCalledWith(
      expect.stringContaining('raw validation message'),
      expect.anything(),
    );
  });

  test('F: save failure falls back to status message when no error_code is present', async () => {
    setupGet({ session_form_id: 'sf-existing' });
    mockPut.mockRejectedValueOnce({
      response: { status: 500, data: { detail: 'Internal server error.' } },
    });
    renderEdit();
    await screen.findByRole('button', { name: /save changes/i });

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    // Falls back gracefully (STATUS.500 or the detail when no code registered).
    expect(toast.error).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ title: expect.any(String) }),
    );
  });
});
