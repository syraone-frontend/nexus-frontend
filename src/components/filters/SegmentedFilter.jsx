/** Inline mutually-exclusive toggle. `options` = [{ value, label }]. */
export default function SegmentedFilter({ value, options, onChange }) {
  return (
    <div className="inline-flex gap-[2px] p-1 rounded-[12px] bg-[var(--surface-sunken)]" style={{ boxShadow: 'var(--nr-pressed-sm)' }} role="group">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`border-0 cursor-pointer text-xs px-[13px] py-[7px] rounded-[9px] whitespace-nowrap transition-colors ${
              active ? 'text-[var(--primary)] bg-[var(--surface-raised)] font-semibold'
                     : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
            }`}
            style={active ? { boxShadow: 'var(--nr-raised-xs)' } : undefined}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
