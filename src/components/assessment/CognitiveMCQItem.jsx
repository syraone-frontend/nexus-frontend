import { Card, CardContent } from '@/components/ui/card';

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'];
const OPTION_FIELDS = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e'];

export default function CognitiveMCQItem({ item, value, onChange }) {
  const options = OPTION_KEYS
    .map((key, i) => ({ key, text: item[OPTION_FIELDS[i]] }))
    .filter((opt) => opt.text);

  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-base font-medium mb-6 leading-relaxed">{item.item_text}</p>
        <div className="space-y-2">
          {options.map((opt) => {
            const isSelected = value?.selected === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onChange({ selected: opt.key })}
                className={`w-full flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-sm transition-all cursor-pointer
                  ${isSelected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:border-primary/40 hover:bg-muted text-foreground'
                  }`}
              >
                <span className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
                  ${isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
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
