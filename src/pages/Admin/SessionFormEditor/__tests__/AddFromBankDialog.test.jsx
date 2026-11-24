import React from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import i18n from '@/i18n';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));
vi.mock('@/lib/http', () => ({ default: { get: getMock } }));

import AddFromBankDialog from '../AddFromBankDialog';

beforeAll(() => {
  i18n.changeLanguage('en');
});

describe('<AddFromBankDialog />', () => {
  it('reads banks from the paginated /item-banks response and loads the first bank', async () => {
    getMock.mockImplementation((url) => {
      if (url === '/item-banks') {
        return Promise.resolve({
          data: { banks: [{ id: 'b-new', name: 'Newest bank' }, { id: 'b-old', name: 'Old bank' }], total: 2, page: 1, limit: 500, pages: 1 },
        });
      }
      return Promise.resolve({ data: [] });
    });
    render(<AddFromBankDialog open defaultModule="D1" onClose={() => {}} onAdd={() => {}} />);
    expect(await screen.findByText('Newest bank')).toBeTruthy();
    expect(screen.getByText('Old bank')).toBeTruthy();
    await waitFor(() => expect(getMock).toHaveBeenCalledWith(expect.stringContaining('/item-banks/b-new/items?')));
  });
});
