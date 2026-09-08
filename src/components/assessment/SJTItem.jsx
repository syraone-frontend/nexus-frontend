import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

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
    <Card>
      <CardContent className="pt-6">
        <div className="bg-muted/50 rounded-lg p-4 mb-6 border border-border">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{t('items.sjt.scenarioLabel')}</p>
          <p className="text-sm leading-relaxed">{item.item_text}</p>
        </div>
        <p className="text-sm font-medium text-muted-foreground mb-3">{t('items.sjt.instruction')}</p>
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
                className={`w-full flex items-start gap-3 rounded-lg border-2 px-4 py-3 text-start text-sm transition-all cursor-pointer
                  ${isSelected
                    ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.1)]'
                    : 'border-[var(--divider)] hover:border-cyan-400/30 hover:bg-transparent text-[var(--text-secondary)]'
                  }`}
              >
                <span className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mt-0.5
                  ${isSelected ? 'bg-cyan-400 text-black' : 'bg-transparent text-[var(--text-faint)]'}`}>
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
