import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchItemBankTemplate, ITEM_BANK_TEMPLATE_FILENAME } from '@/api/itemBanks';
import { saveBlob } from '@/api/reports';
import { translateError } from '@/lib/http';
import * as sy from '../common/syStyles';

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
        className={`text-xs rtl:text-[13px] ${sy.LINK} disabled:opacity-45`}
      >
        {busy ? t('w3Feed.itemBankTemplate.downloading') : t('w3Feed.itemBankTemplate.button')}
      </button>
      <p className={sy.HINT}>{t('w3Feed.itemBankTemplate.hint')}</p>
      {error && <p role="alert" className={`text-xs rtl:text-[13px] ${sy.TEXT_ERR}`}>{error}</p>}
    </div>
  );
}
