import LikertItem from './LikertItem';
import ContextualSelfReportItem from './ContextualSelfReportItem';
import ForcedChoiceItem from './ForcedChoiceItem';
import CognitiveMCQItem from './CognitiveMCQItem';
import SJTItem from './SJTItem';

export default function ItemRenderer({ item, value, onChange }) {
  switch (item.method_family) {
    case 'likert':
      return <LikertItem item={item} value={value} onChange={onChange} />;
    case 'contextual_self_report':
      return <ContextualSelfReportItem item={item} value={value} onChange={onChange} />;
    case 'forced_choice':
      return <ForcedChoiceItem item={item} value={value} onChange={onChange} />;
    case 'cognitive_multiple_choice':
      return <CognitiveMCQItem item={item} value={value} onChange={onChange} />;
    case 'sjt':
      return <SJTItem item={item} value={value} onChange={onChange} />;
    default:
      return (
        <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-4 text-sm text-destructive">
          Unknown item type: {item.method_family}
        </div>
      );
  }
}
