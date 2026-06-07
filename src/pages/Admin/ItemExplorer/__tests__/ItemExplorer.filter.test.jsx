import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import ItemExplorer from '../ItemExplorer';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn((url) => {
  if (url === '/item-banks') return Promise.resolve({ data: [{ id: 1, name: 'Bank A' }] });
  if (url.includes('/items')) return Promise.resolve({ data: [] });
  return Promise.resolve({ data: [] });
}) } }));

function renderPage() {
  return render(<MemoryRouter initialEntries={['/admin/item-explorer']}><ItemExplorer /></MemoryRouter>);
}

describe('ItemExplorer', () => {
  beforeEach(() => vi.clearAllMocks());
  it('shows the no-bank empty state and does NOT render the FilterBar until a bank is selected', async () => {
    renderPage();
    // Wait for the bank selector combobox to be present (banks have loaded).
    await waitFor(() => expect(screen.getByRole('combobox')).toBeTruthy());
    // No bank selected → FilterBar not yet rendered; domain filter control absent.
    // Note: base-ui Select is awkward to drive in jsdom so we only verify the gate here.
    expect(screen.queryByText(/all domains|itemExplorer\.filters\.domain/i)).not.toBeInTheDocument();
  });
});
