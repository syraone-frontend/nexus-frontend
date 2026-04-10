import { Card, CardContent } from '@/components/ui/card';

const LABELS = [
  { value: 1, label: 'Never' },
  { value: 2, label: 'Rarely' },
  { value: 3, label: 'Sometimes' },
  { value: 4, label: 'Often' },
  { value: 5, label: 'Always' },
];

export default function ContextualSelfReportItem({ item, value, onChange }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-base font-medium mb-6 leading-relaxed">{item.item_text}</p>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-between">
          {LABELS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ value: opt.value })}
              className={`flex-1 rounded-lg border-2 px-3 py-3 text-center text-sm font-medium transition-all cursor-pointer
                ${value?.value === opt.value
                  ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.1)]'
                  : 'border-[var(--divider)] hover:border-cyan-400/30 hover:bg-transparent text-[var(--text-muted)]'
                }`}
            >
              <div className="text-lg font-bold mb-1">{opt.value}</div>
              <div className="text-xs leading-tight">{opt.label}</div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
