import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

export default function ContextualSelfReportItem({ item, value, onChange }) {
  const { t } = useTranslation('assessment');
  const LABELS = [
    { value: 1, label: t('items.contextual.never') },
    { value: 2, label: t('items.contextual.rarely') },
    { value: 3, label: t('items.contextual.sometimes') },
    { value: 4, label: t('items.contextual.often') },
    { value: 5, label: t('items.contextual.always') },
  ];

  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-[17px] font-semibold tracking-[-.01em] mb-6 leading-relaxed text-sy-text">{item.item_text}</p>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-between">
          {LABELS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ value: opt.value })}
              className={`flex-1 rounded-[16px] border px-3 py-3 text-center text-sm font-semibold transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer
                ${value?.value === opt.value
                  ? 'border-sy-text bg-sy-glass-3 text-sy-text shadow-[0_0_0_1px_var(--sy-text)]'
                  : 'border-sy-line-2 bg-sy-glass-2 hover:bg-sy-glass-3 hover:border-sy-faint text-sy-text'
                }`}
            >
              <div className="text-lg font-bold mb-1 tabular-nums">{opt.value}</div>
              <div className="text-xs font-medium leading-tight text-sy-muted">{opt.label}</div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
