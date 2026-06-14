/**
 * Tests for the "+ Add dimension" control in the Blueprint editor's
 * Dimension priorities view (QuickBlueprintEdit).
 */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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

// Blueprint with only D1-CE and D2-AR — all other dims are absent.
const BP_TWO_DIMS = {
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
    { dimension_id: 'D1-CE', weight: 1.5, required: true, excluded: false, target_level: null, rationale: '' },
    { dimension_id: 'D2-AR', weight: 1, required: true, excluded: false, target_level: null, rationale: '' },
  ],
};

function setupGet() {
  mockGet.mockImplementation((url) => {
    if (String(url).includes('/latest-session-form')) {
      return Promise.resolve({ data: { session_form_id: 'sf-existing', base_form_id: 'form-9' } });
    }
    if (String(url).includes('/length-estimate')) {
      return Promise.resolve({ data: { item_count: 40, duration_minutes: 45, domains: ['D1'] } });
    }
    return Promise.resolve({ data: BP_TWO_DIMS });
  });
  mockPost.mockImplementation((url) => {
    if (String(url).includes('/length-estimate')) {
      return Promise.resolve({ data: { total_items: 40, total_minutes: 45, domains: ['D1', 'D2'] } });
    }
    return Promise.resolve({ data: { id: 'sf-new' } });
  });
}

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <Routes>
        <Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} />
        <Route path="/admin/blueprints" element={<div>BLUEPRINT LIST</div>} />
        <Route path="/admin/blueprints/:id/advanced" element={<div>ADVANCED EDITOR</div>} />
        <Route path="/admin/session-forms/:id" element={<div>SESSION FORM EDITOR</div>} />
        <Route path="/admin/sessions" element={<div>SESSIONS</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('QuickBlueprintEdit add-dimension control', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPut.mockReset();
    i18n.changeLanguage('en');
  });

  it('offers only absent dimensions and adds the chosen one', async () => {
    setupGet();
    renderEdit();

    // Wait for the component to load and render the add-dimension select
    await waitFor(() => expect(screen.getByTestId('qbe-add-dimension')).toBeInTheDocument());

    const trigger = screen.getByTestId('qbe-add-dimension');

    // Open the custom dark-glass dropdown.
    fireEvent.click(trigger);
    const listbox = await screen.findByRole('listbox');

    // A present dim (D1-CE) is NOT offered; an absent dim (D3-PU) IS.
    expect(within(listbox).queryByRole('option', { name: /D1-CE/ })).toBeNull();
    const opt = within(listbox).getByRole('option', { name: /D3-PU/ });
    expect(opt).toBeInTheDocument();

    // Choosing it adds the dimension and closes the dropdown.
    fireEvent.click(opt);
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    await waitFor(() => expect(screen.getByText('D3-PU')).toBeInTheDocument());
  });
});
