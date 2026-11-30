/** Inline mutually-exclusive toggle. `options` = [{ value, label }]. */
export default function SegmentedFilter({ value, options, onChange }) {
  return (
    <div className="inline-flex gap-0.5 p-[3px] rounded-full bg-sy-well" role="group">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`border-0 cursor-pointer text-[12.5px] font-semibold h-[34px] px-3.5 rounded-full whitespace-nowrap transition-colors ${
              active ? 'text-sy-text bg-sy-glass-3 shadow-[0_1px_0_var(--sy-rim)_inset]'
                     : 'bg-transparent text-sy-muted hover:text-sy-text'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
