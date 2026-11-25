import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchItemBankTemplate, ITEM_BANK_TEMPLATE_FILENAME } from '@/api/itemBanks';
import { saveBlob } from '@/api/reports';
import { translateError } from '@/lib/http';

/** Download the item-bank CSV template (GET /item-banks/template, admin only). */
export default function TemplateDownloadButton() {
  const { t } = useTranslation('admin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true);
    setError('');
    try {
      saveBlob(await fetchItemBankTemplate(), ITEM_BANK_TEMPLATE_FILENAME);
    } catch (err) {
      setError(translateError(err) || t('w3Feed.itemBankTemplate.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        data-testid="item-bank-template-download"
        className="text-xs text-cyan-400 hover:text-cyan-300 underline disabled:opacity-50"
      >
        {busy ? t('w3Feed.itemBankTemplate.downloading') : t('w3Feed.itemBankTemplate.button')}
      </button>
      <p className="text-[11px] text-[var(--text-faint)]">{t('w3Feed.itemBankTemplate.hint')}</p>
      {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
