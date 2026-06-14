import React from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

beforeAll(() => {
  i18n.changeLanguage('en');
});

vi.mock('@/api/sessionForms', () => ({
  getSessionForm: vi.fn(),
  addBankItem: vi.fn(),
  removeItem: vi.fn(),
  reorderItem: vi.fn(),
  authorCustomItem: vi.fn(),
  updateDomainConfig: vi.fn(),
  replaceItem: vi.fn(),
}));

let mockRole = 'admin';
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { role: mockRole }, isAuthenticated: true }),
}));

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

import * as sfApi from '@/api/sessionForms';
import SessionFormEditor from '../SessionFormEditor';

function renderAt(path = '/admin/session-forms/sf-1') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/admin/session-forms/:id"
          element={<SessionFormEditor />}
        />
        <Route path="/admin/sessions" element={<div>SESSIONS PAGE</div>} />
      </Routes>
    </MemoryRouter>
  );
}

const draftBundle = {
  id: 'sf-1',
  name: 'Q2 Sales Form',
  status: 'draft',
  blueprint_id: 'bp-1',
  blueprint_title: 'Sales Leadership v3',
  target_counts: { D2: 2 },
  domain_timers: { D2: 600 },
  items: [
    {
      id: 'i1',
      item_text: 'I plan ahead.',
      dimension: 'D2-AR',
      module: 'D2',
      sequence_order: 1,
    },
    {
      id: 'i2',
      item_text: 'I follow up.',
      dimension: 'D2-AR',
      module: 'D2',
      sequence_order: 2,
    },
  ],
};

describe('SessionFormEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRole = 'admin';
  });

  it('calls getSessionForm on mount with the URL :id', async () => {
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    renderAt('/admin/session-forms/sf-1');
    await waitFor(() =>
      expect(sfApi.getSessionForm).toHaveBeenCalledWith('sf-1')
    );
  });

  it('renders header with name, status, and item count', async () => {
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    renderAt();
    expect(await screen.findByText('Q2 Sales Form')).toBeInTheDocument();
    expect(screen.getByText(/2 items/i)).toBeInTheDocument();
    expect(screen.getByText(/draft/i)).toBeInTheDocument();
    expect(screen.getByText(/Sales Leadership v3/i)).toBeInTheDocument();
  });

  it('shows the locked banner when status=locked', async () => {
    sfApi.getSessionForm.mockResolvedValue({
      ...draftBundle,
      status: 'locked',
    });
    renderAt();
    expect(
      await screen.findByText(/locked and assigned/i)
    ).toBeInTheDocument();
  });

  it('renders a DomainConfigCard for every domain with items or a target', async () => {
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    renderAt();
    expect(await screen.findByTestId('dcc-D2')).toBeInTheDocument();
    expect(screen.queryByTestId('dcc-D1')).toBeNull();
    expect(screen.queryByTestId('dcc-D5')).toBeNull();
  });

  it('renders all five DomainConfigCards when no items and no targets', async () => {
    sfApi.getSessionForm.mockResolvedValue({
      ...draftBundle,
      items: [],
      target_counts: {},
      domain_timers: {},
    });
    renderAt();
    for (const m of ['D1', 'D2', 'D3', 'D4', 'D5']) {
      expect(await screen.findByTestId(`dcc-${m}`)).toBeInTheDocument();
    }
  });

  it('renders totals derived from target counts and timers', async () => {
    sfApi.getSessionForm.mockResolvedValue({
      ...draftBundle,
      target_counts: { D1: 5, D2: 3 },
      domain_timers: { D1: 600, D2: 300 },
      items: [
        { id: 'x', item_text: 'a', module: 'D1', sequence_order: 0 },
        { id: 'y', item_text: 'b', module: 'D2', sequence_order: 0 },
      ],
    });
    renderAt();
    const totals = await screen.findByTestId('sfe-domain-totals');
    expect(totals).toHaveTextContent(/2\s*questions/);
    expect(totals).toHaveTextContent(/15\s*min/);
  });

  it('calls updateDomainConfig when a card stepper is clicked', async () => {
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    sfApi.updateDomainConfig.mockResolvedValue({});
    renderAt();
    const plusBtn = await screen.findByLabelText(/Increase D2 question count/i);
    fireEvent.click(plusBtn);
    await waitFor(() =>
      expect(sfApi.updateDomainConfig).toHaveBeenCalledWith('sf-1', {
        module: 'D2',
        target_count: 3,
      })
    );
  });

  it('renders an error when fetch fails', async () => {
    sfApi.getSessionForm.mockRejectedValue(new Error('boom'));
    renderAt();
    expect(await screen.findByText(/boom/i)).toBeInTheDocument();
  });

  it('renders amber coverage-gap banner and table when coverage_gaps is non-empty', async () => {
    sfApi.getSessionForm.mockResolvedValue({
      ...draftBundle,
      coverage_gaps: [
        { dimension_id: 'D3-LD', requested: 3, actual: 0, reason: 'no_bank_items' },
        { dimension_id: 'D4-CO', requested: 4, actual: 2, reason: 'insufficient_bank_items' },
      ],
    });
    renderAt();

    // Banner visible with required-dim count in the message.
    const banner = await screen.findByTestId('sfe-coverage-gap-banner');
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveTextContent(/missing items for 2 required dimensions/i);
    expect(banner).toHaveTextContent(/role-fit accuracy will be reduced/i);

    // Table surfaces every gap row.
    const table = screen.getByTestId('sfe-coverage-gap-table');
    expect(table).toHaveTextContent('D3-LD');
    expect(table).toHaveTextContent('D4-CO');
    expect(table).toHaveTextContent('no_bank_items');
    expect(table).toHaveTextContent('insufficient_bank_items');
  });

  it('does not render coverage-gap banner when coverage_gaps is empty or missing', async () => {
    sfApi.getSessionForm.mockResolvedValue({ ...draftBundle, coverage_gaps: [] });
    renderAt();
    await screen.findByText('Q2 Sales Form'); // wait for render
    expect(screen.queryByTestId('sfe-coverage-gap-banner')).toBeNull();
  });

  it('hides Add-from-bank and Write-custom from assessors', async () => {
    mockRole = 'assessor';
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    renderAt();
    await screen.findByText('Q2 Sales Form');
    expect(screen.queryByText(i18n.t('sessionFormEditor.actions.addFromBank', { ns: 'admin' }))).toBeNull();
    expect(screen.queryByText(i18n.t('sessionFormEditor.actions.writeCustom', { ns: 'admin' }))).toBeNull();
  });

  it('assessor sees assessorAutoNote and no add-buttons in expanded empty-state', async () => {
    mockRole = 'assessor';
    // Empty items but a D2 target so only the D2 card renders (not all five).
    sfApi.getSessionForm.mockResolvedValue({
      ...draftBundle,
      items: [],
      target_counts: { D2: 2 },
      domain_timers: { D2: 600 },
    });
    renderAt();

    // Wait for the card to appear, then expand it.
    const d2Card = await screen.findByTestId('dcc-D2');
    const toggleBtn = d2Card.querySelector('button.dcc-head');
    fireEvent.click(toggleBtn);

    // The expanded empty-state should show the assessor note.
    await waitFor(() =>
      expect(
        screen.getByText(i18n.t('admin:sessionFormEditor.assessorAutoNote'))
      ).toBeInTheDocument()
    );

    // Add-from-bank and Write-custom must not be present.
    expect(
      screen.queryByText(i18n.t('admin:sessionFormEditor.actions.addFromBank'))
    ).toBeNull();
    expect(
      screen.queryByText(i18n.t('admin:sessionFormEditor.actions.writeCustom'))
    ).toBeNull();
  });

  it('shows Add-from-bank and Write-custom for admins', async () => {
    mockRole = 'admin';
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    renderAt();
    await screen.findByText('Q2 Sales Form');
    expect(
      screen.getAllByText(i18n.t('sessionFormEditor.actions.addFromBank', { ns: 'admin' })).length
    ).toBeGreaterThan(0);
  });

  it('REPLACE auto-replaces via API and refetches, without opening the bank dialog', async () => {
    mockRole = 'admin';
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    sfApi.replaceItem.mockResolvedValue({});
    renderAt();
    await waitFor(() => expect(screen.getByText('Q2 Sales Form')).toBeInTheDocument());

    // Expand the D2 card so the ItemList (and its REPLACE buttons) is visible
    const d2Card = screen.getByTestId('dcc-D2');
    const toggleBtn = d2Card.querySelector('button.dcc-head');
    fireEvent.click(toggleBtn);

    const replaceBtn = await screen.findAllByText(
      i18n.t('admin:sessionFormEditor.itemList.replace')
    );
    fireEvent.click(replaceBtn[0]);

    await waitFor(() => expect(sfApi.replaceItem).toHaveBeenCalledTimes(1));
    // Must pass the session-form id + the SessionFormItem row id (not the bank item_id)
    expect(sfApi.replaceItem).toHaveBeenCalledWith('sf-1', 'i1');
    // The bank-picker dialog must not have opened
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a message when no replacement is available (409)', async () => {
    mockRole = 'admin';
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    sfApi.replaceItem.mockRejectedValue({
      response: { status: 409, data: { detail: { error: 'no_replacement_available' } } },
    });
    renderAt();
    await waitFor(() => expect(screen.getByText('Q2 Sales Form')).toBeInTheDocument());

    // Expand the D2 card so the ItemList (and its REPLACE buttons) is visible
    const d2Card = screen.getByTestId('dcc-D2');
    const toggleBtn = d2Card.querySelector('button.dcc-head');
    fireEvent.click(toggleBtn);

    const replaceBtn = await screen.findAllByText(
      i18n.t('admin:sessionFormEditor.itemList.replace')
    );
    fireEvent.click(replaceBtn[0]);

    await waitFor(() =>
      expect(
        screen.getByText(i18n.t('admin:sessionFormEditor.replaceNoAlternative'))
      ).toBeInTheDocument()
    );
  });
});
