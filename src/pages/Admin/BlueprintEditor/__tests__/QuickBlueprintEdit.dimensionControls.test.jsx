/**
 * Each dimension row has two separate settings: the slider is the WEIGHT
 * (0-5, how much the dimension counts) and the 1-5 buttons are the TARGET
 * LEVEL. They are saved as different fields, so they must not move each other,
 * and one row must never change another.
 */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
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
    { dimension_id: 'D1-CE', weight: 1.5, required: true, excluded: false, target_level: null, rationale: '' },
    { dimension_id: 'D2-AR', weight: 4.6, required: true, excluded: false, target_level: 1, rationale: '' },
    { dimension_id: 'D3-PU', weight: 3, required: false, excluded: false, target_level: 4, rationale: '' },
  ],
};

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPut.mockReset();
  mockGet.mockImplementation((url) => {
    const u = String(url);
    if (u.includes('/latest-session-form')) return Promise.resolve({ data: { session_form_id: null } });
    if (u.includes('/usage')) return Promise.resolve({ data: { in_use: false, assigned_count: 0 } });
    if (u.includes('/length-estimate')) return Promise.resolve({ data: { item_count: 40, duration_minutes: 45, domains: [] } });
    return Promise.resolve({ data: structuredClone(BP) });
  });
  mockPost.mockResolvedValue({ data: { total_items: 40, total_minutes: 45, domains: [] } });
  mockPut.mockResolvedValue({ data: { id: 'bp-1' } });
});
afterEach(() => i18n.changeLanguage('en'));

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <Routes>
        <Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} />
      </Routes>
    </MemoryRouter>,
  );
}

const header = () => within(document.querySelector(".qbe-dim--head"));
const rowOf = (id) => screen.getByText(id).closest('.qbe-dim');
const sliderOf = (id) => within(rowOf(id)).getByRole('slider');
/** Label of the pressed target button: '—' for unset, else '1'..'5'. */
const targetOf = (id) =>
  within(rowOf(id)).getAllByRole('button', { pressed: true })
    .map((b) => b.textContent)
    .filter((txt) => /^(—|[1-5])$/.test(txt));
const levelButton = (id, label) => within(rowOf(id)).getByRole('button', { name: label });

const snapshot = () =>
  Object.fromEntries(BP.dimensions.map(({ dimension_id: id }) => [id, { weight: sliderOf(id).value, target: targetOf(id) }]));

async function loaded() {
  renderEdit();
  await screen.findByText('D3-PU');
}

describe('QuickBlueprintEdit dimension weight and target level', () => {
  it('labels the two columns so they read as separate settings', async () => {
    await loaded();
    expect(header().getByText('Weight (0–5)')).toBeInTheDocument();
    expect(header().getByText('Target level')).toBeInTheDocument();
  });

  it('labels the columns in Arabic', async () => {
    await i18n.changeLanguage('ar');
    await loaded();
    expect(header().getByText('الوزن (0–5)')).toBeInTheDocument();
    expect(header().getByText('مستوى الهدف')).toBeInTheDocument();
  });

  it('shows the saved weight and target level of every dimension', async () => {
    await loaded();
    expect(snapshot()).toEqual({
      'D1-CE': { weight: '1.5', target: ['—'] },
      'D2-AR': { weight: '4.6', target: ['1'] },
      'D3-PU': { weight: '3', target: ['4'] },
    });
  });

  it('each target button selects only that level and leaves weights and other rows alone', async () => {
    await loaded();
    for (const label of ['1', '2', '3', '4', '5', '—']) {
      fireEvent.click(levelButton('D2-AR', label));
      expect(snapshot()).toEqual({
        'D1-CE': { weight: '1.5', target: ['—'] },
        'D2-AR': { weight: '4.6', target: [label] },
        'D3-PU': { weight: '3', target: ['4'] },
      });
    }
  });

  it('moving a slider changes only that row\'s weight', async () => {
    await loaded();
    for (const w of ['0', '2.3', '5']) {
      fireEvent.change(sliderOf('D1-CE'), { target: { value: w } });
      expect(snapshot()).toEqual({
        'D1-CE': { weight: w, target: ['—'] },
        'D2-AR': { weight: '4.6', target: ['1'] },
        'D3-PU': { weight: '3', target: ['4'] },
      });
    }
  });

  it('saves both edited values for each dimension', async () => {
    await loaded();
    fireEvent.change(sliderOf('D1-CE'), { target: { value: '2.5' } });
    fireEvent.click(levelButton('D1-CE', '5'));
    fireEvent.click(levelButton('D3-PU', '—'));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(mockPut).toHaveBeenCalled());
    const dims = Object.fromEntries(
      mockPut.mock.calls[0][1].dimensions.map((d) => [d.dimension_id, [d.weight, d.target_level]]),
    );
    expect(dims).toEqual({ 'D1-CE': [2.5, 5], 'D2-AR': [4.6, 1], 'D3-PU': [3, null] });
  });

  it('starts a newly added dimension with no target level', async () => {
    await loaded();
    fireEvent.click(screen.getByTestId('qbe-add-dimension'));
    const listbox = await screen.findByRole('listbox');
    fireEvent.click(within(listbox).getAllByRole('option')[0]);
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());

    const rows = [...document.querySelectorAll('.qbe-dim:not(.qbe-dim--head)')];
    expect(rows).toHaveLength(4);
    const added = rows.find((r) => !['D1-CE', 'D2-AR', 'D3-PU'].some((id) => r.textContent.includes(id)));
    expect(within(added).getByRole('button', { name: '—' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(added).queryByText(/set:/)).toBeNull();
  });
});
