import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';
import ItemExplorer from '../ItemExplorer';

const ITEM = {
  id: 'i1',
  item_code: 'NEX-D1-001',
  domain_id: 'D1',
  domain_name: 'Character & Work Style',
  dimension_id: 'D1-IN',
  dimension_name: 'Integrity Orientation',
  method_family: 'cognitive_multiple_choice',
  item_text: 'Some item text',
  bank_state: 'active',
};

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/item-banks') return Promise.resolve({ data: [{ id: 'b1', name: 'Bank A' }] });
      if (url.includes('/items')) return Promise.resolve({ data: [ITEM] });
      return Promise.resolve({ data: [] });
    }),
  },
}));

function renderPage() {
  return render(<MemoryRouter initialEntries={['/admin/item-explorer']}><ItemExplorer /></MemoryRouter>);
}

describe('ItemExplorer item table field wiring', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('ar');
  });

  it('renders the dimension name and method as translated Arabic, and the domain as its short code — not the raw payload field names (which the table used to read from non-existent item.domain/item.dimension/item.method)', async () => {
    renderPage();
    const trigger = await screen.findByRole('combobox');
    fireEvent.click(trigger);
    const option = await screen.findByRole('option', { name: 'Bank A' });
    fireEvent.click(option);

    await waitFor(() => expect(screen.getByText('NEX-D1-001')).toBeInTheDocument());
    expect(screen.getByText('D1')).toBeInTheDocument();
    expect(screen.getByText('النزاهة')).toBeInTheDocument();
    expect(screen.getByText('اختيار من متعدد معرفي')).toBeInTheDocument();
    expect(screen.queryByText('Integrity Orientation')).not.toBeInTheDocument();
    expect(screen.queryByText('cognitive_multiple_choice')).not.toBeInTheDocument();
  });
});
