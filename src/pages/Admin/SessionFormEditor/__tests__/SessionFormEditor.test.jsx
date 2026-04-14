import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('@/api/sessionForms', () => ({
  getSessionForm: vi.fn(),
  addBankItem: vi.fn(),
  removeItem: vi.fn(),
  reorderItem: vi.fn(),
  authorCustomItem: vi.fn(),
}));

vi.mock('@/services/api', () => ({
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

  it('renders only tabs that have items', async () => {
    sfApi.getSessionForm.mockResolvedValue(draftBundle);
    renderAt();
    expect(await screen.findByRole('tab', { name: /D2 \(2\)/ })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /D1/ })).toBeNull();
    expect(screen.queryByRole('tab', { name: /D5/ })).toBeNull();
  });

  it('renders empty state when bundle has no items', async () => {
    sfApi.getSessionForm.mockResolvedValue({ ...draftBundle, items: [] });
    renderAt();
    expect(await screen.findByText(/No items yet/i)).toBeInTheDocument();
  });

  it('renders an error when fetch fails', async () => {
    sfApi.getSessionForm.mockRejectedValue(new Error('boom'));
    renderAt();
    expect(await screen.findByText(/boom/i)).toBeInTheDocument();
  });
});
