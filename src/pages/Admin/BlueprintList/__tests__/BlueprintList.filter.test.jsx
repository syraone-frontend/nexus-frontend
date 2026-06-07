import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import BlueprintList from '../BlueprintList';

const ALL = [
  { id: '1', role_title: 'Senior PM', blueprint_code: 'SPM-01', role_level: 'Manager', approval_status: 'approved', blueprint_version: 1, dimensions: [] },
  { id: '2', role_title: 'Junior Dev', blueprint_code: 'JD-02', role_level: 'IC', approval_status: 'draft', blueprint_version: 1, dimensions: [] },
];
const getMock = vi.fn((url, config) => {
  if (url === '/blueprints') {
    const st = config?.params?.status;
    return Promise.resolve({ data: st ? ALL.filter((b) => b.approval_status === st) : ALL });
  }
  return Promise.resolve({ data: [] });
});
vi.mock('@/lib/http', () => ({ default: { get: (...a) => getMock(...a), post: vi.fn(), delete: vi.fn() } }));

function renderPage(entry = '/admin/blueprints') {
  return render(<MemoryRouter initialEntries={[entry]}><BlueprintList /></MemoryRouter>);
}

describe('BlueprintList filtering', () => {
  beforeEach(() => { getMock.mockClear(); });
  it('passes status from the URL to the server and shows only those rows', async () => {
    renderPage('/admin/blueprints?status=approved');
    await waitFor(() => expect(screen.getByText('Senior PM')).toBeInTheDocument());
    expect(screen.queryByText('Junior Dev')).not.toBeInTheDocument();
    // server was queried with the status param
    expect(getMock).toHaveBeenCalledWith('/blueprints', { params: { status: 'approved' } });
  });
  it('search filters client-side without re-querying the server', async () => {
    renderPage('/admin/blueprints');
    await waitFor(() => expect(screen.getByText('Senior PM')).toBeInTheDocument());
    const callsBefore = getMock.mock.calls.length;
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'junior' } });
    await waitFor(() => expect(screen.queryByText('Senior PM')).not.toBeInTheDocument());
    expect(screen.getByText('Junior Dev')).toBeInTheDocument();
    expect(getMock.mock.calls.length).toBe(callsBefore); // no extra server call for client-side search
  });
});
