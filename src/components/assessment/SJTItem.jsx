import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

// Syra item screen (rebrand): one question per glass pane, large readable type,
// 14px choice tiles with a ≥44px target; selected = ink fill with on-ink text.
const ITEM_CARD = 'glass-card gap-0 rounded-[26px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] py-0 shadow-[var(--sy-shadow)] ring-0';
const ITEM_TEXT = 'mb-6 text-[clamp(17px,1.6vw,19px)] font-semibold leading-[1.4] tracking-[-0.01em] text-[var(--sy-text)]';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'];
const OPTION_FIELDS = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e'];

export default function SJTItem({ item, value, onChange }) {
  const { t } = useTranslation('assessment');

  // Shuffled path: server sends a keyless options array with no option_a..e.
  // Fallback path: legacy named fields (option_a..e) for non-shuffled delivery.
  const useShuffled = Array.isArray(item.options) && item.options.length > 0;

  const options = useShuffled
    ? item.options.map((opt, i) => ({ key: OPTION_KEYS[i], text: opt.text, index: i }))
    : OPTION_KEYS
        .map((key, i) => ({ key, text: item[OPTION_FIELDS[i]], index: i }))
        .filter((opt) => opt.text);

  return (
    <Card className={ITEM_CARD}>
      <CardContent className="p-5 sm:p-7">
        <div className="rounded-[18px] bg-[var(--sy-well)] p-4 sm:p-5 mb-6">
          <p className="section-label mb-2 text-[var(--sy-text)]!">{t('items.sjt.scenarioLabel')}</p>
          <p className="text-[clamp(16px,1.5vw,18px)] font-semibold leading-[1.45] text-[var(--sy-text)]">{item.item_text}</p>
        </div>
        <p className="text-[13.5px] font-semibold text-[var(--sy-muted)] mb-3">{t('items.sjt.instruction')}</p>
        <div className="space-y-2">
          {options.map((opt) => {
            const isSelected = useShuffled
              ? value?.selected_index === opt.index
              : value?.selected === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  useShuffled
                    ? onChange({ selected: opt.key, selected_index: opt.index })
                    : onChange({ selected: opt.key })
                }
                className={`w-full min-h-11 flex items-start gap-3 rounded-[14px] border px-4 py-3 text-start text-[15px] font-medium transition-colors cursor-pointer focus-visible:outline-offset-2
                  ${isSelected
                    ? 'border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)]'
                    : 'border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] text-[var(--sy-text)] hover:bg-[var(--sy-glass-3)] hover:border-[var(--sy-muted)]'
                  }`}
              >
                <span className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors mt-0.5
                  ${isSelected ? 'bg-[var(--sy-on-ink)] text-[var(--sy-ink)]' : 'bg-[var(--sy-well)] text-[var(--sy-text)]'}`}>
                  {opt.key}
                </span>
                <span className="leading-relaxed">{opt.text}</span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
