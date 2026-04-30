import { useTranslation } from 'react-i18next';
import LikertItem from './LikertItem';
import ContextualSelfReportItem from './ContextualSelfReportItem';
import ForcedChoiceItem from './ForcedChoiceItem';
import CognitiveMCQItem from './CognitiveMCQItem';
import SJTItem from './SJTItem';

export default function ItemRenderer({ item, value, onChange }) {
  const { t, i18n } = useTranslation('assessment');

  // Mixed-content RTL handling: assessment items currently come from the API in
  // English (item.locale not yet provided). When the page locale is Arabic but
  // the item content is English, force the content container to LTR so the
  // English text reads correctly inside the otherwise-RTL page chrome. Once
  // the backend starts attaching `item.locale`, this auto-corrects.
  const itemLang = item?.locale || 'en';
  const pageLang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
  const itemDir = itemLang !== pageLang ? 'ltr' : null;

  let body;
  switch (item.method_family) {
    case 'likert':
      body = <LikertItem item={item} value={value} onChange={onChange} />;
      break;
    case 'contextual_self_report':
      body = <ContextualSelfReportItem item={item} value={value} onChange={onChange} />;
      break;
    case 'forced_choice':
      body = <ForcedChoiceItem item={item} value={value} onChange={onChange} />;
      break;
    case 'cognitive_multiple_choice':
      body = <CognitiveMCQItem item={item} value={value} onChange={onChange} />;
      break;
    case 'sjt':
      body = <SJTItem item={item} value={value} onChange={onChange} />;
      break;
    default:
      body = (
        <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-4 text-sm text-destructive">
          {t('items.unknownType', { family: item.method_family })}
        </div>
      );
  }

  return <div dir={itemDir || undefined}>{body}</div>;
}
