import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

// Syra item screen (rebrand): one question per glass pane, large readable type,
// 14px choice tiles with a ≥44px target; selected = ink fill with on-ink text.
const ITEM_CARD = 'glass-card gap-0 rounded-[26px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] py-0 shadow-[var(--sy-shadow)] ring-0';
const ITEM_TEXT = 'mb-6 text-[clamp(17px,1.6vw,19px)] font-semibold leading-[1.4] tracking-[-0.01em] text-[var(--sy-text)]';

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
    <Card className={ITEM_CARD}>
      <CardContent className="p-5 sm:p-7">
        <p className={ITEM_TEXT}>{item.item_text}</p>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-between">
          {LABELS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ value: opt.value })}
              className={`flex-1 min-h-11 rounded-[14px] border px-3 py-3 text-center text-[13.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-offset-2
                ${value?.value === opt.value
                  ? 'border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)]'
                  : 'border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] text-[var(--sy-text)] hover:bg-[var(--sy-glass-3)] hover:border-[var(--sy-muted)]'
                }`}
            >
              <div className="text-[19px] font-semibold leading-none mb-1.5 tabular-nums">{opt.value}</div>
              <div className="text-[12.5px] leading-tight">{opt.label}</div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
