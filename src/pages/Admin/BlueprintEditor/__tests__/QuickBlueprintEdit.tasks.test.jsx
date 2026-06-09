/**
 * QuickBlueprintEdit critical_tasks handling (audit fix #13).
 *
 * critical_tasks arrive as {name, importance} objects. The old textarea joined
 * them with `\n`, rendering "[object Object]" and corrupting them to strings on
 * save. The editor must show task names and round-trip {name, importance}.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

const mockGet = vi.fn();
const mockPut = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => mockGet(...a), put: (...a) => mockPut(...a) },
}));
vi.mock('@/store/toastStore', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import QuickBlueprintEdit from '../QuickBlueprintEdit';

const BP = {
  id: 'bp-1',
  role_title: 'Senior Platform Engineer',
  role_level: 'Manager',
  job_family: 'Engineering',
  critical_outcomes: ['99.95% uptime'],
  critical_tasks: [
    { name: 'Design K8s platform', importance: 5 },
    { name: 'Build CI/CD', importance: 4 },
  ],
  context_flags: {},
};

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <Routes>
        <Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('QuickBlueprintEdit critical_tasks', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPut.mockReset();
    mockGet.mockResolvedValue({ data: BP });
    mockPut.mockResolvedValue({ data: BP });
    i18n.changeLanguage('en');
  });

  test('renders structured task names, never [object Object]', async () => {
    renderEdit();
    expect(await screen.findByDisplayValue('Design K8s platform')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Build CI/CD')).toBeInTheDocument();
    expect(screen.queryByDisplayValue(/object Object/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[object Object\]/)).not.toBeInTheDocument();
  });

  test('saving round-trips critical_tasks as {name, importance} objects', async () => {
    renderEdit();
    await screen.findByDisplayValue('Design K8s platform');
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(mockPut).toHaveBeenCalled());
    const body = mockPut.mock.calls[0][1];
    expect(body.critical_tasks).toEqual([
      { name: 'Design K8s platform', importance: 5 },
      { name: 'Build CI/CD', importance: 4 },
    ]);
  });
});
