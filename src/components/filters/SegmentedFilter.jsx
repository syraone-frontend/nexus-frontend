/** Inline mutually-exclusive toggle. `options` = [{ value, label }]. */
export default function SegmentedFilter({ value, options, onChange }) {
  return (
    <div className="inline-flex max-w-full gap-0.5 overflow-x-auto p-[3px] rounded-full bg-sy-well [scrollbar-width:none]" role="group">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`shrink-0 border-0 cursor-pointer text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold h-[34px] pointer-coarse:h-11 px-3.5 rounded-full whitespace-nowrap transition-colors ${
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
