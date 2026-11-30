import { useTranslation } from 'react-i18next';
import { localizeItemToArabic } from '@/lib/localizeItem';
import LikertItem from './LikertItem';
import ContextualSelfReportItem from './ContextualSelfReportItem';
import ForcedChoiceItem from './ForcedChoiceItem';
import CognitiveMCQItem from './CognitiveMCQItem';
import SJTItem from './SJTItem';

export default function ItemRenderer({ item, value, onChange }) {
  const { t, i18n } = useTranslation('assessment');

  // Serve the item in Arabic when the page is Arabic AND the item carries an
  // Arabic translation; otherwise fall back to English. The content direction
  // follows what we actually render: Arabic content → RTL; an untranslated
  // (English) item on an Arabic page → force LTR so it stays readable.
  const pageLang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
  const wantArabic = pageLang === 'ar' && !!item?.item_text_ar;
  const displayItem = wantArabic ? localizeItemToArabic(item) : item;
  const itemDir = wantArabic ? 'rtl' : (pageLang === 'ar' ? 'ltr' : undefined);

  let body;
  switch (displayItem.method_family) {
    case 'likert':
      body = <LikertItem item={displayItem} value={value} onChange={onChange} />;
      break;
    case 'contextual_self_report':
      body = <ContextualSelfReportItem item={displayItem} value={value} onChange={onChange} />;
      break;
    case 'forced_choice':
      body = <ForcedChoiceItem item={displayItem} value={value} onChange={onChange} />;
      break;
    case 'cognitive_multiple_choice':
      body = <CognitiveMCQItem item={displayItem} value={value} onChange={onChange} />;
      break;
    case 'sjt':
      body = <SJTItem item={displayItem} value={value} onChange={onChange} />;
      break;
    default:
      body = (
        <div className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_8%,transparent)] p-4 text-sm font-semibold text-[var(--sy-bad)]">
          {t('items.unknownType', { family: displayItem.method_family })}
        </div>
      );
  }

  return <div dir={itemDir || undefined}>{body}</div>;
}
