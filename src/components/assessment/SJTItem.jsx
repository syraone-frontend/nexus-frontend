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
        <div className="bg-sy-well rounded-[16px] p-4 mb-6">
          <p className="text-[11.5px] [html[lang=ar]_&]:text-[13.5px] font-bold uppercase [html[lang=ar]_&]:normal-case tracking-[.06em] text-sy-muted mb-2">{t('items.sjt.scenarioLabel')}</p>
          <p className="text-sm leading-relaxed">{item.item_text}</p>
        </div>
        <p className="text-[13.5px] font-medium text-sy-muted mb-3">{t('items.sjt.instruction')}</p>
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
                className={`w-full flex items-start gap-3 rounded-[16px] border px-4 py-3 text-start text-sm font-medium transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer
                  ${isSelected
                    ? 'border-sy-text bg-sy-glass-3 text-sy-text shadow-[0_0_0_1px_var(--sy-text)]'
                    : 'border-sy-line-2 bg-sy-glass-2 hover:bg-sy-glass-3 hover:border-sy-faint text-sy-text'
                  }`}
              >
                <span className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mt-0.5
                  ${isSelected ? 'bg-sy-ink text-sy-on-ink' : 'bg-sy-well text-sy-muted'}`}>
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
