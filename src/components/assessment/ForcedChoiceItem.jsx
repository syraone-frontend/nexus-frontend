import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

// Syra item screen (rebrand): one question per glass pane, large readable type,
// 14px choice tiles with a ≥44px target; selected = ink fill with on-ink text.
const ITEM_CARD = 'glass-card gap-0 rounded-[26px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] py-0 shadow-[var(--sy-shadow)] ring-0';
const ITEM_TEXT = 'mb-6 text-[clamp(17px,1.6vw,19px)] font-semibold leading-[1.4] tracking-[-0.01em] text-[var(--sy-text)]';

export default function ForcedChoiceItem({ item, value, onChange }) {
  const { t } = useTranslation('assessment');
  return (
    <Card className={ITEM_CARD}>
      <CardContent className="p-5 sm:p-7">
        <p className={ITEM_TEXT}>{item.item_text}</p>
        <p className="text-[13.5px] font-semibold text-[var(--sy-muted)] mb-4">{t('items.forcedChoice.instruction')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {['A', 'B'].map((choice) => {
            const text = choice === 'A' ? item.option_a : item.option_b;
            if (!text) return null;
            const isSelected = value?.selected === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => onChange({ selected: choice })}
                className={`min-h-11 rounded-[14px] border p-5 text-start transition-colors cursor-pointer focus-visible:outline-offset-2
                  ${isSelected
                    ? 'border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)]'
                    : 'border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] text-[var(--sy-text)] hover:bg-[var(--sy-glass-3)] hover:border-[var(--sy-muted)]'
                  }`}
              >
                <span className={`inline-block text-xs font-bold mb-2 px-2.5 py-0.5 rounded-full transition-colors ${isSelected ? 'bg-[var(--sy-on-ink)] text-[var(--sy-ink)]' : 'bg-[var(--sy-well)] text-[var(--sy-muted)]'}`}>
                  {t('items.forcedChoice.optionLabel', { choice })}
                </span>
                <p className="text-[15px] font-medium leading-relaxed">{text}</p>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
