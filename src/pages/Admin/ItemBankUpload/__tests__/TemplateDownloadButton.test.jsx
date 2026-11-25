import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import i18n from '@/i18n';

vi.mock('@/api/itemBanks', () => ({
  fetchItemBankTemplate: vi.fn(),
  ITEM_BANK_TEMPLATE_FILENAME: 'item_bank_template.csv',
}));
vi.mock('@/api/reports', () => ({ saveBlob: vi.fn() }));

import { fetchItemBankTemplate } from '@/api/itemBanks';
import { saveBlob } from '@/api/reports';
import TemplateDownloadButton from '../TemplateDownloadButton';

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
});

describe('TemplateDownloadButton', () => {
  test('downloads the template under its file name', async () => {
    const blob = new Blob(['a,b'], { type: 'text/csv' });
    fetchItemBankTemplate.mockResolvedValue(blob);
    render(<TemplateDownloadButton />);
    fireEvent.click(screen.getByTestId('item-bank-template-download'));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(blob, 'item_bank_template.csv'));
  });

  test('reports a failed download', async () => {
    fetchItemBankTemplate.mockRejectedValue({ response: { status: 403, data: { detail: 'Admins only' } } });
    render(<TemplateDownloadButton />);
    fireEvent.click(screen.getByTestId('item-bank-template-download'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Admins only');
    expect(saveBlob).not.toHaveBeenCalled();
  });
});
