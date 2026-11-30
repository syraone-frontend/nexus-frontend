import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

export default function ForcedChoiceItem({ item, value, onChange }) {
  const { t } = useTranslation('assessment');
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-[17px] font-semibold tracking-[-.01em] mb-6 leading-relaxed text-sy-text">{item.item_text}</p>
        <p className="text-[13.5px] text-sy-muted mb-4">{t('items.forcedChoice.instruction')}</p>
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
                className={`rounded-[22px] border p-5 text-start text-sy-text transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer
                  ${isSelected
                    ? 'border-sy-text bg-sy-glass-3 shadow-[0_0_0_1px_var(--sy-text)]'
                    : 'border-sy-line-2 bg-sy-glass-2 hover:bg-sy-glass-3 hover:border-sy-faint'
                  }`}
              >
                <span className={`inline-block text-[11px] font-bold uppercase [html[lang=ar]_&]:normal-case mb-2 px-[9px] py-[3px] rounded-full ${isSelected ? 'bg-sy-ink text-sy-on-ink' : 'bg-sy-well text-sy-muted'}`}>
                  {t('items.forcedChoice.optionLabel', { choice })}
                </span>
                <p className="text-sm font-medium leading-relaxed">{text}</p>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
