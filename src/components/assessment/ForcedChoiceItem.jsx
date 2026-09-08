import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';

export default function ForcedChoiceItem({ item, value, onChange }) {
  const { t } = useTranslation('assessment');
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-base font-medium mb-6 leading-relaxed">{item.item_text}</p>
        <p className="text-sm text-muted-foreground mb-4">{t('items.forcedChoice.instruction')}</p>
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
                className={`rounded-xl border-2 p-5 text-start transition-all cursor-pointer
                  ${isSelected
                    ? 'border-cyan-400/40 bg-cyan-400/10 ring-1 ring-cyan-400/20 shadow-[0_0_10px_rgba(34,211,238,0.1)]'
                    : 'border-[var(--divider)] hover:border-cyan-400/30 hover:bg-transparent'
                  }`}
              >
                <span className={`inline-block text-xs font-bold uppercase mb-2 px-2 py-0.5 rounded ${isSelected ? 'bg-cyan-400 text-black' : 'bg-transparent text-[var(--text-faint)]'}`}>
                  {t('items.forcedChoice.optionLabel', { choice })}
                </span>
                <p className="text-sm leading-relaxed">{text}</p>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
