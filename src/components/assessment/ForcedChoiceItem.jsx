import { Card, CardContent } from '@/components/ui/card';

export default function ForcedChoiceItem({ item, value, onChange }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-base font-medium mb-6 leading-relaxed">{item.item_text}</p>
        <p className="text-sm text-muted-foreground mb-4">Select the statement that describes you better:</p>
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
                className={`rounded-xl border-2 p-5 text-left transition-all cursor-pointer
                  ${isSelected
                    ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                    : 'border-border hover:border-primary/40 hover:bg-muted'
                  }`}
              >
                <span className={`inline-block text-xs font-bold uppercase mb-2 px-2 py-0.5 rounded ${isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  Option {choice}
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
